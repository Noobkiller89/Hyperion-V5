import axios from 'axios';
import { pyAutoGuiEngine } from './PyAutoGuiEngine.js';
import { win32Superpowers } from './Win32Superpowers.js';
import { logger } from '../core/Logger.js';

export interface BridgeStatusResponse {
  online: boolean;
  activeDesktop?: number;
  mouse?: { x: number; y: number };
  resolution?: { width: number; height: number };
  mode: 'PORT_9000_REST' | 'PYAUTOGUI_FALLBACK';
}

export class DesktopBridgeClient {
  private static instance: DesktopBridgeClient;
  private baseUrl = 'http://127.0.0.1:9000';
  private timeoutMs = 1200;

  private constructor() {}

  public static getInstance(): DesktopBridgeClient {
    if (!DesktopBridgeClient.instance) {
      DesktopBridgeClient.instance = new DesktopBridgeClient();
    }
    return DesktopBridgeClient.instance;
  }

  public setBaseUrl(url: string): void {
    this.baseUrl = url;
  }

  /**
   * Check whether Port 9000 desktop bridge is alive.
   */
  public async getStatus(): Promise<BridgeStatusResponse> {
    try {
      const res = await axios.get(`${this.baseUrl}/status`, { timeout: this.timeoutMs });
      return {
        online: true,
        activeDesktop: res.data?.desktopId ?? 1,
        mouse: res.data?.mouse,
        resolution: res.data?.resolution,
        mode: 'PORT_9000_REST',
      };
    } catch {
      // Local fallback
      const mouse = await pyAutoGuiEngine.getMousePosition().catch(() => ({ x: 0, y: 0 }));
      return {
        online: false,
        activeDesktop: 1,
        mouse,
        mode: 'PYAUTOGUI_FALLBACK',
      };
    }
  }

  /**
   * Click action via Port 9000 with fallback to PyAutoGUI/Win32.
   */
  public async click(x: number, y: number, button: 'left' | 'right' | 'middle' = 'left', clicks: number = 1): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/click`, { x, y, button, clicks }, { timeout: this.timeoutMs });
      return true;
    } catch {
      return pyAutoGuiEngine.mouseClick(x, y, button, clicks);
    }
  }

  /**
   * Smooth mouse movement.
   */
  public async moveTo(x: number, y: number, smooth = true, duration = 0.2): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/move`, { x, y, smooth, duration }, { timeout: this.timeoutMs });
      return true;
    } catch {
      await pyAutoGuiEngine.mouseMove(x, y, duration, smooth);
      return true;
    }
  }

  /**
   * Keyboard key press / down / up.
   */
  public async sendKey(key: string, action: 'press' | 'down' | 'up' = 'press'): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/key`, { key, action }, { timeout: this.timeoutMs });
      return true;
    } catch {
      return pyAutoGuiEngine.keyboardHotkey([key]);
    }
  }

  /**
   * Text typing via bridge.
   */
  public async typeText(text: string, interval = 0.02): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/text`, { text, interval }, { timeout: this.timeoutMs });
      return true;
    } catch {
      return pyAutoGuiEngine.keyboardType(text, interval);
    }
  }

  /**
   * Drag and drop from source to destination.
   */
  public async drag(fromX: number, fromY: number, toX: number, toY: number, duration = 0.4): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/drag`, { fromX, fromY, toX, toY, duration }, { timeout: this.timeoutMs });
      return true;
    } catch {
      return pyAutoGuiEngine.mouseDrag(fromX, fromY, toX, toY, duration);
    }
  }

  /**
   * Focus a desktop window by title or HWND.
   */
  public async focusWindow(titleOrHwnd: string | number): Promise<boolean> {
    try {
      await axios.post(
        `${this.baseUrl}/focus`,
        { title: String(titleOrHwnd), hwnd: typeof titleOrHwnd === 'number' ? titleOrHwnd : undefined },
        { timeout: this.timeoutMs }
      );
      return true;
    } catch {
      if (typeof titleOrHwnd === 'number') {
        return win32Superpowers.focusWindow(titleOrHwnd);
      }
      const wins = await win32Superpowers.listWindows();
      const found = wins.find((w) => w.title.toLowerCase().includes(titleOrHwnd.toLowerCase()));
      if (found) {
        return win32Superpowers.focusWindow(found.hwnd);
      }
      return false;
    }
  }

  /**
   * Switch Windows 10/11 Virtual Desktop (Law 3: Zero confusion with cloaked windows).
   */
  public async switchDesktop(desktopId: number): Promise<boolean> {
    try {
      await axios.post(`${this.baseUrl}/switch_desktop`, { desktopId }, { timeout: this.timeoutMs });
      return true;
    } catch {
      return win32Superpowers.switchDesktop(desktopId);
    }
  }

  /**
   * Retrieve current mouse position.
   */
  public async getMousePos(): Promise<{ x: number; y: number }> {
    try {
      const res = await axios.get(`${this.baseUrl}/mouse_pos`, { timeout: this.timeoutMs });
      return res.data;
    } catch {
      return pyAutoGuiEngine.getMousePosition();
    }
  }

  /**
   * Retrieve pixel color at (x, y).
   */
  public async getPixel(x: number, y: number): Promise<{ r: number; g: number; b: number; hex: string }> {
    try {
      const res = await axios.get(`${this.baseUrl}/pixel`, { params: { x, y }, timeout: this.timeoutMs });
      return res.data;
    } catch {
      return pyAutoGuiEngine.getPixelColor(x, y);
    }
  }

  /**
   * Fast screenshot capture.
   */
  public async screenshot(): Promise<{ width: number; height: number; base64: string }> {
    try {
      const res = await axios.get(`${this.baseUrl}/screenshot`, { timeout: this.timeoutMs });
      return res.data;
    } catch {
      return pyAutoGuiEngine.screenshotFast();
    }
  }
}

export const desktopBridgeClient = DesktopBridgeClient.getInstance();
