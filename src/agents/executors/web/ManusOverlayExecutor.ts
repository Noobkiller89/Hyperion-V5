/**
 * 🎨 ManusOverlayExecutor.ts
 * ============================================================================
 * Web Executor (Level 3 Tactical Layer).
 * Injects and manages Manus V5 badges on Canvas 2D accelerated layer.
 * Implements ITacticalExecutor with validation and compensation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { browserOverlayTools } from '../../../browser/tools/BrowserOverlayTools.js';
import { overlayReaperEngine } from '../../../engines/OverlayReaperEngine.js';
import { logger } from '../../../core/Logger.js';

export class ManusOverlayExecutor implements ITacticalExecutor {
  public readonly id = 'ManusOverlayExecutor';
  public readonly domain = 'web' as const;
  public readonly description = 'Injects and manages Manus V5 dynamic DOM overlay badges [sid]';
  public readonly capabilities = ['inject_overlay', 'get_badges', 'click_badge', 'refresh_canvas'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'ensure_overlay' || action === 'inject_overlay') {
        const count = await this.ensureOverlayActive();
        return {
          success: true,
          data: { badgeCount: count },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'click_badge') {
        const sid = Number(params.sid || params.badgeId || 1);
        const ok = await this.clickBadge(sid);
        return {
          success: ok,
          data: { sid, clicked: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'get_badges') {
        const badges = await this.getBadges();
        return {
          success: true,
          data: { badges, count: badges.length },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for ManusOverlayExecutor`,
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
    const badges = await this.getBadges();
    return Array.isArray(badges);
  }

  public async compensate(_context: ExecutionContext): Promise<boolean> {
    logger.info('EXECUTOR:MANUS', 'Compensating: Reaping overlay to clean slate');
    await overlayReaperEngine.reapStaleLayers();
    return true;
  }

  // Domain-specific convenience methods
  public async ensureOverlayActive(): Promise<number> {
    logger.info('EXECUTOR:MANUS', 'Ensuring Manus Overlay is fresh and active');
    await overlayReaperEngine.reapStaleLayers();
    const res = await browserOverlayTools.injectOverlay();
    return res.count;
  }

  public async getBadges(): Promise<any[]> {
    return browserOverlayTools.getBadges();
  }

  public async clickBadge(sid: number): Promise<boolean> {
    logger.info('EXECUTOR:MANUS', `Clicking badge [${sid}]`);
    const res = await browserOverlayTools.clickBadge(sid);
    return res.success;
  }
}

export const manusOverlayExecutor = new ManusOverlayExecutor();
