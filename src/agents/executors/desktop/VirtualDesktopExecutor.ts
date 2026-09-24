/**
 * 🖥️ VirtualDesktopExecutor.ts
 * ============================================================================
 * Desktop Executor (Level 3 Tactical Layer).
 * Enforces Rule 18 virtual desktops and uncloaks cloaked windows (-32000, -32000).
 * Implements ITacticalExecutor with validation and Saga compensation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { virtualDesktopManager } from '../../../desktop/VirtualDesktopManager.js';
import { desktopBridgeClient } from '../../../desktop/DesktopBridgeClient.js';
import { win32Superpowers } from '../../../desktop/Win32Superpowers.js';
import { logger } from '../../../core/Logger.js';

export class VirtualDesktopExecutor implements ITacticalExecutor {
  public readonly id = 'VirtualDesktopExecutor';
  public readonly domain = 'desktop' as const;
  public readonly description = 'Switches virtual desktops (Rule 18), manages AI Sandbox (VD3), and uncloaks windows';
  public readonly capabilities = ['switch_desktop', 'get_windows', 'focus_uncloak', 'switch_ai_sandbox'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'switch_desktop') {
        const desktopId = Number(params.desktopId || params.targetDesktop || 1);
        const ok = await this.switchDesktop(desktopId);
        return {
          success: ok,
          data: { desktopId, switched: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'switch_ai_sandbox') {
        const ok = await this.switchToAiSandbox();
        return {
          success: ok,
          data: { desktopId: 3, isAiSandbox: true, switched: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'focus_uncloak') {
        const hwnd = Number(params.hwnd || 0);
        const ok = await this.focusAndUncloak(hwnd);
        return {
          success: ok,
          data: { hwnd, focused: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'get_windows') {
        const windows = await this.getWindowsPartitioned();
        return {
          success: true,
          data: { windows },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for VirtualDesktopExecutor`,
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
    const current = await virtualDesktopManager.getActiveDesktopId();
    if (context.action === 'switch_desktop') {
      const target = Number(context.params.desktopId || 1);
      return current === target;
    }
    return true;
  }

  public async compensate(_context: ExecutionContext): Promise<boolean> {
    logger.info('EXECUTOR:DESKTOP_VD', 'Compensating: Returning focus to Desktop 1 (User Workstation)');
    return this.switchDesktop(1);
  }

  // Domain-specific convenience methods
  public async switchDesktop(desktopId: number): Promise<boolean> {
    logger.info('EXECUTOR:DESKTOP_VD', `Switching to Windows Virtual Desktop ${desktopId} (Rule 18 / AI Sandbox)`);
    return desktopBridgeClient.switchDesktop(desktopId);
  }

  public async getWindowsPartitioned(): Promise<Record<number, any[]>> {
    return win32Superpowers.getWindowsPartitioned();
  }

  public async focusAndUncloak(hwnd: number): Promise<boolean> {
    logger.info('EXECUTOR:DESKTOP_VD', `Uncloaking and focusing HWND ${hwnd}`);
    return virtualDesktopManager.focusAndUncloak(hwnd);
  }

  public async switchToAiSandbox(): Promise<boolean> {
    logger.info('EXECUTOR:DESKTOP_VD', 'Switching to dedicated AI Sandbox (Virtual Desktop 3)');
    return desktopBridgeClient.switchDesktop(3);
  }
}

export const virtualDesktopExecutor = new VirtualDesktopExecutor();
