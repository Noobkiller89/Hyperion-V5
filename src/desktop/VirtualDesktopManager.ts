/**
 * 🪟 VirtualDesktopManager.ts
 * ============================================================================
 * Universal Windows 10/11 Virtual Desktop & Cloaking Manager (Rule 18 Enforcer).
 * 
 * Prevents false "closed window" errors when windows reside in alternate virtual desktops
 * with coordinates (-32000, -32000) or DWMWA_CLOAKED flags.
 * Coordinates uncloaking, desktop switching, and normalizes geometries.
 * ============================================================================
 */

import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { Win32WindowInfo } from './Win32Superpowers.js';

export const DWM_CLOAKED_APP = 0x00000001;
export const DWM_CLOAKED_SHELL = 0x00000002;
export const DWM_CLOAKED_INHERITED = 0x00000004;

export type CloakReason = 'NOT_CLOAKED' | 'APP' | 'SHELL' | 'INHERITED' | 'UNKNOWN';

export interface CloakStatus {
  isCloaked: boolean;
  reason: CloakReason;
  flags: number;
  isInInactiveDesktop: boolean;
}

export interface NormalizedRect {
  u: number;
  v: number;
  w: number;
  h: number;
  isOffscreen: boolean;
}

export class VirtualDesktopManager {
  private static instance: VirtualDesktopManager;
  private activeDesktopId = 1;
  private totalDesktopsCount = 2; // default assumption: 2 virtual desktops

  private constructor() {}

  public static getInstance(): VirtualDesktopManager {
    if (!VirtualDesktopManager.instance) {
      VirtualDesktopManager.instance = new VirtualDesktopManager();
    }
    return VirtualDesktopManager.instance;
  }

  private getBridgeBaseUrl(portOverride?: number): string {
    const port =
      portOverride ??
      dynamicPortManager.getAllocatedPort('desktop_bridge') ??
      config.ports.desktop_bridge_primary;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * Determine cloaking status from raw DWM flags and window bounding box.
   * Recognizes (-32000, -32000) as the hallmark of inactive Windows virtual desktops.
   */
  public inspectCloakStatus(
    hwnd: number,
    rawCloakedFlag?: boolean | number,
    rect?: { left: number; top: number; right: number; bottom: number }
  ): CloakStatus {
    const flags = typeof rawCloakedFlag === 'number' ? rawCloakedFlag : rawCloakedFlag ? DWM_CLOAKED_SHELL : 0;
    const isNegativeCoord = Boolean(rect && (rect.left <= -30000 || rect.top <= -30000));

    if (!rawCloakedFlag && !isNegativeCoord) {
      return {
        isCloaked: false,
        reason: 'NOT_CLOAKED',
        flags: 0,
        isInInactiveDesktop: false,
      };
    }

    let reason: CloakReason = 'UNKNOWN';
    if (flags & DWM_CLOAKED_SHELL || isNegativeCoord) {
      reason = 'SHELL'; // Window is on another virtual desktop!
    } else if (flags & DWM_CLOAKED_APP) {
      reason = 'APP';
    } else if (flags & DWM_CLOAKED_INHERITED) {
      reason = 'INHERITED';
    }

    return {
      isCloaked: true,
      reason,
      flags,
      isInInactiveDesktop: reason === 'SHELL',
    };
  }

  /**
   * Get total count of active virtual desktops.
   */
  public async getDesktopsCount(portOverride?: number): Promise<number> {
    try {
      const res = await axios.get(`${this.getBridgeBaseUrl(portOverride)}/status`, { timeout: 1000 });
      if (res.data?.totalDesktops) {
        this.totalDesktopsCount = Number(res.data.totalDesktops);
      }
    } catch {
      // Default to the common baseline (2 virtual desktops)
    }
    return this.totalDesktopsCount;
  }

  /**
   * Get active desktop ID (1-indexed).
   */
  public async getActiveDesktopId(portOverride?: number): Promise<number> {
    try {
      const res = await axios.get(`${this.getBridgeBaseUrl(portOverride)}/status`, { timeout: 1000 });
      if (res.data?.desktopId || res.data?.activeDesktop) {
        this.activeDesktopId = Number(res.data.desktopId || res.data.activeDesktop);
      }
    } catch {
      // Return cached
    }
    return this.activeDesktopId;
  }

  /**
   * Group a list of open windows by their associated virtual desktop ID.
   */
  public partitionWindowsByDesktop(windows: Win32WindowInfo[]): Record<number, Win32WindowInfo[]> {
    const partitioned: Record<number, Win32WindowInfo[]> = {};

    for (const win of windows) {
      // If cloaked via shell or with coordinates (-32000, -32000), it belongs to an inactive desktop
      const cloak = this.inspectCloakStatus(win.hwnd, win.isCloaked, win.rect);
      let targetDesktop = win.desktopId;

      if (!targetDesktop) {
        if (cloak.isInInactiveDesktop) {
          // If active is 1, inactive is 2 (or vice versa)
          targetDesktop = this.activeDesktopId === 1 ? 2 : 1;
        } else {
          targetDesktop = this.activeDesktopId;
        }
      }

      if (!partitioned[targetDesktop]) {
        partitioned[targetDesktop] = [];
      }
      partitioned[targetDesktop].push({
        ...win,
        desktopId: targetDesktop,
      });
    }

    return partitioned;
  }

  /**
   * Safe uncloaking and focus pipeline (Rule 18):
   * 1. Check if window is cloaked in another desktop.
   * 2. If yes, switch to that virtual desktop first.
   * 3. Send focus command (SwitchToThisWindow / SetForegroundWindow).
   */
  public async focusAndUncloak(
    hwnd: number,
    targetDesktopId?: number,
    portOverride?: number
  ): Promise<boolean> {
    const url = this.getBridgeBaseUrl(portOverride);
    try {
      if (targetDesktopId && targetDesktopId !== this.activeDesktopId) {
        logger.info('DESKTOP', `Rule 18: Uncloaking window HWND ${hwnd} by switching to desktop ${targetDesktopId}`);
        await axios.post(`${url}/switch_desktop`, { desktop: targetDesktopId, desktopId: targetDesktopId }, { timeout: 2000 });
        this.activeDesktopId = targetDesktopId;
      }

      // Send focus request
      const focusRes = await axios.post(`${url}/focus`, { hwnd }, { timeout: 1500 });
      return focusRes.data?.success ?? true;
    } catch (err: any) {
      logger.warn('DESKTOP', `focusAndUncloak failed for HWND ${hwnd}: ${err.message}`);
      return false;
    }
  }

  /**
   * Convert physical pixel bounding rect to normalized (0.0 .. 1.0) coordinates.
   * Identifies (-32000, -32000) coordinates as offscreen.
   */
  public static normalizeCoordinates(
    rect: { left: number; top: number; width?: number; height?: number; right?: number; bottom?: number },
    screenWidth = 1920,
    screenHeight = 1080
  ): NormalizedRect {
    const w = rect.width ?? (rect.right !== undefined ? rect.right - rect.left : 0);
    const h = rect.height ?? (rect.bottom !== undefined ? rect.bottom - rect.top : 0);

    if (rect.left <= -30000 || rect.top <= -30000) {
      return {
        u: 0,
        v: 0,
        w: 0,
        h: 0,
        isOffscreen: true,
      };
    }

    const safeW = screenWidth > 0 ? screenWidth : 1920;
    const safeH = screenHeight > 0 ? screenHeight : 1080;

    return {
      u: Math.max(0, Math.min(1, rect.left / safeW)),
      v: Math.max(0, Math.min(1, rect.top / safeH)),
      w: Math.max(0, Math.min(1, w / safeW)),
      h: Math.max(0, Math.min(1, h / safeH)),
      isOffscreen: false,
    };
  }

  /**
   * Spatial layout telemetry for AI agents (Rule 18):
   * Returns active desktop, total count, and windows grouped by desktop.
   */
  public async getDesktopsTelemetry(portOverride?: number): Promise<{
    activeDesktop: number;
    totalDesktops: number;
    windowsByDesktop: Record<number, string[]>;
  }> {
    const activeDesktop = await this.getActiveDesktopId(portOverride);
    const totalDesktops = await this.getDesktopsCount(portOverride);
    
    const url = this.getBridgeBaseUrl(portOverride);
    let windows: Win32WindowInfo[] = [];
    try {
      const res = await axios.get(`${url}/windows`, { timeout: 1500 });
      if (Array.isArray(res.data?.windows)) {
        windows = res.data.windows.map((w: any) => ({
          hwnd: w.hwnd,
          title: w.title || '',
          className: w.class_name || w.className,
          pid: w.pid,
          rect: w.rect || { left: 0, top: 0, right: 0, bottom: 0 },
          isCloaked: Boolean(w.is_cloaked || w.isCloaked),
          desktopId: w.desktop_id ?? w.desktopId,
        }));
      }
    } catch {
      // Return empty windows list if bridge offline
    }

    const partitioned = this.partitionWindowsByDesktop(windows);
    const windowsByDesktop: Record<number, string[]> = {};
    for (const [id, wins] of Object.entries(partitioned)) {
      windowsByDesktop[Number(id)] = wins.map((w) => w.title).filter(Boolean);
    }

    return {
      activeDesktop,
      totalDesktops,
      windowsByDesktop,
    };
  }
}

export const virtualDesktopManager = VirtualDesktopManager.getInstance();
