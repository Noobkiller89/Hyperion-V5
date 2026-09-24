/**
 * 📲 DeviceManager.ts
 * ============================================================================
 * Android Device Manager, Auto-Discovery & Telemetry Engine for Hyperion V5.
 * 
 * Auto-detects USB, WiFi and emulator devices, auto-reconnects wireless devices,
 * inspects battery/display/resolution and controls device state (wake/unlock).
 * ============================================================================
 */

import { execSync } from 'node:child_process';
import { adbClient, AdbDeviceEntry } from './AdbClient.js';
import { xiaomiBypassEngine } from './XiaomiBypassEngine.js';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';

export interface DeviceTelemetry {
  serial: string;
  model: string;
  manufacturer: string;
  androidVersion: string;
  batteryLevel: number;
  isCharging: boolean;
  screenOn: boolean;
  screenLocked: boolean;
  resolution: { width: number; height: number };
  density: number;
}

export class DeviceManager {
  private static instance: DeviceManager;

  private constructor() {}

  public static getInstance(): DeviceManager {
    if (!DeviceManager.instance) {
      DeviceManager.instance = new DeviceManager();
    }
    return DeviceManager.instance;
  }

  /**
   * Get the primary active Android device.
   */
  public async getActiveDevice(): Promise<AdbDeviceEntry | null> {
    const devices = await adbClient.listDevices();
    const ready = devices.filter((d) => d.state === 'device');

    if (ready.length === 0) {
      return null;
    }

    // Match preferred if specified
    const preferred = config.android.preferred_device_serial || config.android.wireless_fallback;
    if (preferred) {
      const match = ready.find((d) => d.serial === preferred);
      if (match) return match;
    }

    return ready[0];
  }

  /**
   * Gather full hardware telemetry from the device.
   */
  public async getDeviceTelemetry(targetDevice?: string): Promise<DeviceTelemetry | null> {
    const dev = targetDevice || (await this.getActiveDevice())?.serial;
    if (!dev) return null;

    try {
      const model = await this.getProp('ro.product.model', dev);
      const manufacturer = await this.getProp('ro.product.manufacturer', dev);
      const androidVersion = await this.getProp('ro.build.version.release', dev);

      // Battery
      let batteryLevel = 100;
      let isCharging = false;
      try {
        const batOut = await adbClient.executeShell('dumpsys battery', dev, 3000);
        const levelMatch = batOut.match(/level:\s*(\d+)/);
        const statusMatch = batOut.match(/status:\s*(\d+)/);
        if (levelMatch) batteryLevel = parseInt(levelMatch[1], 10);
        if (statusMatch) isCharging = statusMatch[1] === '2' || statusMatch[1] === '5';
      } catch {}

      // Screen power state
      let screenOn = true;
      let screenLocked = false;
      try {
        const pwrOut = await adbClient.executeShell('dumpsys power | grep -E "mHoldingDisplay|Display Power"', dev, 3000);
        screenOn = pwrOut.includes('state=ON') || pwrOut.includes('mHoldingDisplaySuspendBlocker=true');
      } catch {}

      // Resolution
      let width = 1080;
      let height = 2400;
      let density = 440;
      try {
        const sizeOut = await adbClient.executeShell('wm size', dev, 2000);
        const sizeMatch = sizeOut.match(/Physical size:\s*(\d+)x(\d+)/);
        if (sizeMatch) {
          width = parseInt(sizeMatch[1], 10);
          height = parseInt(sizeMatch[2], 10);
        }

        const densOut = await adbClient.executeShell('wm density', dev, 2000);
        const densMatch = densOut.match(/Physical density:\s*(\d+)/);
        if (densMatch) density = parseInt(densMatch[1], 10);
      } catch {}

      return {
        serial: dev,
        model: model || 'Android Device',
        manufacturer: manufacturer || 'Unknown',
        androidVersion: androidVersion || '13',
        batteryLevel,
        isCharging,
        screenOn,
        screenLocked,
        resolution: { width, height },
        density,
      };
    } catch (err: any) {
      logger.warn('MOBILE:DEVICE', `Telemetry collection error: ${err.message}`);
      return null;
    }
  }

  /**
   * Wake up device and attempt swipe unlock.
   */
  private lastWakeDiagnostic: string | null = null;

  /** Human explanation for the last wakeAndUnlock() failure (which ROM setting to check, if we know). */
  public getLastWakeDiagnostic(): string | null {
    return this.lastWakeDiagnostic;
  }

  public async wakeAndUnlock(targetDevice?: string): Promise<boolean> {
    const dev = targetDevice || (await this.getActiveDevice())?.serial;
    if (!dev) {
      this.lastWakeDiagnostic = 'No hay un dispositivo Android conectado.';
      return false;
    }

    this.lastWakeDiagnostic = null;
    // Route through the shared input engine (not a raw shell call) so every ROM's SecurityException
    // recovery and diagnostics are consistent, whether the device is Xiaomi/HyperOS, stock Android or
    // another OEM skin (e.g. Infinix XOS).
    const woke = await xiaomiBypassEngine.sendKeyEvent(224, dev); // wake up
    await xiaomiBypassEngine.sendKeyEvent(82, dev); // menu / dismiss simple lockscreen
    const swiped = await xiaomiBypassEngine.swipe(500, 1600, 500, 400, 300, dev); // swipe-to-unlock
    if (woke && swiped) return true;

    const reason = xiaomiBypassEngine.getLastError();
    if (reason && /SecurityException|INJECT_EVENTS/.test(reason)) {
      const manufacturer = (await this.getProp('ro.product.manufacturer', dev).catch(() => '')).toLowerCase();
      this.lastWakeDiagnostic = /xiaomi|redmi|poco/.test(manufacturer)
        ? `El sistema (${manufacturer || 'HyperOS/MIUI'}) rechaza la inyeccion de toques por ADB: ${reason}. Activa "Depuracion USB (Ajustes de seguridad)" en Opciones de desarrollador (requiere SIM y cuenta Mi verificada) y vuelve a intentar.`
        : `El sistema rechaza la inyeccion de toques por ADB: ${reason}. Revisa Opciones de desarrollador por una opcion similar a "Depuracion USB (Ajustes de seguridad)"; sin ella, este fabricante no permite controlar el telefono por ADB.`;
    } else if (reason) {
      this.lastWakeDiagnostic = reason;
    }
    return false;
  }

  private async getProp(key: string, dev: string): Promise<string> {
    try {
      const out = await adbClient.executeShell(`getprop ${key}`, dev, 2000);
      return out.trim();
    } catch {
      return '';
    }
  }
}

export const deviceManager = DeviceManager.getInstance();
