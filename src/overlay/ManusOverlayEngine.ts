import { logger } from '../core/Logger.js';
import { chromeConnection } from '../browser/ChromeConnection.js';
import { ScreenResolutionAdapter } from '../desktop/ScreenResolutionAdapter.js';
import { buildManusOverlayInjectionScript, OverlayElementDescriptor } from './ManusOverlayScript.js';

export interface NormalizedOverlayElement extends OverlayElementDescriptor {
  normalized: {
    u: number;
    v: number;
  };
}

export class ManusOverlayEngine {
  private static instance: ManusOverlayEngine;
  private adapter: ScreenResolutionAdapter;

  private constructor() {
    this.adapter = new ScreenResolutionAdapter();
  }

  public static getInstance(): ManusOverlayEngine {
    if (!ManusOverlayEngine.instance) {
      ManusOverlayEngine.instance = new ManusOverlayEngine();
    }
    return ManusOverlayEngine.instance;
  }

  /**
   * All CDP traffic routes through the single shared ChromeConnection socket
   * (chromeConnection.send) instead of opening its own ephemeral WebSocket
   * per call — this is what lets a fresh CDP connection auto-carry the Manus
   * overlay with it instead of the two being separate manual steps.
   */
  /**
   * The adapter used to construct `normalized` {u,v} coordinates defaulted
   * to a hardcoded 1920x1080 and nothing ever called setDimensions() — every
   * normalized value was silently wrong on any other resolution (laptop,
   * 4K, partial window). Best-effort, non-fatal: if the layout metrics call
   * fails, normalization just keeps whatever dimensions it already had.
   */
  private async refreshAdapterDimensions(portOverride?: number): Promise<void> {
    try {
      const metrics = await chromeConnection.send('Page.getLayoutMetrics', {}, portOverride);
      const viewport = metrics?.cssVisualViewport || metrics?.visualViewport || metrics?.layoutViewport;
      const width = viewport?.clientWidth;
      const height = viewport?.clientHeight;
      if (width > 0 && height > 0) {
        this.adapter.setDimensions(width, height);
      }
    } catch {
      // Non-fatal — normalization just uses whatever dimensions it already had.
    }
  }

  public async injectOverlay(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    await this.refreshAdapterDimensions(portOverride);
    const script = buildManusOverlayInjectionScript();
    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: script,
      returnByValue: true,
      awaitPromise: true,
    }, portOverride);

    // chromeConnection.send() only rejects on a CDP protocol-level error
    // (msg.error) — an in-page exception thrown by the injection script
    // itself (CSP block, DOM not settled, page not ready) instead comes back
    // as a NORMALLY-resolved response with result.exceptionDetails set. Left
    // unchecked, that silently resolved as "0 elements badged" — a false
    // positive: the overlay was never actually installed, but nothing here
    // said so.
    if (result?.exceptionDetails) {
      const msg = result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'unknown in-page exception';
      throw new Error(`Manus overlay injection threw in-page: ${msg}`);
    }

    const val = result?.result?.value;
    const rawElements: OverlayElementDescriptor[] = val?.elements || [];

    const normalizedElements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    logger.info('WEB', `Manus Overlay V5 injected successfully: ${normalizedElements.length} elements badged.`);
    return {
      count: normalizedElements.length,
      elements: normalizedElements,
    };
  }

  public async getBadgedElements(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    await this.refreshAdapterDimensions(portOverride);
    const script = `
      (function() {
        if (!window.__HY_MANUS_SINGLETON) return [];
        return window.__HY_MANUS_SINGLETON.getElements();
      })();
    `;

    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: script,
      returnByValue: true,
    }, portOverride);

    const rawElements: OverlayElementDescriptor[] = result?.result?.value || [];
    const elements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    return {
      count: elements.length,
      elements,
    };
  }

  /**
   * Cheap presence check (no injection) — used by the CDP health check to
   * decide whether a live connection also has an active Manus overlay.
   */
  public async isOverlayActive(portOverride?: number): Promise<boolean> {
    try {
      const result = await chromeConnection.send('Runtime.evaluate', {
        expression: '!!window.__HY_MANUS_SINGLETON',
        returnByValue: true,
      }, portOverride);
      return result?.result?.value === true;
    } catch {
      return false;
    }
  }

  public async clearOverlay(portOverride?: number): Promise<boolean> {
    const script = `
      (function() {
        if (window.__HY_MANUS_SINGLETON) {
          window.__HY_MANUS_SINGLETON.destroy();
          return true;
        }
        return false;
      })();
    `;

    await chromeConnection.send('Runtime.evaluate', { expression: script }, portOverride);
    logger.info('WEB', 'Manus Overlay destroyed and cleaned from active tab.');
    return true;
  }

  public async killOverlay(portOverride?: number): Promise<boolean> {
    return this.clearOverlay(portOverride);
  }
}

export const manusOverlayEngine = ManusOverlayEngine.getInstance();
