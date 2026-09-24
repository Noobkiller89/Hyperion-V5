import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';
import { adbClient, AdbDeviceEntry } from './AdbClient.js';
import { deviceManager, DeviceTelemetry } from './DeviceManager.js';
import { uiAutomatorBridge, UiNode } from './UiAutomatorBridge.js';
import { xiaomiBypassEngine } from './XiaomiBypassEngine.js';
import { mediaExtractor, MediaFileEntry } from './MediaExtractor.js';
import { otpSniffer, OtpResult } from './OtpSniffer.js';
import { artemisRunner, ArtemisTaskResult } from './ArtemisRunner.js';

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

  // --- MÓDULO 1: DISCOVERY & ADB CLIENT ---
  public async listDevices(): Promise<AdbDeviceEntry[]> {
    return adbClient.listDevices();
  }

  public async getDeviceTelemetry(targetDevice?: string): Promise<DeviceTelemetry | null> {
    return deviceManager.getDeviceTelemetry(targetDevice);
  }

  public async wakeAndUnlock(targetDevice?: string): Promise<boolean> {
    return deviceManager.wakeAndUnlock(targetDevice);
  }

  // --- MÓDULO 2: BANKING SHIELD ENGINE (ANTI-DETECCIÓN EN CALIENTE) ---

  // --- MÓDULO 3: DYNAMIC-FIRST UIAUTOMATOR ---
  public async dumpUiHierarchy(targetDevice?: string): Promise<AndroidElementInfo[]> {
    const nodes = await uiAutomatorBridge.dumpHierarchy(targetDevice);
    return nodes.map((n) => ({
      resourceId: n.resourceId,
      text: n.text,
      contentDesc: n.contentDesc,
      className: n.className,
      bounds: {
        left: n.bounds.left,
        top: n.bounds.top,
        right: n.bounds.right,
        bottom: n.bounds.bottom,
        centerX: n.bounds.centerX,
        centerY: n.bounds.centerY,
      },
    }));
  }

  public async click(
    locator: { resourceId?: string; text?: string; coordinates?: { x: number; y: number } },
    targetDevice?: string
  ): Promise<boolean> {
    // 1. Dynamic Attempt
    if (locator.resourceId || locator.text) {
      const elements = await this.dumpUiHierarchy(targetDevice);
      const found = elements.find((e) => {
        if (locator.resourceId && e.resourceId === locator.resourceId) return true;
        if (locator.text && e.text?.includes(locator.text)) return true;
        return false;
      });

      if (found) {
        return xiaomiBypassEngine.tap(found.bounds.centerX, found.bounds.centerY, targetDevice);
      }
    }

    // 2. Coordinate Fallback
    if (locator.coordinates) {
      return xiaomiBypassEngine.tap(locator.coordinates.x, locator.coordinates.y, targetDevice);
    }

    return false;
  }

  public async typeText(text: string, targetDevice?: string): Promise<boolean> {
    return xiaomiBypassEngine.typeText(text, targetDevice);
  }

  public async sendKeyEvent(key: number | string, targetDevice?: string): Promise<boolean> {
    return xiaomiBypassEngine.sendKeyEvent(key, targetDevice);
  }

  // --- MÓDULO 4: STORAGE & WHATSAPP MEDIA DIRECT BYPASS ---
  public async pullLatestVoucher(targetDevice?: string): Promise<{ localPath: string; hash: string } | null> {
    return mediaExtractor.pullLatestVoucher(targetDevice);
  }

  public async pullFile(remotePath: string, localPath: string, targetDevice?: string): Promise<boolean> {
    return adbClient.pullFile(remotePath, localPath, targetDevice);
  }

  // --- MÓDULO 5: REAL-TIME 2FA OTP & SMS SNIFFER ---
  public async readRecentSmsOtp(targetDevice?: string): Promise<string | null> {
    const res = await otpSniffer.fetchLatestOtp(targetDevice);
    return res ? res.code : null;
  }

  public async getFullOtpInfo(targetDevice?: string): Promise<OtpResult | null> {
    return otpSniffer.fetchLatestOtp(targetDevice);
  }

  // --- MÓDULO 6: SCREENSHOT & STREAMING ---
  public async screenshot(targetDevice?: string): Promise<string> {
    const buf = await adbClient.captureScreenshot(targetDevice);
    return buf ? buf.toString('base64') : '';
  }

  // --- MÓDULO 7: ARTEMIS RUNNER ---
  public async runArtemisFlash(
    goal: string,
    actions: Array<{ type: 'click' | 'type' | 'swipe' | 'key'; target?: string; x?: number; y?: number; text?: string }>,
    targetDevice?: string
  ): Promise<ArtemisTaskResult> {
    return artemisRunner.runFlashTask(goal, actions, targetDevice);
  }

  public async runArtemisPro(
    goal: string,
    milestones: Array<{ name: string; verifyCondition: { resourceId?: string; text?: string } }>,
    targetDevice?: string
  ): Promise<ArtemisTaskResult> {
    return artemisRunner.runProTask(goal, milestones, targetDevice);
  }
}

export const artemisSuperpowers = ArtemisSuperpowers.getInstance();
