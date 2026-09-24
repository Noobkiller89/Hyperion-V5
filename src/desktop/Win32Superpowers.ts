import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { ScreenResolutionAdapter } from './ScreenResolutionAdapter.js';
import { virtualDesktopManager } from './VirtualDesktopManager.js';
import { ScancodeTranslator } from './ScancodeTranslator.js';
import { uiaTreeEngine, UiaNode } from './UiaTreeEngine.js';

export interface Win32WindowInfo {
  hwnd: number;
  title: string;
  className?: string;
  pid: number;
  rect: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  isCloaked: boolean;
  desktopId?: number;
}

export interface OcrResultItem {
  text: string;
  confidence: number;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export class Win32Superpowers {
  private static instance: Win32Superpowers;
  private adapter: ScreenResolutionAdapter;

  private constructor() {
    this.adapter = new ScreenResolutionAdapter();
  }

  public static getInstance(): Win32Superpowers {
    if (!Win32Superpowers.instance) {
      Win32Superpowers.instance = new Win32Superpowers();
    }
    return Win32Superpowers.instance;
  }

  private async requestBridge<T>(method: 'get' | 'post', path: string, data?: any, portOverride?: number): Promise<any> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('desktop_bridge') ?? config.ports.desktop_bridge_primary ?? 9903;
    const call = () =>
      axios({
        method,
        url: `http://127.0.0.1:${port}${path}`,
        data,
        timeout: 2000,
      });
    try {
      return (await call()).data;
    } catch (err: any) {
      // The bridge boots asynchronously and can be down; start it on demand once instead of failing silently.
      // Tests must fail fast instead of spawning a real Python bridge.
      if (!process.env.VITEST && portOverride === undefined && (err.code === 'ECONNREFUSED' || /ECONNREFUSED/.test(err.message || ''))) {
        const { desktopBridgeServer } = await import('../core/DesktopBridgeServer.js');
        if (await desktopBridgeServer.ensureRunning(port)) return (await call()).data;
      }
      throw err;
    }
  }

  /** Like listWindows but throws when the bridge cannot be reached, so callers never mistake "bridge down" for "no windows". */
  public async listWindowsStrict(portOverride?: number): Promise<Win32WindowInfo[]> {
    try {
      await this.requestBridge('get', '/status', undefined, portOverride);
    } catch (err: any) {
      throw new Error(`Desktop Bridge is not reachable (${err.message}). It is started automatically on demand; if it still fails run hyperion_doctor.`);
    }
    return this.listWindows(portOverride);
  }

  public async listWindows(portOverride?: number): Promise<Win32WindowInfo[]> {
    try {
      const res = await this.requestBridge('get', '/windows', undefined, portOverride);
      const rawWindows = res?.windows || res || [];
      return rawWindows.map((w: any) => {
        const rect = {
          left: w.rect?.left ?? w.left ?? 0,
          top: w.rect?.top ?? w.top ?? 0,
          right: w.rect?.right ?? w.right ?? 0,
          bottom: w.rect?.bottom ?? w.bottom ?? 0,
          width: w.rect?.width ?? (w.right !== undefined && w.left !== undefined ? w.right - w.left : 0),
          height: w.rect?.height ?? (w.bottom !== undefined && w.top !== undefined ? w.bottom - w.top : 0),
        };
        const cloakStatus = virtualDesktopManager.inspectCloakStatus(w.hwnd, w.is_cloaked || w.isCloaked, rect);

        return {
          hwnd: w.hwnd,
          title: w.title || '',
          className: w.class_name || w.className,
          pid: w.pid,
          rect,
          isCloaked: cloakStatus.isCloaked,
          desktopId: w.desktop_id ?? w.desktopId,
        };
      });
    } catch (err: any) {
      logger.warn('DESKTOP', `Win32 Bridge /windows unavailable: ${err.message}`);
      return [];
    }
  }

  public async getWindowsPartitioned(portOverride?: number): Promise<Record<number, Win32WindowInfo[]>> {
    const windows = await this.listWindows(portOverride);
    return virtualDesktopManager.partitionWindowsByDesktop(windows);
  }

  public async focusWindow(hwnd: number, portOverride?: number): Promise<boolean> {
    const windows = await this.listWindows(portOverride);
    const targetWin = windows.find((w) => w.hwnd === hwnd);

    // Rule 18 Transparent Uncloaking: If window is cloaked or offscreen (-32000, -32000)
    if (targetWin && (targetWin.isCloaked || (targetWin.rect && targetWin.rect.left <= -30000))) {
      const activeId = await virtualDesktopManager.getActiveDesktopId(portOverride);
      const targetDesktop = targetWin.desktopId || (activeId === 1 ? 2 : 1);
      logger.info('DESKTOP', `Rule 18: Window HWND ${hwnd} ("${targetWin.title}") is cloaked. Auto-uncloaking to desktop ${targetDesktop}...`);
      return virtualDesktopManager.focusAndUncloak(hwnd, targetDesktop, portOverride);
    }

    try {
      const res = await this.requestBridge('post', '/focus', { hwnd }, portOverride);
      return res?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Failed to focus HWND ${hwnd}: ${err.message}`);
      return false;
    }
  }

  /**
   * Anti-Duplication App Launcher (Rule 18 Enforcer):
   * If app is already open on either desktop, brings it to front instead of launching duplicates.
   */
  public async launchOrActivate(
    cmd: string,
    windowTitleMatch: string,
    args: string[] = [],
    portOverride?: number
  ): Promise<{ action: 'activated' | 'launched'; hwnd?: number; pid?: number }> {
    const windows = await this.listWindows(portOverride);
    const existing = windows.find((w) => w.title.toLowerCase().includes(windowTitleMatch.toLowerCase()));
    if (existing) {
      await this.focusWindow(existing.hwnd, portOverride);
      logger.info('DESKTOP', `Anti-Duplication: Activated existing window "${existing.title}" (HWND ${existing.hwnd}) instead of launching duplicate.`);
      return { action: 'activated', hwnd: existing.hwnd, pid: existing.pid };
    }
    const launchRes = await this.requestBridge('post', '/launch', { cmd, args }, portOverride).catch(() => ({ pid: undefined }));
    return { action: 'launched', pid: launchRes?.pid };
  }

  public async switchDesktop(desktopId: number, portOverride?: number): Promise<boolean> {
    try {
      const res = await this.requestBridge('post', '/switch_desktop', { desktop: desktopId, desktopId }, portOverride);
      logger.info('DESKTOP', `Switched cleanly to Windows Virtual Desktop ${desktopId}`);
      return res?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Failed to switch to virtual desktop ${desktopId}: ${err.message}`);
      return false;
    }
  }

  public async click(x: number, y: number, button = 'left', portOverride?: number): Promise<boolean> {
    try {
      const res = await this.requestBridge('post', '/click', { x, y, button }, portOverride);
      return res?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Physical click failed at (${x}, ${y}): ${err.message}`);
      return false;
    }
  }

  public async sendHardwareScancode(key: string, modifiers?: string[], portOverride?: number): Promise<boolean> {
    const payload = ScancodeTranslator.toSendInputPayload(key, 'press', 50);
    try {
      const res = await this.requestBridge('post', '/press', { ...payload, modifiers: modifiers || [] }, portOverride);
      return res?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `DirectInput scancode press failed for key ${key}: ${err.message}`);
      return false;
    }
  }

  public async getClipboard(portOverride?: number): Promise<string> {
    try {
      const res = await this.requestBridge('get', '/clipboard', undefined, portOverride);
      return res?.content || res?.text || '';
    } catch {
      return '';
    }
  }

  public async setClipboard(text: string, portOverride?: number): Promise<boolean> {
    try {
      const res = await this.requestBridge('post', '/clipboard', { text }, portOverride);
      return res?.success ?? true;
    } catch {
      return false;
    }
  }

  public async getUiaTree(hwnd?: number, portOverride?: number): Promise<UiaNode | null> {
    return uiaTreeEngine.captureHierarchy(hwnd, portOverride);
  }

  public async performDesktopOcr(portOverride?: number): Promise<OcrResultItem[]> {
    try {
      const res = await this.requestBridge('post', '/ocr', {}, portOverride);
      return res?.results || [];
    } catch {
      return [];
    }
  }

  public async screenshot(portOverride?: number): Promise<string> {
    try {
      const res = await this.requestBridge('get', '/screenshot', undefined, portOverride);
      if (res?.image) return res.image;
      if (res?.base64) return res.base64;
    } catch {
      try {
        const { PyAutoGuiEngine } = await import('./PyAutoGuiEngine.js');
        const local = await PyAutoGuiEngine.getInstance().screenshotFast();
        if (local && local.base64) return local.base64;
      } catch (err: any) {
        logger.warn('DESKTOP', `Win32 screenshot fallback failed: ${err.message}`);
      }
    }
    return '';
  }
}

export const win32Superpowers = Win32Superpowers.getInstance();
