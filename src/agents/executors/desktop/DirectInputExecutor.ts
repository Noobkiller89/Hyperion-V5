/**
 * 🎮 DirectInputExecutor.ts
 * ============================================================================
 * Desktop Executor (Level 3 Tactical Layer).
 * Injects DirectInput hardware scancodes and dispatches elevated commands via
 * AdminTerminalWorker (terminal_admin port, UIPI bypass).
 * Implements ITacticalExecutor.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { desktopBridgeClient } from '../../../desktop/DesktopBridgeClient.js';
import { pyAutoGuiEngine } from '../../../desktop/PyAutoGuiEngine.js';
import { adminTerminalWorker, AdminExecutionResult } from '../../../terminal/AdminTerminalWorker.js';
import { logger } from '../../../core/Logger.js';

export class DirectInputExecutor implements ITacticalExecutor {
  public readonly id = 'DirectInputExecutor';
  public readonly domain = 'desktop' as const;
  public readonly description = 'Injects hardware scancodes and runs elevated commands via AdminTerminalWorker (terminal_admin port)';
  public readonly capabilities = ['send_scancode', 'execute_elevated', 'mouse_smooth_move'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'send_scancode') {
        const key = params.keyOrChord || params.key || 'ENTER';
        const keyAction = params.keyAction || 'press';
        const durationMs = Number(params.durationMs || 50);
        const ok = await this.sendScancode(key, keyAction, durationMs);
        return {
          success: ok,
          data: { key, action: keyAction, injected: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'execute_elevated') {
        const command = params.command || '';
        const res = await this.executeElevated(command, params.cwd);
        return {
          success: res.success,
          data: res,
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'mouse_smooth_move') {
        const x = Number(params.x || 0);
        const y = Number(params.y || 0);
        await pyAutoGuiEngine.mouseMove(x, y, 0.25, true);
        return {
          success: true,
          data: { x, y, moved: true },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for DirectInputExecutor`,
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
    if (context.action === 'send_scancode') {
      return Boolean(context.params.keyOrChord || context.params.key);
    }
    if (context.action === 'execute_elevated') {
      return Boolean(context.params.command);
    }
    return true;
  }

  // Domain-specific convenience methods
  public async sendScancode(keyOrChord: string, action: 'press' | 'down' | 'up' = 'press', durationMs = 50): Promise<boolean> {
    logger.info('EXECUTOR:DIRECT_INPUT', `Injecting hardware scancode "${keyOrChord}" [${action}]`);
    return desktopBridgeClient.pressScancode(keyOrChord, action, durationMs);
  }

  public async executeElevated(command: string, cwd?: string): Promise<{ success: boolean; stdout: string; stderr: string }> {
    logger.info('EXECUTOR:DIRECT_INPUT', `Dispatching command via AdminTerminalWorker (terminal_admin port, UIPI bypass): ${command}`);
    const res: AdminExecutionResult = await adminTerminalWorker.executeCommand(command, cwd);
    return {
      success: res.exitCode === 0,
      stdout: res.stdout,
      stderr: res.stderr,
    };
  }
}

export const directInputExecutor = new DirectInputExecutor();
