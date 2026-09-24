/**
 * 📋 AgentBlackboard.ts
 * ============================================================================
 * Reactive In-Memory Shared State Bus for Hyperion V5 Multi-Agent Swarm.
 * Enables zero-token cross-surface data exchange (vouchers, OTPs, balance,
 * file paths, order refs) between Mobile, Desktop, Web, and Enterprise agents.
 * ============================================================================
 */

import { agentEventBus } from '../../engines/AgentEventBus.js';
import { AgentDomain } from '../types/AgentTypes.js';
import { logger } from '../../core/Logger.js';

export interface BlackboardEntry {
  key: string;
  value: any;
  traceId?: string;
  timestamp: number;
  sourceDomain?: string;
}

export class AgentBlackboard {
  private static instance: AgentBlackboard;
  private store: Map<string, BlackboardEntry> = new Map();
  private artifacts: Map<string, any> = new Map();

  private constructor() {}

  public static getInstance(): AgentBlackboard {
    if (!AgentBlackboard.instance) {
      AgentBlackboard.instance = new AgentBlackboard();
    }
    return AgentBlackboard.instance;
  }

  /**
   * Stores an entry in the shared blackboard.
   */
  public set(key: string, value: any, traceId?: string, sourceDomain?: string): void {
    this.store.set(key, {
      key,
      value,
      traceId,
      sourceDomain,
      timestamp: Date.now(),
    });

    agentEventBus.emit('BLACKBOARD:UPDATED', {
      key,
      traceId,
      sourceDomain,
      timestamp: Date.now(),
    });
  }

  /**
   * Retrieves an entry value by key, optionally verifying traceId.
   */
  public get<T = any>(key: string, traceId?: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (traceId && entry.traceId && entry.traceId !== traceId) return undefined;
    return entry.value as T;
  }

  /**
   * Checks if a key exists.
   */
  public has(key: string): boolean {
    return this.store.has(key);
  }

  /**
   * Deletes a key from the store.
   */
  public delete(key: string): boolean {
    return this.store.delete(key);
  }

  /**
   * Registers an artifact by reference (e.g. ref://vouchers/receipt_0891.png).
   */
  public setArtifactRef(category: string, name: string, pathOrData: any, traceId?: string): string {
    const refUri = `ref://${category}/${name}`;
    this.artifacts.set(refUri, {
      refUri,
      category,
      name,
      payload: pathOrData,
      traceId,
      timestamp: Date.now(),
    });

    logger.info('BLACKBOARD', `Registered artifact reference: ${refUri}`);
    return refUri;
  }

  /**
   * Retrieves an artifact by its reference URI.
   */
  public getArtifactRef(refUri: string): any {
    return this.artifacts.get(refUri);
  }

  /**
   * Retrieves all artifacts, optionally filtered by traceId.
   */
  public getArtifactRefs(traceId?: string): Record<string, any> {
    const result: Record<string, any> = {};
    for (const [refUri, artifact] of this.artifacts.entries()) {
      if (!traceId || artifact.traceId === traceId) {
        // key format without ref://
        const key = refUri.replace('ref://', '');
        result[key] = artifact.payload;
      }
    }
    return result;
  }

  /**
   * Retrieves all entries associated with a specific domain, optionally filtered by traceId.
   */
  public getByDomain(domain: AgentDomain, traceId?: string): Record<string, any> {
    const result: Record<string, any> = {};
    for (const [key, entry] of this.store.entries()) {
      if (entry.sourceDomain === domain && (!traceId || entry.traceId === traceId)) {
        result[key] = entry.value;
      }
    }
    return result;
  }

  /**
   * Retrieves all entries associated with a specific execution traceId.
   */
  public getTraceEntries(traceId: string): Record<string, any> {
    const result: Record<string, any> = {};
    for (const [key, entry] of this.store.entries()) {
      if (entry.traceId === traceId) {
        result[key] = entry.value;
      }
    }
    return result;
  }

  /**
   * Clears all entries associated with a completed trace.
   */
  public clearTrace(traceId: string): void {
    for (const [key, entry] of this.store.entries()) {
      if (entry.traceId === traceId) {
        this.store.delete(key);
      }
    }
    for (const [refUri, artifact] of this.artifacts.entries()) {
      if (artifact.traceId === traceId) {
        this.artifacts.delete(refUri);
      }
    }
  }

  /**
   * Returns a snapshot copy of the full blackboard state.
   */
  public dumpState(): Record<string, any> {
    const snapshot: Record<string, any> = {};
    for (const [key, entry] of this.store.entries()) {
      snapshot[key] = entry.value;
    }
    return snapshot;
  }

  /**
   * Resets the entire blackboard.
   */
  public reset(): void {
    this.store.clear();
    this.artifacts.clear();
  }

  public clear(): void {
    this.reset();
  }
}

export const agentBlackboard = AgentBlackboard.getInstance();
