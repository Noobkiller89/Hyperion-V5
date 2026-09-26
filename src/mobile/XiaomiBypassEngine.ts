/**
 * ⚡ XiaomiBypassEngine.ts
 * ============================================================================
 * Xiaomi HyperOS / MIUI Security Exception Neutralizer & Biomechanical Input.
 *
 * Handles java.lang.SecurityException when input tap is restricted by MIUI.
 * Injects keyevents, gestures (swipe, drag, long-press) and text safely.
 * ============================================================================
 */

import { adbDeviceArgs, quoteForDeviceShell, runAdb } from './adbExec.js';
import { logger } from '../core/Logger.js';

/**
 * Concise reason for the last failed input call, so callers can tell the user WHY instead of just
 * "false". Reads `err.stderr` first (that is where `adb shell`'s own exception text lands); `err.message`
 * is a fallback for failures that never reached the device (adb itself missing, timeout, etc).
 */
/** Integer string for a coordinate or duration; NaN (bad input) becomes 0 instead of reaching the shell. */
const px = (n: number): string => String(Math.round(Number(n)) || 0);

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

  /** `adb [-s serial] shell input <args>`; numbers are rounded so nothing else reaches the phone's shell. */
  private input(targetDevice: string | undefined, args: string[], timeout: number): void {
    runAdb([...adbDeviceArgs(targetDevice), 'shell', 'input', ...args], { timeout });
  }

  /**
   * Biomechanical tap with auto-recovery from SecurityException.
   */
  public async tap(x: number, y: number, targetDevice?: string): Promise<boolean> {
    try {
      this.input(targetDevice, ['tap', px(x), px(y)], 3000);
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
          this.input(targetDevice, ['swipe', px(x), px(y), px(x), px(y), '80'], 3000);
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
    try {
      this.input(targetDevice, ['swipe', px(x1), px(y1), px(x2), px(y2), px(durationMs)], 5000);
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
    try {
      // `input text` needs %s for spaces; single quotes keep & < > ; $ " ' literal on the phone's shell.
      this.input(targetDevice, ['text', quoteForDeviceShell(text.replace(/ /g, '%s'))], 5000);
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
    try {
      const key = String(keyCode);
      if (!/^[A-Za-z0-9_]+$/.test(key)) throw new Error(`Invalid keyevent: ${key}`);
      this.input(targetDevice, ['keyevent', key], 3000);
      this.lastError = null;
      return true;
    } catch (err: any) {
      this.lastError = extractReason(err);
      return false;
    }
  }
}

export const xiaomiBypassEngine = XiaomiBypassEngine.getInstance();
