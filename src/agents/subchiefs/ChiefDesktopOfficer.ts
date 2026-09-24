/**
 * 🖥️ ChiefDesktopOfficer.ts
 * ============================================================================
 * Subchief of Desktop & Operating System Operations (Level 2 Command Layer).
 * 
 * Commands Virtual Desktops (Rule 18), DirectInput Hardware Scancodes,
 * Multi-Scale & Multi-DPI Vision, and Process Janitor Hygiene.
 * Governs Win32 Bridge (dynamic ~9903) and Admin Terminal (dynamic ~9904).
 * Implements ISubchief with Saga compensation.
 * ============================================================================
 */

import { ISubchief, SubchiefHealth, SubchiefDirective, ITacticalExecutor } from '../types/AgentTypes.js';
import { virtualDesktopExecutor } from '../executors/desktop/VirtualDesktopExecutor.js';
import { directInputExecutor } from '../executors/desktop/DirectInputExecutor.js';
import { multiScaleVisionExecutor } from '../executors/desktop/MultiScaleVisionExecutor.js';
import { processJanitorExecutor } from '../executors/desktop/ProcessJanitorExecutor.js';
import { desktopBridgeClient } from '../../desktop/DesktopBridgeClient.js';
import { virtualDesktopManager } from '../../desktop/VirtualDesktopManager.js';
import { logger } from '../../core/Logger.js';

export interface DesktopTaskDirective extends SubchiefDirective {
  action:
    | 'switch_desktop'
    | 'switch_to_ai_sandbox'
    | 'list_windows'
    | 'focus_uncloak'
    | 'scancode'
    | 'locate_target'
    | 'clean_processes'
    | 'execute_elevated';
  desktopId?: number;
  hwnd?: number;
  keyOrChord?: string;
  /** press/down/up for the 'scancode' directive — named distinctly from the
   * dispatch-tag 'action' field above, which this directive also has. */
  keyAction?: 'press' | 'down' | 'up';
  durationMs?: number;
  targetNameOrPath?: string;
  confidence?: number;
  command?: string;
}

export class ChiefDesktopOfficer implements ISubchief {
  private static instance: ChiefDesktopOfficer;
  private executors: Map<string, ITacticalExecutor> = new Map();

  public readonly id = 'ChiefDesktopOfficer';
  public readonly domain = 'desktop' as const;
  public readonly capabilities = [
    'virtual_desktop_rule18',
    'ai_sandbox_vd3',
    'directinput_scancodes',
    'multiscale_dpi_vision',
    'process_janitor',
    'uia_native_tree',
    'elevated_admin_worker_9904',
  ];

  private constructor() {
    this.executors.set('vd', virtualDesktopExecutor);
    this.executors.set('directinput', directInputExecutor);
    this.executors.set('vision', multiScaleVisionExecutor);
    this.executors.set('janitor', processJanitorExecutor);
  }

  public static getInstance(): ChiefDesktopOfficer {
    if (!ChiefDesktopOfficer.instance) {
      ChiefDesktopOfficer.instance = new ChiefDesktopOfficer();
    }
    return ChiefDesktopOfficer.instance;
  }

  public getExecutors(): ITacticalExecutor[] {
    return Array.from(this.executors.values());
  }

  public getExecutor(idOrKey: string): ITacticalExecutor | undefined {
    return (
      this.executors.get(idOrKey) ||
      Array.from(this.executors.values()).find(
        (e) => e.id.toLowerCase() === idOrKey.toLowerCase()
      )
    );
  }

  /**
   * Health check for Desktop domain.
   */
  public async getHealth(): Promise<SubchiefHealth> {
    const start = Date.now();
    const bridgeOk = await desktopBridgeClient.isBridgeAlive();
    const latencyMs = Date.now() - start;

    return {
      domain: 'desktop',
      status: bridgeOk ? 'HEALTHY' : 'DEGRADED',
      surfaceReady: bridgeOk,
      activeExecutors: [
        'VirtualDesktopExecutor',
        'DirectInputExecutor',
        'MultiScaleVisionExecutor',
        'ProcessJanitorExecutor',
      ],
      latencyMs,
    };
  }

  /**
   * Autonomous self-healing for desktop incidents.
   */
  public async selfHeal(incident: string): Promise<boolean> {
    logger.warn('CHIEF:DESKTOP', `Activating self-healing loop for incident: "${incident}"`);
    try {
      if (incident.includes('cloaked') || incident.includes('-32000')) {
        logger.info('CHIEF:DESKTOP', 'Rule 18 Self-Heal: Window is cloaked in another desktop, refreshing partitions...');
        await virtualDesktopExecutor.getWindowsPartitioned();
        return true;
      }

      if (incident.includes('zombie') || incident.includes('buffer')) {
        logger.info('CHIEF:DESKTOP', 'Process Janitor Self-Heal: Purging zombie processes...');
        await processJanitorExecutor.cleanZombiesAndBuffers();
        return true;
      }
      return false;
    } catch (err: any) {
      logger.error('CHIEF:DESKTOP', `Self-healing failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Execute tactical desktop directive via specialized executors.
   */
  public async executeDirective(directive: DesktopTaskDirective): Promise<any> {
    logger.info('CHIEF:DESKTOP', `Executing tactical desktop directive: [${directive.action}] (Trace: ${directive.traceId || 'none'})`);

    try {
      switch (directive.action) {
        case 'switch_desktop':
          if (directive.desktopId === undefined) throw new Error('desktopId is required');
          return virtualDesktopExecutor.switchDesktop(directive.desktopId);

        case 'switch_to_ai_sandbox':
          return virtualDesktopExecutor.switchToAiSandbox();

        case 'list_windows':
          return virtualDesktopExecutor.getWindowsPartitioned();

        case 'focus_uncloak':
          if (!directive.hwnd) throw new Error('hwnd is required');
          return virtualDesktopExecutor.focusAndUncloak(directive.hwnd);

        case 'scancode':
          if (!directive.keyOrChord) throw new Error('keyOrChord is required');
          // 'action' was previously hardcoded to 'press' regardless of what
          // was requested — a caller asking to hold a key down (action:'down')
          // or release a held key (action:'up') always got a full press+release.
          return directInputExecutor.sendScancode(directive.keyOrChord, directive.keyAction || 'press', directive.durationMs || 50);

        case 'execute_elevated':
          if (!directive.command) throw new Error('command is required');
          return directInputExecutor.executeElevated(directive.command);

        case 'locate_target':
          if (!directive.targetNameOrPath) throw new Error('targetNameOrPath is required');
          return multiScaleVisionExecutor.locateAdaptive(
            { nameOrId: directive.targetNameOrPath, templatePath: directive.targetNameOrPath },
            directive.confidence || 0.8
          );

        case 'clean_processes':
          return processJanitorExecutor.cleanZombiesAndBuffers();

        default:
          throw new Error(`Unknown desktop action: ${(directive as any).action}`);
      }
    } catch (err: any) {
      logger.error('CHIEF:DESKTOP', `Directive [${directive.action}] failed: ${err.message}`);
      throw err;
    }
  }

  /**
   * Compensating transaction hook for Saga Rollback.
   */
  public async compensateDirective(directive: DesktopTaskDirective): Promise<boolean> {
    logger.info('CHIEF:DESKTOP', `Compensating desktop directive: [${directive.action}]`);
    if (directive.action === 'switch_desktop' || directive.action === 'switch_to_ai_sandbox') {
      await virtualDesktopExecutor.switchDesktop(1);
      return true;
    }
    return true;
  }
}

export const chiefDesktopOfficer = ChiefDesktopOfficer.getInstance();
