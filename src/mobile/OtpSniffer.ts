/**
 * 🔑 OtpSniffer.ts
 * ============================================================================
 * Real-Time 2FA OTP & SMS Banking Sniffer for Hyperion V5.
 * 
 * Captures verification codes from SMS inbox and active notification buffers.
 * Supports the OTP SMS formats of common banks (extend the sender patterns as needed).
 * Feeds Odoo reconciliation pipelines with zero cognitive user fatigue.
 * ============================================================================
 */

import { adbClient } from './AdbClient.js';
import { logger } from '../core/Logger.js';

export interface OtpResult {
  code: string;
  sender?: string;
  source: 'SMS_INBOX' | 'NOTIFICATION_BUFFER';
  fullMessage?: string;
  timestamp: number;
}

export class OtpSniffer {
  private static instance: OtpSniffer;

  // Regex patterns for 4, 6 and 8 digit verification codes
  private static readonly OTP_PATTERNS = [
    /(?:codigo|c[oó]digo|c[oó]d|otp|clave|token|pin|seguridad|verificaci[oó]n)[^0-9]{1,20}([0-9]{4,8})\b/i,
    /\b([0-9]{6})\b/,
    /\b([0-9]{4})\b/,
    /\b([0-9]{8})\b/,
  ];

  private constructor() {}

  public static getInstance(): OtpSniffer {
    if (!OtpSniffer.instance) {
      OtpSniffer.instance = new OtpSniffer();
    }
    return OtpSniffer.instance;
  }

  /**
   * Extract OTP code from raw text string.
   */
  public static extractCodeFromText(text: string): string | null {
    if (!text) return null;

    for (const pattern of OtpSniffer.OTP_PATTERNS) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }
    return null;
  }

  /**
   * Read recent SMS from content://sms/inbox via adb shell content query.
   */
  public async readRecentSmsOtp(targetDevice?: string): Promise<OtpResult | null> {
    try {
      const query = 'content query --uri content://sms/inbox --projection address,body,date --sort "date DESC"';
      const output = await adbClient.executeShell(query, targetDevice, 3000);

      const rows = output.split('Row:');
      for (const row of rows) {
        if (!row.trim()) continue;

        const bodyMatch = row.match(/body=([^,]+)/);
        const addrMatch = row.match(/address=([^,]+)/);

        if (bodyMatch) {
          const body = bodyMatch[1].trim();
          const code = OtpSniffer.extractCodeFromText(body);
          if (code) {
            return {
              code,
              sender: addrMatch ? addrMatch[1].trim() : undefined,
              source: 'SMS_INBOX',
              fullMessage: body,
              timestamp: Date.now(),
            };
          }
        }
      }
      return null;
    } catch (err: any) {
      logger.warn('MOBILE:OTP', `SMS Content query fallback: ${err.message}`);
      return null;
    }
  }

  /**
   * Read recent notifications buffer via dumpsys notification.
   */
  public async sniffNotificationOtp(targetDevice?: string): Promise<OtpResult | null> {
    try {
      const output = await adbClient.executeShell('dumpsys notification --noredact | grep -E "tickerText|android.text"', targetDevice, 3000);
      const lines = output.split('\n');

      for (const line of lines) {
        const code = OtpSniffer.extractCodeFromText(line);
        if (code) {
          return {
            code,
            source: 'NOTIFICATION_BUFFER',
            fullMessage: line.trim(),
            timestamp: Date.now(),
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Universal fetch: tries SMS inbox first, falls back to notification buffer.
   */
  public async fetchLatestOtp(targetDevice?: string): Promise<OtpResult | null> {
    const fromSms = await this.readRecentSmsOtp(targetDevice);
    if (fromSms) return fromSms;

    return this.sniffNotificationOtp(targetDevice);
  }
}

export const otpSniffer = OtpSniffer.getInstance();
