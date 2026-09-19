import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { ScreenResolutionAdapter } from './ScreenResolutionAdapter.js';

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

  private getBridgeBaseUrl(portOverride?: number): string {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('desktop_bridge') ?? config.ports.desktop_bridge_primary;
    return `http://127.0.0.1:${port}`;
  }

  public async listWindows(portOverride?: number): Promise<Win32WindowInfo[]> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/windows`;
    try {
      const res = await axios.get(url, { timeout: 2000 });
      const rawWindows = res.data?.windows || res.data || [];
      return rawWindows.map((w: any) => ({
        hwnd: w.hwnd,
        title: w.title || '',
        className: w.class_name || w.className,
        pid: w.pid,
        rect: {
          left: w.rect?.left ?? w.left ?? 0,
          top: w.rect?.top ?? w.top ?? 0,
          right: w.rect?.right ?? w.right ?? 0,
          bottom: w.rect?.bottom ?? w.bottom ?? 0,
          width: w.rect?.width ?? (w.right !== undefined && w.left !== undefined ? w.right - w.left : 0),
          height: w.rect?.height ?? (w.bottom !== undefined && w.top !== undefined ? w.bottom - w.top : 0),
        },
        isCloaked: Boolean(w.is_cloaked || w.isCloaked),
        desktopId: w.desktop_id ?? w.desktopId,
      }));
    } catch (err: any) {
      logger.warn('DESKTOP', `Win32 Bridge /windows unavailable: ${err.message}`);
      return [];
    }
  }

  public async focusWindow(hwnd: number, portOverride?: number): Promise<boolean> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/focus`;
    try {
      const res = await axios.post(url, { hwnd }, { timeout: 1500 });
      return res.data?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Failed to focus HWND ${hwnd}: ${err.message}`);
      return false;
    }
  }

  public async switchDesktop(desktopId: number, portOverride?: number): Promise<boolean> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/switch_desktop`;
    try {
      const res = await axios.post(url, { desktop: desktopId }, { timeout: 2000 });
      logger.info('DESKTOP', `Switched cleanly to Windows Virtual Desktop ${desktopId}`);
      return res.data?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Failed to switch to virtual desktop ${desktopId}: ${err.message}`);
      return false;
    }
  }

  public async click(x: number, y: number, button = 'left', portOverride?: number): Promise<boolean> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/click`;
    try {
      const res = await axios.post(url, { x, y, button }, { timeout: 1500 });
      return res.data?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `Physical click failed at (${x}, ${y}): ${err.message}`);
      return false;
    }
  }

  public async sendHardwareScancode(key: string, modifiers?: string[], portOverride?: number): Promise<boolean> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/press`;
    try {
      const res = await axios.post(url, { key, modifiers: modifiers || [] }, { timeout: 1500 });
      return res.data?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `DirectInput scancode press failed for key ${key}: ${err.message}`);
      return false;
    }
  }

  public async getClipboard(portOverride?: number): Promise<string> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/clipboard`;
    try {
      const res = await axios.get(url, { timeout: 1500 });
      return res.data?.content || res.data?.text || '';
    } catch {
      return '';
    }
  }

  public async setClipboard(text: string, portOverride?: number): Promise<boolean> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/clipboard`;
    try {
      const res = await axios.post(url, { text }, { timeout: 1500 });
      return res.data?.success ?? true;
    } catch {
      return false;
    }
  }

  public async performDesktopOcr(portOverride?: number): Promise<OcrResultItem[]> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/ocr`;
    try {
      const res = await axios.post(url, {}, { timeout: 4000 });
      return res.data?.results || [];
    } catch {
      return [];
    }
  }

  public async screenshot(portOverride?: number): Promise<string> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/screenshot`;
    try {
      const res = await axios.get(url, { timeout: 3000 });
      if (res.data?.image) return res.data.image;
      if (res.data?.base64) return res.data.base64;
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
