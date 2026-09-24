/**
 * 🔋 HardwareStateExecutor.ts
 * ============================================================================
 * Mobile Executor (Level 3 Tactical Layer).
 * Auto-wake, screen unlock, and hardware telemetry inspector.
 * Implements ITacticalExecutor.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { deviceManager, DeviceTelemetry } from '../../../mobile/DeviceManager.js';
import { logger } from '../../../core/Logger.js';

export class HardwareStateExecutor implements ITacticalExecutor {
  public readonly id = 'HardwareStateExecutor';
  public readonly domain = 'mobile' as const;
  public readonly description = 'Monitors mobile battery, display state, wake lock, and screen unlock';
  public readonly capabilities = ['wake_unlock', 'get_telemetry'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'wake_unlock' || action === 'wake_and_unlock') {
        const ok = await this.ensureAwakeAndUnlocked(params.targetDevice);
        return {
          success: ok,
          data: { unlocked: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'get_telemetry') {
        const telemetry = await this.getTelemetry(params.targetDevice);
        return {
          success: telemetry !== null,
          data: { telemetry },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for HardwareStateExecutor`,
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
    const telemetry = await this.getTelemetry(context.params?.targetDevice);
    return telemetry !== null;
  }

  // Domain-specific convenience methods
  public async ensureAwakeAndUnlocked(targetDevice?: string): Promise<boolean> {
    logger.info('EXECUTOR:MOBILE_HARDWARE', 'Ensuring mobile screen is awake and unlocked');
    return deviceManager.wakeAndUnlock(targetDevice);
  }

  public async getTelemetry(targetDevice?: string): Promise<DeviceTelemetry | null> {
    return deviceManager.getDeviceTelemetry(targetDevice);
  }
}

export const hardwareStateExecutor = new HardwareStateExecutor();
