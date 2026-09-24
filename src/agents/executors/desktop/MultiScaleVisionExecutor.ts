/**
 * 🎯 MultiScaleVisionExecutor.ts
 * ============================================================================
 * Desktop Executor (Level 3 Tactical Layer).
 * Multi-scale & multi-DPI template matching with UIA precedence.
 * Implements ITacticalExecutor with validation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { multiScaleVisionEngine, MultiScaleMatch } from '../../../engines/MultiScaleVisionEngine.js';
import { logger } from '../../../core/Logger.js';

export class MultiScaleVisionExecutor implements ITacticalExecutor {
  public readonly id = 'MultiScaleVisionExecutor';
  public readonly domain = 'desktop' as const;
  public readonly description = 'Locates UI controls adaptively across screen resolutions and DPI scaling';
  public readonly capabilities = ['locate_adaptive', 'inspect_resolution_dpi'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'locate_adaptive') {
        const target = {
          nameOrId: params.nameOrId || params.name,
          templatePath: params.templatePath || params.template,
        };
        const confidence = Number(params.confidence || 0.8);
        const match = await this.locateAdaptive(target, confidence);
        return {
          success: match !== null,
          data: { match },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for MultiScaleVisionExecutor`,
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

  public async validate(context: ExecutionContext): Promise<boolean> {
    const { params } = context;
    return Boolean(params.nameOrId || params.name || params.templatePath || params.template);
  }

  // Domain-specific convenience methods
  public async locateAdaptive(
    target: { nameOrId?: string; templatePath?: string },
    confidence = 0.8
  ): Promise<MultiScaleMatch | null> {
    logger.info('EXECUTOR:VISION_MULTISCALE', `Searching target adaptively: ${target.nameOrId || target.templatePath}`);
    return multiScaleVisionEngine.locateAdaptive(target, confidence);
  }
}

export const multiScaleVisionExecutor = new MultiScaleVisionExecutor();
