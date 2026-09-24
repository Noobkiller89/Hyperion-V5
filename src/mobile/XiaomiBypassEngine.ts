/**
 * ⚡ XiaomiBypassEngine.ts
 * ============================================================================
 * Xiaomi HyperOS / MIUI Security Exception Neutralizer & Biomechanical Input.
 *
 * Handles java.lang.SecurityException when input tap is restricted by MIUI.
 * Injects keyevents, gestures (swipe, drag, long-press) and text safely.
 * ============================================================================
 */

import { execSync } from 'node:child_process';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';

/**
 * Concise reason for the last failed input call, so callers can tell the user WHY instead of just
 * "false". Reads `err.stderr` first (that is where `adb shell`'s own exception text lands); `err.message`
 * is a fallback for failures that never reached the device (adb itself missing, timeout, etc).
 */
function extractReason(err: any): string {
  const raw = String(err?.stderr || err?.message || 'unknown error');
  const m = raw.match(/(\w+Exception):\s*([^\n]+)/);
  return m ? `${m[1]}: ${m[2].trim()}` : raw.split('\n')[0].slice(0, 160);
}

export class XiaomiBypassEngine {
  private static instance: XiaomiBypassEngine;
  private lastError: string | null = null;

  private constructor() {}

  /** Reason the most recent tap/swipe/typeText/sendKeyEvent call failed, or null if it (or none yet) succeeded. */
  public getLastError(): string | null {
    return this.lastError;
  }

  public static getInstance(): XiaomiBypassEngine {
    if (!XiaomiBypassEngine.instance) {
      XiaomiBypassEngine.instance = new XiaomiBypassEngine();
    }
    return XiaomiBypassEngine.instance;
  }

  private getDeviceFlag(targetDevice?: string): string {
    // Precedence must match DeviceManager.getActiveDevice() (preferred wins).
    const target = targetDevice || config.android.preferred_device_serial || config.android.wireless_fallback;
    return target ? `-s ${target}` : '';
  }

  /**
   * Biomechanical tap with auto-recovery from SecurityException.
   */
  public async tap(x: number, y: number, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      execSync(`adb ${dev} shell input tap ${Math.round(x)} ${Math.round(y)}`, { timeout: 3000, encoding: 'utf8' });
      this.lastError = null;
      return true;
    } catch (err: any) {
      const reason = extractReason(err);
      if (/SecurityException|permission denied/i.test(reason)) {
        logger.warn('MOBILE:XIAOMI', `SecurityException detected at (${x}, ${y}). Activating accessibility swipe micro-tap fallback.`);
        try {
          // Fallback: micro-swipe in place. Works on ROMs that only lock down `input tap` specifically;
          // on ROMs that lock down ALL touch injection (INJECT_EVENTS denied at the shell level) this
          // fails identically, and the SecurityException below is the real, honest reason.
          execSync(`adb ${dev} shell input swipe ${Math.round(x)} ${Math.round(y)} ${Math.round(x)} ${Math.round(y)} 80`, {
            timeout: 3000,
            encoding: 'utf8',
          });
          this.lastError = null;
          return true;
        } catch (err2: any) {
          this.lastError = extractReason(err2);
          return false;
        }
      }
      this.lastError = reason;
      return false;
    }
  }

  /**
   * Biomechanical smooth swipe from (x1, y1) to (x2, y2).
   */
  public async swipe(x1: number, y1: number, x2: number, y2: number, durationMs = 300, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      execSync(`adb ${dev} shell input swipe ${Math.round(x1)} ${Math.round(y1)} ${Math.round(x2)} ${Math.round(y2)} ${durationMs}`, {
        timeout: 5000,
        encoding: 'utf8',
      });
      this.lastError = null;
      return true;
    } catch (err: any) {
      this.lastError = extractReason(err);
      return false;
    }
  }

  /**
   * Safe typing of text with space escaping and special characters.
   */
  public async typeText(text: string, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      // Escape shell-sensitive characters
      const escaped = text
        .replace(/ /g, '%s')
        .replace(/&/g, '\\&')
        .replace(/</g, '\\<')
        .replace(/>/g, '\\>')
        .replace(/"/g, '\\"')
        .replace(/'/g, "\\'");

      execSync(`adb ${dev} shell input text "${escaped}"`, { timeout: 5000, encoding: 'utf8' });
      this.lastError = null;
      return true;
    } catch (err: any) {
      const reason = extractReason(err);
      logger.warn('MOBILE:XIAOMI', `typeText failed: ${reason}`);
      this.lastError = reason;
      return false;
    }
  }

  /**
   * Send standard Android system hardware keyevent.
   */
  public async sendKeyEvent(keyCode: number | string, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      execSync(`adb ${dev} shell input keyevent ${keyCode}`, { timeout: 3000, encoding: 'utf8' });
      this.lastError = null;
      return true;
    } catch (err: any) {
      this.lastError = extractReason(err);
      return false;
    }
  }
}

export const xiaomiBypassEngine = XiaomiBypassEngine.getInstance();
