import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';

export interface AndroidElementInfo {
  resourceId?: string;
  text?: string;
  contentDesc?: string;
  className?: string;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    centerX: number;
    centerY: number;
  };
}

export class ArtemisSuperpowers {
  private static instance: ArtemisSuperpowers;

  public static getInstance(): ArtemisSuperpowers {
    if (!ArtemisSuperpowers.instance) {
      ArtemisSuperpowers.instance = new ArtemisSuperpowers();
    }
    return ArtemisSuperpowers.instance;
  }

  private getDeviceFlag(targetDevice?: string): string {
    const target = targetDevice || config.android.wireless_fallback || config.android.preferred_device_serial;
    return target ? `-s ${target}` : '';
  }

  public async dumpUiHierarchy(targetDevice?: string): Promise<AndroidElementInfo[]> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      // Execute uiautomator dump directly
      const xmlOutput = execSync(`adb ${dev} exec-out uiautomator dump /dev/tty`, {
        encoding: 'utf8',
        timeout: 4000,
      });

      const elements: AndroidElementInfo[] = [];
      const regex = /<node[^>]*text="([^"]*)"[^>]*resource-id="([^"]*)"[^>]*class="([^"]*)"[^>]*content-desc="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g;
      let match;

      while ((match = regex.exec(xmlOutput)) !== null) {
        const [, text, resourceId, className, contentDesc, leftStr, topStr, rightStr, bottomStr] = match;
        const left = parseInt(leftStr, 10);
        const top = parseInt(topStr, 10);
        const right = parseInt(rightStr, 10);
        const bottom = parseInt(bottomStr, 10);

        elements.push({
          resourceId: resourceId || undefined,
          text: text || undefined,
          contentDesc: contentDesc || undefined,
          className,
          bounds: {
            left,
            top,
            right,
            bottom,
            centerX: Math.round(left + (right - left) / 2),
            centerY: Math.round(top + (bottom - top) / 2),
          },
        });
      }
      return elements;
    } catch (err: any) {
      logger.warn('MOBILE', `UI hierarchy dump failed: ${err.message}`);
      return [];
    }
  }

  public async click(
    locator: { resourceId?: string; text?: string; coordinates?: { x: number; y: number } },
    targetDevice?: string
  ): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);

    // 1. Dynamic Attempt (Search by ID or Text)
    if (locator.resourceId || locator.text) {
      const elements = await this.dumpUiHierarchy(targetDevice);
      const found = elements.find((e) => {
        if (locator.resourceId && e.resourceId === locator.resourceId) return true;
        if (locator.text && e.text?.includes(locator.text)) return true;
        return false;
      });

      if (found) {
        execSync(`adb ${dev} shell input tap ${found.bounds.centerX} ${found.bounds.centerY}`, { timeout: 2000 });
        logger.info('MOBILE', `Dynamic click succeeded on [${locator.resourceId || locator.text}] at (${found.bounds.centerX}, ${found.bounds.centerY})`);
        return true;
      }
    }

    // 2. Coordinate Fallback
    if (locator.coordinates) {
      execSync(`adb ${dev} shell input tap ${locator.coordinates.x} ${locator.coordinates.y}`, { timeout: 2000 });
      logger.info('MOBILE', `Coordinate fallback click performed at (${locator.coordinates.x}, ${locator.coordinates.y})`);
      return true;
    }

    return false;
  }

  public async pullFile(devicePath: string, localDestPath: string, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const destDir = path.dirname(localDestPath);
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      execSync(`adb ${dev} pull "${devicePath}" "${localDestPath}"`, { timeout: 10000 });
      logger.info('MOBILE', `File pulled successfully from Android: ${devicePath} -> ${localDestPath}`);
      return true;
    } catch (err: any) {
      logger.warn('MOBILE', `Failed to pull file ${devicePath}: ${err.message}`);
      return false;
    }
  }

  public async readRecentSmsOtp(targetDevice?: string): Promise<{ otp?: string; message?: string } | null> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const output = execSync(`adb ${dev} shell dumpsys notification --noredact`, {
        encoding: 'utf8',
        timeout: 3000,
      });

      // Match common OTP 4-8 digit codes in notification texts
      const otpRegex = /(?:code|código|verification|otp|is|es)[^0-9]*([0-9]{4,8})/i;
      const match = otpRegex.exec(output);
      if (match) {
        logger.info('MOBILE', `Extracted 2FA OTP code from Android notification: ${match[1]}`);
        return { otp: match[1], message: match[0] };
      }
      return null;
    } catch (err: any) {
      logger.warn('MOBILE', `Could not read notifications: ${err.message}`);
      return null;
    }
  }

  public async hasConnectedDevice(targetDevice?: string): Promise<boolean> {
    try {
      const output = execSync('adb devices', { encoding: 'utf8', timeout: 1500 });
      return output.split('\n').slice(1).some((line) => line.trim().endsWith('device'));
    } catch {
      return false;
    }
  }

  public async screenshot(targetDevice?: string): Promise<string> {
    const hasDev = await this.hasConnectedDevice(targetDevice);
    if (!hasDev) {
      return '';
    }
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const buffer = execSync(`adb ${dev} exec-out screencap -p`, {
        maxBuffer: 15 * 1024 * 1024,
        timeout: 2500,
      });
      return buffer.toString('base64');
    } catch (err: any) {
      logger.warn('MOBILE', `ADB screencap failed: ${err.message}`);
      return '';
    }
  }
}

export const artemisSuperpowers = ArtemisSuperpowers.getInstance();
