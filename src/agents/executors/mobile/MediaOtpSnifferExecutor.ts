/**
 * 📥 MediaOtpSnifferExecutor.ts
 * ============================================================================
 * Mobile Executor (Level 3 Tactical Layer).
 * WhatsApp voucher extraction & 2FA SMS / Notification sniffer.
 * Implements ITacticalExecutor with AgentBlackboard integration.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { mediaExtractor } from '../../../mobile/MediaExtractor.js';
import { otpSniffer, OtpResult } from '../../../mobile/OtpSniffer.js';
import { agentEventBus } from '../../../engines/AgentEventBus.js';
import { agentBlackboard } from '../../core/AgentBlackboard.js';
import { logger } from '../../../core/Logger.js';

export class MediaOtpSnifferExecutor implements ITacticalExecutor {
  public readonly id = 'MediaOtpSnifferExecutor';
  public readonly domain = 'mobile' as const;
  public readonly description = 'Extracts WhatsApp media/vouchers directly and sniffs 2FA banking OTP codes from SMS';
  public readonly capabilities = ['pull_voucher', 'fetch_otp'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params, traceId } = context;

      if (action === 'pull_voucher') {
        const res = await this.pullLatestVoucher(params.targetDevice);
        if (res) {
          // Store into shared blackboard for downstream consumption
          agentBlackboard.set('last_voucher_path', res.localPath, traceId, 'mobile');
          agentBlackboard.set('last_voucher_hash', res.hash, traceId, 'mobile');
          agentBlackboard.setArtifactRef('vouchers', res.filename, res.localPath, traceId);
        }
        return {
          success: res !== null,
          data: res,
          artifacts: res ? [res.localPath] : [],
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'fetch_otp') {
        const res = await this.fetchLatestOtp(params.targetDevice);
        if (res) {
          agentBlackboard.set('last_otp_code', res.code, traceId, 'mobile');
          agentBlackboard.set('last_otp_bank', res.sender, traceId, 'mobile');
        }
        return {
          success: res !== null,
          data: res,
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for MediaOtpSnifferExecutor`,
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
    return true;
  }

  // Domain-specific convenience methods
  public async pullLatestVoucher(targetDevice?: string): Promise<{ localPath: string; hash: string; filename: string } | null> {
    logger.info('EXECUTOR:MEDIA_OTP', 'Pulling latest WhatsApp voucher/receipt directly from scoped storage');
    const res = await mediaExtractor.pullLatestVoucher(targetDevice);
    if (res) {
      agentEventBus.emit('MOBILE:VOUCHER_EXTRACTED', {
        localPath: res.localPath,
        hash: res.hash,
        filename: res.filename,
      });
    }
    return res;
  }

  public async fetchLatestOtp(targetDevice?: string): Promise<OtpResult | null> {
    logger.info('EXECUTOR:MEDIA_OTP', 'Sniffing 2FA OTP verification code from SMS inbox or notification buffer');
    const res = await otpSniffer.fetchLatestOtp(targetDevice);
    if (res) {
      agentEventBus.emit('MOBILE:OTP_RECEIVED', {
        code: res.code,
        bank: res.sender || 'UNKNOWN_BANK',
        timestamp: res.timestamp,
        sender: res.sender,
      });
    }
    return res;
  }
}

export const mediaOtpSnifferExecutor = new MediaOtpSnifferExecutor();
