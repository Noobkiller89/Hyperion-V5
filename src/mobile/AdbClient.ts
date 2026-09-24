/**
 * 📲 AdbClient.ts
 * ============================================================================
 * High-Performance Native ADB Socket & Process Wrapper for Hyperion V5.
 * 
 * Supports local and wireless devices on port 5037 (and proxy dynamic, base 9906).
 * Handles timeouts, automatic reconnects, screenshot streaming, and file transfers.
 * ============================================================================
 */

import { execSync, exec, execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import path from 'node:path';
import fs from 'node:fs';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';

export interface AdbDeviceEntry {
  serial: string;
  state: 'device' | 'unauthorized' | 'offline' | 'connecting';
  model?: string;
  product?: string;
  isWireless: boolean;
  ip?: string;
  port?: number;
}

export class AdbClient {
  private static instance: AdbClient;

  private noDeviceUntil = 0;

  private constructor() {}

  public static getInstance(): AdbClient {
    if (!AdbClient.instance) {
      AdbClient.instance = new AdbClient();
    }
    return AdbClient.instance;
  }

  private getDeviceFlag(targetDevice?: string): string {
    // Precedence must match DeviceManager.getActiveDevice() (preferred wins
    // over wireless fallback) — they used to disagree, so a real command
    // here could silently target a different physical device than whatever
    // health checks reported as "active".
    const target = targetDevice || config.android.preferred_device_serial || config.android.wireless_fallback;
    return target ? `-s ${target}` : '';
  }

  /**
   * Enumerate all connected devices (USB, Wireless, Emulators).
   */
  public async listDevices(): Promise<AdbDeviceEntry[]> {
    try {
      const output = execSync('adb devices -l', { encoding: 'utf8', timeout: 3000 });
      const lines = output.split('\n');
      const devices: AdbDeviceEntry[] = [];

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('List of devices attached')) continue;

        const parts = trimmed.split(/\s+/);
        if (parts.length >= 2) {
          const serial = parts[0];
          const stateStr = parts[1].toLowerCase();
          const state: 'device' | 'unauthorized' | 'offline' | 'connecting' =
            stateStr === 'device' ? 'device' : stateStr === 'unauthorized' ? 'unauthorized' : 'offline';

          const modelMatch = trimmed.match(/model:([^\s]+)/);
          const productMatch = trimmed.match(/product:([^\s]+)/);

          const isWireless = serial.includes(':');
          let ip: string | undefined;
          let port: number | undefined;

          if (isWireless) {
            const [ipPart, portPart] = serial.split(':');
            ip = ipPart;
            port = parseInt(portPart, 10);
          }

          devices.push({
            serial,
            state,
            model: modelMatch ? modelMatch[1] : undefined,
            product: productMatch ? productMatch[1] : undefined,
            isWireless,
            ip,
            port,
          });
        }
      }

      return devices;
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `Failed to list ADB devices: ${err.message}`);
      return [];
    }
  }

  /**
   * Connect to an Android device over Wireless ADB (WiFi).
   */
  public async connectWireless(ip: string, port: number): Promise<boolean> {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) || !Number.isInteger(port) || port < 1 || port > 65535) return false;
    try {
      const { stdout } = await execFileAsync('adb', ['connect', `${ip}:${port}`], { timeout: 5000 });
      logger.info('MOBILE:ADB', `adb connect response: ${stdout.trim()}`);
      return stdout.includes('connected to');
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `adb connect failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Pair with a device advertising Wireless Debugging (Android 11+): the one-time pairing code shown
   * next to "Pair device with pairing code" in Developer Options, on the pairing port (not the fixed
   * debugging port used by connectWireless). Uses execFile (no shell) since ip/port/code come from the UI.
   */
  public async pairWireless(ip: string, port: number, code: string): Promise<{ ok: boolean; message: string }> {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) || !Number.isInteger(port) || port < 1 || port > 65535 || !/^\d{6}$/.test(code)) {
      return { ok: false, message: 'IP, puerto o codigo con formato invalido.' };
    }
    try {
      const { stdout } = await execFileAsync('adb', ['pair', `${ip}:${port}`, code], { timeout: 8000 });
      logger.info('MOBILE:ADB', `adb pair response: ${stdout.trim()}`);
      return { ok: /Successfully paired/i.test(stdout), message: stdout.trim() };
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `adb pair failed: ${err.message}`);
      return { ok: false, message: String(err.stdout || err.message).trim() };
    }
  }

  /**
   * Disconnect a wireless device.
   */
  public async disconnect(serial: string): Promise<boolean> {
    try {
      execSync(`adb disconnect ${serial}`, { encoding: 'utf8', timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Execute a shell command on the target device.
   */
  public async executeShell(command: string, targetDevice?: string, timeoutMs = 8000): Promise<string> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const output = execSync(`adb ${dev} shell "${command.replace(/"/g, '\\"')}"`, {
        encoding: 'utf8',
        timeout: timeoutMs,
      });
      return output;
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `Shell command failed: ${command} -> ${err.message}`);
      throw err;
    }
  }

  /**
   * Pull a remote file from Android device to local filesystem.
   */
  public async pullFile(remotePath: string, localPath: string, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const localDir = path.dirname(localPath);
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      execSync(`adb ${dev} pull "${remotePath}" "${localPath}"`, { timeout: 15000, stdio: 'ignore' });
      return fs.existsSync(localPath);
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `pullFile failed from ${remotePath}: ${err.message}`);
      return false;
    }
  }

  /**
   * Push a local file to Android device.
   */
  public async pushFile(localPath: string, remotePath: string, targetDevice?: string): Promise<boolean> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      execSync(`adb ${dev} push "${localPath}" "${remotePath}"`, { timeout: 15000, stdio: 'ignore' });
      return true;
    } catch (err: any) {
      logger.warn('MOBILE:ADB', `pushFile failed to ${remotePath}: ${err.message}`);
      return false;
    }
  }

  /**
   * Fast screenshot capture into memory buffer via exec-out screencap.
   */
  public async captureScreenshot(targetDevice?: string): Promise<Buffer | null> {
    // With no device attached every attempt fails after spawning adb; remember that for a few seconds so
    // streaming loops do not spawn a process (and spam the log) every frame.
    if (Date.now() < this.noDeviceUntil) return null;
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const args = [...(dev ? dev.split(' ') : []), 'exec-out', 'screencap', '-p'];
      const { stdout } = await execFileAsync('adb', args, { timeout: 4000, maxBuffer: 15 * 1024 * 1024, encoding: 'buffer', windowsHide: true });
      return stdout as unknown as Buffer;
    } catch (err: any) {
      if (/no devices\/emulators found|device .* not found|offline/i.test(`${err.message} ${err.stderr || ''}`)) {
        this.noDeviceUntil = Date.now() + 5000;
        return null;
      }
      logger.warn('MOBILE:ADB', `captureScreenshot failed: ${String(err.message).split(/\r?\n/)[0]}`);
      return null;
    }
  }
}

export const adbClient = AdbClient.getInstance();
