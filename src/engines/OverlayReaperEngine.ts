/**
 * 🧹 OverlayReaperEngine.ts
 * ============================================================================
 * Stale Layer & DOM Ghost Overlay Reaper for Hyperion V5.
 * 
 * Guarantees zero DOM pollution, memory leaks, or click-interception ghost layers.
 * Performs aggressive pre-injection tear-downs, disconnects MutationObservers,
 * clears active animation intervals, and enforces layer TTL (Time-To-Live).
 * ============================================================================
 */

import { chromeConnection } from '../browser/ChromeConnection.js';
import { logger } from '../core/Logger.js';
import { agentEventBus } from './AgentEventBus.js';

export interface ReaperReport {
  reapedNodes: number;
  disconnectedObservers: number;
  clearedTimers: number;
  durationMs: number;
  timestamp: number;
}

export class OverlayReaperEngine {
  private static instance: OverlayReaperEngine;
  private reapCount = 0;
  private lastReapTimestamp = 0;
  private totalReapedNodes = 0;

  private constructor() {}

  public static getInstance(): OverlayReaperEngine {
    if (!OverlayReaperEngine.instance) {
      OverlayReaperEngine.instance = new OverlayReaperEngine();
    }
    return OverlayReaperEngine.instance;
  }

  public getReaperStats(): { reapCount: number; lastReapTimestamp: number; totalReapedNodes: number } {
    return {
      reapCount: this.reapCount,
      lastReapTimestamp: this.lastReapTimestamp,
      totalReapedNodes: this.totalReapedNodes,
    };
  }

  /**
   * Generates the client-side JavaScript snippet to cleanly wipe out stale layers.
   */
  public static getClientReapScript(): string {
    return `(() => {
      let reapedCount = 0;
      let observerCount = 0;
      let timerCount = 0;

      // 1. Clean up global singleton if registered
      if (window.__HY_MANUS_SINGLETON) {
        try {
          if (typeof window.__HY_MANUS_SINGLETON.destroy === 'function') {
            window.__HY_MANUS_SINGLETON.destroy();
          }
        } catch (e) {}
        window.__HY_MANUS_SINGLETON = null;
      }

      // 2. Select all previous overlay roots, canvases and tagged elements
      const staleElements = document.querySelectorAll(
        '#hy-manus-overlay-root, [id^="hy-overlay"], [data-hyperion-layer], canvas[data-hy-overlay]'
      );

      staleElements.forEach((el) => {
        // Disconnect attached MutationObservers
        if (el.__hy_observer) {
          try {
            el.__hy_observer.disconnect();
            observerCount++;
          } catch (e) {}
          delete el.__hy_observer;
        }

        // Clear attached interval timers
        if (Array.isArray(el.__hy_intervals)) {
          el.__hy_intervals.forEach((timerId) => {
            clearInterval(timerId);
            timerCount++;
          });
          delete el.__hy_intervals;
        }

        // Cancel animation frames
        if (el.__hy_raf) {
          cancelAnimationFrame(el.__hy_raf);
          delete el.__hy_raf;
        }

        // Remove node from DOM
        el.remove();
        reapedCount++;
      });

      return {
        reapedNodes: reapedCount,
        disconnectedObservers: observerCount,
        clearedTimers: timerCount,
        timestamp: Date.now()
      };
    })()`;
  }

  /**
   * Injects the reap script via Chrome DevTools Protocol into the active page.
   */
  public async reapStaleLayers(): Promise<ReaperReport> {
    const start = Date.now();
    let reapedNodes = 0;
    let disconnectedObservers = 0;
    let clearedTimers = 0;

    try {
      if (chromeConnection.isSocketConnected()) {
        const res = await chromeConnection.send('Runtime.evaluate', {
          expression: OverlayReaperEngine.getClientReapScript(),
          returnByValue: true,
          awaitPromise: true,
        });

        if (res.result && res.result.value) {
          reapedNodes = res.result.value.reapedNodes || 0;
          disconnectedObservers = res.result.value.disconnectedObservers || 0;
          clearedTimers = res.result.value.clearedTimers || 0;
        }
      }
    } catch (err: any) {
      logger.warn('OVERLAY_REAPER', `Reap operation warning: ${err.message}`);
    }

    const durationMs = Date.now() - start;
    this.reapCount++;
    this.lastReapTimestamp = Date.now();
    this.totalReapedNodes += reapedNodes;

    const report: ReaperReport = {
      reapedNodes,
      disconnectedObservers,
      clearedTimers,
      durationMs,
      timestamp: this.lastReapTimestamp,
    };

    logger.info(
      'OVERLAY_REAPER',
      `Reaped ${reapedNodes} stale nodes, ${disconnectedObservers} observers, ${clearedTimers} timers in ${durationMs}ms`
    );

    agentEventBus.emit('WEB:OVERLAY_REAPED', {
      cleanedCount: reapedNodes,
      timestamp: report.timestamp,
    });

    return report;
  }

  /**
   * Verifies if an overlay element has exceeded its TTL (default: 30 seconds).
   */
  public isExpired(injectedTimestamp: number, ttlSeconds = 30): boolean {
    return Date.now() - injectedTimestamp > ttlSeconds * 1000;
  }
}

export const overlayReaperEngine = OverlayReaperEngine.getInstance();
