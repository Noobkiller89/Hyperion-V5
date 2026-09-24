/**
 * 📱 ChiefMobileOfficer.ts
 * ============================================================================
 * Subchief of Mobile & Android Artemis Operations (Level 2 Command Layer).
 * 
 * Commands Stealth Banking Mask, Hardware State (Auto-Wake),
 * UIAutomator Touch input, WhatsApp media vouchers and 2FA OTP sniffer.
 * Governs Android ADB Proxy (dynamic ~9906).
 * Implements ISubchief with Saga compensation.
 * ============================================================================
 */

import { ISubchief, SubchiefHealth, SubchiefDirective, ITacticalExecutor } from '../types/AgentTypes.js';
import { hardwareStateExecutor } from '../executors/mobile/HardwareStateExecutor.js';
import { touchBiomechanicalExecutor } from '../executors/mobile/TouchBiomechanicalExecutor.js';
import { mediaOtpSnifferExecutor } from '../executors/mobile/MediaOtpSnifferExecutor.js';
import { adbClient } from '../../mobile/AdbClient.js';
import { logger } from '../../core/Logger.js';

export interface MobileTaskDirective extends SubchiefDirective {
  action: 'mask_shield' | 'wake_unlock' | 'tap' | 'swipe' | 'pull_voucher' | 'sniff_otp';
  enableMask?: boolean;
  targetDevice?: string;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
}

export class ChiefMobileOfficer implements ISubchief {
  private static instance: ChiefMobileOfficer;
  private executors: Map<string, ITacticalExecutor> = new Map();

  public readonly id = 'ChiefMobileOfficer';
  public readonly domain = 'mobile' as const;
  public readonly capabilities = [
    'stealth_banking_shield',
    'auto_wake_unlock',
    'biomechanical_touch',
    'xiaomi_bypass',
    'whatsapp_scoped_media',
    'sms_otp_sniffer',
  ];

  /** Lets an optional plugin add an executor (e.g. a private pack's own). */
  public registerExecutor(execKey: string, executor: ITacticalExecutor): void {
    this.executors.set(execKey, executor);
  }

  private shield(): any {
    const ex = this.executors.get('shield');
    if (!ex) throw new Error('mask_shield is not available in this build (no plugin registered a shield executor).');
    return ex;
  }

  private constructor() {
    this.executors.set('hardware', hardwareStateExecutor);
    this.executors.set('touch', touchBiomechanicalExecutor);
    this.executors.set('media_otp', mediaOtpSnifferExecutor);
  }

  public static getInstance(): ChiefMobileOfficer {
    if (!ChiefMobileOfficer.instance) {
      ChiefMobileOfficer.instance = new ChiefMobileOfficer();
    }
    return ChiefMobileOfficer.instance;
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
   * Health check for Mobile domain.
   */
  public async getHealth(): Promise<SubchiefHealth> {
    const start = Date.now();
    let adbOk = false;
    try {
      const devices = await adbClient.listDevices();
      adbOk = devices.length > 0;
    } catch {
      adbOk = false;
    }
    const latencyMs = Date.now() - start;

    return {
      domain: 'mobile',
      status: adbOk ? 'HEALTHY' : 'DEGRADED',
      surfaceReady: adbOk,
      activeExecutors: [...this.executors.values()].map((e) => e.id),
      latencyMs,
    };
  }

  /**
   * Autonomous self-healing for mobile incidents.
   */
  public async selfHeal(incident: string): Promise<boolean> {
    logger.warn('CHIEF:MOBILE', `Activating self-healing loop for incident: "${incident}"`);
    try {
      if (incident.includes('sleep') || incident.includes('locked') || incident.includes('screen')) {
        logger.info('CHIEF:MOBILE', 'Hardware Self-Heal: Waking screen and executing unlock sequence...');
        return hardwareStateExecutor.ensureAwakeAndUnlocked();
      }

      if (incident.includes('bank') || incident.includes('developer') || incident.includes('security')) {
        logger.info('CHIEF:MOBILE', 'Security Self-Heal: Activating Zero-Disconnect Stealth Banking Mask...');
        return (this.shield()).enableMask();
      }
      return false;
    } catch (err: any) {
      logger.error('CHIEF:MOBILE', `Self-healing failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Execute tactical mobile directive via specialized executors.
   */
  public async executeDirective(directive: MobileTaskDirective): Promise<any> {
    logger.info('CHIEF:MOBILE', `Executing tactical mobile directive: [${directive.action}] (Trace: ${directive.traceId || 'none'})`);

    try {
      switch (directive.action) {
        case 'mask_shield':
          if (directive.enableMask) {
            return (this.shield()).enableMask(directive.targetDevice);
          } else {
            return (this.shield()).disableMask(directive.targetDevice);
          }

        case 'wake_unlock':
          return hardwareStateExecutor.ensureAwakeAndUnlocked(directive.targetDevice);

        case 'tap':
          if (directive.x === undefined || directive.y === undefined) throw new Error('x and y required for tap');
          return touchBiomechanicalExecutor.tap(directive.x, directive.y, directive.targetDevice);

        case 'swipe':
          if (directive.x === undefined || directive.y === undefined || directive.x2 === undefined || directive.y2 === undefined) {
            throw new Error('x, y, x2, y2 required for swipe');
          }
          return touchBiomechanicalExecutor.swipe(directive.x, directive.y, directive.x2, directive.y2, 300, directive.targetDevice);

        case 'pull_voucher':
          return mediaOtpSnifferExecutor.pullLatestVoucher(directive.targetDevice);

        case 'sniff_otp':
          return mediaOtpSnifferExecutor.fetchLatestOtp(directive.targetDevice);

        default:
          throw new Error(`Unknown mobile action: ${(directive as any).action}`);
      }
    } catch (err: any) {
      logger.error('CHIEF:MOBILE', `Directive [${directive.action}] failed: ${err.message}`);
      throw err;
    }
  }

  /**
   * Compensating transaction hook for Saga Rollback.
   */
  public async compensateDirective(directive: MobileTaskDirective): Promise<boolean> {
    logger.info('CHIEF:MOBILE', `Compensating mobile directive: [${directive.action}]`);
    if (directive.action === 'mask_shield' && directive.enableMask) {
      await (this.shield()).disableMask(directive.targetDevice);
      return true;
    }
    return true;
  }
}

export const chiefMobileOfficer = ChiefMobileOfficer.getInstance();
