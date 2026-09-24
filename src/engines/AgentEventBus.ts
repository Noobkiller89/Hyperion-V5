/**
 * 📡 AgentEventBus.ts
 * ============================================================================
 * Zero-Token In-Memory Event Bus for Inter-Agent Communication in Hyperion V5.
 * 
 * Allows the Master Orchestrator, Domain Subchiefs, and Executors to publish
 * and subscribe to strongly-typed events in real time with sub-millisecond latency.
 * ============================================================================
 */

import { EventEmitter } from 'node:events';
import { logger } from '../core/Logger.js';

export interface AgentEventMap {
  // Mobile Events
  'MOBILE:OTP_RECEIVED': { code: string; bank: string; timestamp: number; sender?: string };
  'MOBILE:VOUCHER_EXTRACTED': { localPath: string; hash: string; filename: string };
  'MOBILE:BANKING_APP_FOCUSED': { packageName: string; shieldActive: boolean };
  'MOBILE:SCREEN_WOKEN': { serial: string; success: boolean };

  // Web Events
  'WEB:OVERLAY_REAPED': { cleanedCount: number; timestamp: number };
  'WEB:MANUS_BADGES_UPDATED': { badgeCount: number; url: string };
  'WEB:VOUCHER_SUBMITTED': { invoiceId: number; success: boolean };

  // Desktop Events
  'DESKTOP:WINDOW_CLOAKED': { hwnd: number; desktopId: number };
  'DESKTOP:DESKTOP_SWITCHED': { from: number; to: number };
  'DESKTOP:SCANCODE_INJECTED': { key: string; success: boolean };

  // Enterprise Events
  'ENTERPRISE:ODOO_RECONCILED': { invoiceId: number; partnerId: number; amount: number };
  'ENTERPRISE:OUTLOOK_DISPATCHED': { messageId: string; threadSubject: string };
  'ENTERPRISE:JANITOR_CLEANUP': { zombiesKilled: number; memoryFreedMb: number };

  // Playbook & Delta Repair Events (Fase 8)
  'PLAYBOOK:EXECUTED': { playbook: string; elapsedMs: number; tokensSaved: number; repaired: boolean; timestamp: number };
  'PLAYBOOK:REPAIRED': { playbook: string; patchId: string; strategy: string; tokensSaved: number };
  'PLAYBOOK:REPAIR_FAILED': { playbook: string; error: string };

  // Swarm & Blackboard Events
  'SWARM:GOAL_ACCOMPLISHED': { traceId: string; goal: string; tier: string; tokensSaved: number; durationMs: number };
  'BLACKBOARD:UPDATED': { key: string; traceId?: string; sourceDomain?: string; timestamp: number };
}

export type EventKey = keyof AgentEventMap;
export type EventCallback<K extends EventKey> = (payload: AgentEventMap[K]) => void | Promise<void>;

export interface StoredAgentEvent {
  type: EventKey;
  payload: any;
  timestamp: number;
}

export class AgentEventBus {
  private static instance: AgentEventBus;
  private emitter: EventEmitter;
  private ledger: StoredAgentEvent[] = [];
  private anyListeners: Array<(event: StoredAgentEvent) => void> = [];

  private constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(50);
  }

  public static getInstance(): AgentEventBus {
    if (!AgentEventBus.instance) {
      AgentEventBus.instance = new AgentEventBus();
    }
    return AgentEventBus.instance;
  }

  /**
   * Publish a strongly-typed event onto the bus.
   */
  public emit<K extends EventKey>(event: K, payload: AgentEventMap[K]): void {
    logger.info('EVENT_BUS', `Event emitted [${String(event)}]`);
    const item: StoredAgentEvent = {
      type: event,
      payload,
      timestamp: Date.now(),
    };
    this.ledger.unshift(item);
    if (this.ledger.length > 200) {
      this.ledger.pop();
    }
    this.emitter.emit(event as string, payload);

    for (const cb of this.anyListeners) {
      try {
        cb(item);
      } catch {}
    }
  }

  /**
   * Subscribe to all events regardless of type (ideal for UI streaming/auditing).
   */
  public onAny(callback: (event: StoredAgentEvent) => void): () => void {
    this.anyListeners.push(callback);
    return () => {
      this.anyListeners = this.anyListeners.filter((cb) => cb !== callback);
    };
  }

  /**
   * Get recent events from in-memory ledger.
   */
  public getRecentHistory(limit = 20): StoredAgentEvent[] {
    return this.ledger.slice(0, limit);
  }

  /**
   * Subscribe to a strongly-typed event.
   */
  public on<K extends EventKey>(event: K, handler: EventCallback<K>): () => void {
    this.emitter.on(event as string, handler as (...args: any[]) => void);
    return () => this.off(event, handler);
  }

  /**
   * Subscribe once to a strongly-typed event.
   */
  public once<K extends EventKey>(event: K, handler: EventCallback<K>): void {
    this.emitter.once(event as string, handler as (...args: any[]) => void);
  }

  /**
   * Unsubscribe from an event.
   */
  public off<K extends EventKey>(event: K, handler: EventCallback<K>): void {
    this.emitter.off(event as string, handler as (...args: any[]) => void);
  }

  /**
   * Remove all listeners.
   */
  public clear(): void {
    this.emitter.removeAllListeners();
    this.ledger = [];
  }
}

export const agentEventBus = AgentEventBus.getInstance();
