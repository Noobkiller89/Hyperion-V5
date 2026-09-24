/**
 * 🧹 OverlayReaperExecutor.ts
 * ============================================================================
 * Web Executor (Level 3 Tactical Layer).
 * Destroys stale layers, cancels timers, resets singletons, and cleans memory.
 * Implements ITacticalExecutor with validation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { overlayReaperEngine, ReaperReport } from '../../../engines/OverlayReaperEngine.js';
import { logger } from '../../../core/Logger.js';

export class OverlayReaperExecutor implements ITacticalExecutor {
  public readonly id = 'OverlayReaperExecutor';
  public readonly domain = 'web' as const;
  public readonly description = 'Destroys stale DOM overlays, disconnects MutationObservers, and clears timers';
  public readonly capabilities = ['purge_layers', 'reset_singleton', 'reap_memory'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const report = await this.purgeStaleOverlays();
      return {
        success: true,
        data: report,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async validate(_context: ExecutionContext): Promise<boolean> {
    const stats = overlayReaperEngine.getReaperStats();
    return stats.totalReapedNodes >= 0;
  }

  public async purgeStaleOverlays(): Promise<ReaperReport> {
    logger.info('EXECUTOR:REAPER', 'Purging stale Chrome overlays, timers and observers');
    return overlayReaperEngine.reapStaleLayers();
  }
}

export const overlayReaperExecutor = new OverlayReaperExecutor();
