import { Request, Response } from 'express';
import { desktopBridgeClient } from '../../desktop/DesktopBridgeClient.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';
import { virtualDesktopManager } from '../../desktop/VirtualDesktopManager.js';
import { logger } from '../../core/Logger.js';

export class DesktopController {
  public static async getDesktops(_req: Request, res: Response): Promise<void> {
    try {
      const activeDesktop = await virtualDesktopManager.getActiveDesktopId();
      const totalDesktops = await virtualDesktopManager.getDesktopsCount();
      const partitioned = await win32Superpowers.getWindowsPartitioned();

      res.json({
        success: true,
        activeDesktop,
        totalDesktops,
        desktops: partitioned,
      });
    } catch (err: any) {
      logger.error('DESKTOP_CONTROLLER', `Failed to get desktops: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async switchDesktop(req: Request, res: Response): Promise<void> {
    const { desktopId } = req.body;
    if (typeof desktopId !== 'number' || desktopId < 1) {
      res.status(400).json({ error: 'desktopId must be a positive integer (1..N)' });
      return;
    }

    try {
      const success = await desktopBridgeClient.switchDesktop(desktopId);
      res.json({ success, activeDesktop: desktopId });
    } catch (err: any) {
      logger.error('DESKTOP_CONTROLLER', `Failed to switch desktop: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async sendScancode(req: Request, res: Response): Promise<void> {
    const { key, action, durationMs } = req.body;
    if (!key) {
      res.status(400).json({ error: 'key or chord is required' });
      return;
    }

    try {
      const success = await desktopBridgeClient.pressScancode(key, action || 'press', durationMs || 50);
      res.json({ success, key, action: action || 'press' });
    } catch (err: any) {
      logger.error('DESKTOP_CONTROLLER', `Failed to send scancode: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async listWindows(_req: Request, res: Response): Promise<void> {
    try {
      const windows = await win32Superpowers.listWindows();
      res.json({ success: true, count: windows.length, windows });
    } catch (err: any) {
      logger.error('DESKTOP_CONTROLLER', `Failed to list windows: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async focusWindow(req: Request, res: Response): Promise<void> {
    const { hwnd } = req.body;
    if (!hwnd) {
      res.status(400).json({ error: 'hwnd is required' });
      return;
    }

    try {
      const ok = await win32Superpowers.focusWindow(Number(hwnd));
      res.json({ success: ok, hwnd });
    } catch (err: any) {
      logger.error('DESKTOP_CONTROLLER', `Failed to focus window ${hwnd}: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }
}
