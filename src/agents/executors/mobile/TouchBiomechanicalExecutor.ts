/**
 * 👆 TouchBiomechanicalExecutor.ts
 * ============================================================================
 * Mobile Executor (Level 3 Tactical Layer).
 * UIAutomator2 hierarchy dump, Xiaomi swipe fallback, touch and text input.
 * Implements ITacticalExecutor.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { uiAutomatorBridge, UiNode } from '../../../mobile/UiAutomatorBridge.js';
import { xiaomiBypassEngine } from '../../../mobile/XiaomiBypassEngine.js';
import { hardwareStateExecutor } from './HardwareStateExecutor.js';
import { logger } from '../../../core/Logger.js';

export class TouchBiomechanicalExecutor implements ITacticalExecutor {
  public readonly id = 'TouchBiomechanicalExecutor';
  public readonly domain = 'mobile' as const;
  public readonly description = 'Executes UIAutomator2 hierarchy dumps and resilient touch gestures with Xiaomi MIUI bypass';
  public readonly capabilities = ['dump_hierarchy', 'tap', 'swipe', 'type_text'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'dump_hierarchy') {
        const nodes = await this.dumpHierarchy(params.targetDevice);
        return {
          success: true,
          data: { nodes, count: nodes.length },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'tap') {
        const x = Number(params.x || 0);
        const y = Number(params.y || 0);
        const ok = await this.tap(x, y, params.targetDevice);
        return {
          success: ok,
          data: { x, y, tapped: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'swipe') {
        const x1 = Number(params.x1 || 0);
        const y1 = Number(params.y1 || 0);
        const x2 = Number(params.x2 || 0);
        const y2 = Number(params.y2 || 0);
        const durationMs = Number(params.durationMs || 300);
        const ok = await this.swipe(x1, y1, x2, y2, durationMs, params.targetDevice);
        return {
          success: ok,
          data: { swiped: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'type_text') {
        const text = params.text || '';
        const ok = await this.typeText(text, params.targetDevice);
        return {
          success: ok,
          data: { typed: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for TouchBiomechanicalExecutor`,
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
    if (context.action === 'tap') {
      return context.params.x !== undefined && context.params.y !== undefined;
    }
    return true;
  }

  // Domain-specific convenience methods
  public async dumpHierarchy(targetDevice?: string): Promise<UiNode[]> {
    return uiAutomatorBridge.dumpHierarchy(targetDevice);
  }

  public async tap(x: number, y: number, targetDevice?: string): Promise<boolean> {
    await hardwareStateExecutor.ensureAwakeAndUnlocked(targetDevice);
    logger.info('EXECUTOR:TOUCH', `Executing biomechanical tap at (${x}, ${y}) with Xiaomi fallback`);
    return xiaomiBypassEngine.tap(x, y, targetDevice);
  }

  public async swipe(x1: number, y1: number, x2: number, y2: number, durationMs = 300, targetDevice?: string): Promise<boolean> {
    await hardwareStateExecutor.ensureAwakeAndUnlocked(targetDevice);
    return xiaomiBypassEngine.swipe(x1, y1, x2, y2, durationMs, targetDevice);
  }

  public async typeText(text: string, targetDevice?: string): Promise<boolean> {
    return xiaomiBypassEngine.typeText(text, targetDevice);
  }
}

export const touchBiomechanicalExecutor = new TouchBiomechanicalExecutor();
