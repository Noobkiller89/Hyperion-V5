import { Request, Response } from 'express';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { chromeProfileManager } from '../../browser/ChromeProfileManager.js';
import { logger } from '../../core/Logger.js';

export class BrowserController {
  public static async getTabs(_req: Request, res: Response): Promise<void> {
    try {
      const targets = await chromeConnection.listTargets();
      const tabs = targets
        .filter((t) => t.type === 'page' && !t.url.startsWith('chrome-extension://'))
        .map((t) => ({
          id: t.id,
          title: t.title,
          url: t.url,
          webSocketDebuggerUrl: t.webSocketDebuggerUrl,
        }));
      const port = chromeConnection.getCurrentPort();
      res.json({ success: true, count: tabs.length, tabs, port, activeId: chromeConnection.getCurrentTargetId(port) });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to list tabs: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async switchTab(req: Request, res: Response): Promise<void> {
    const { targetId } = req.body;
    if (!targetId) {
      res.status(400).json({ error: 'targetId is required' });
      return;
    }
    try {
      const ok = await chromeConnection.activateTarget(targetId);
      res.json({ success: ok, targetId });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to activate tab: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async injectOverlay(_req: Request, res: Response): Promise<void> {
    try {
      const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
      const result = await ManusOverlayEngine.getInstance().injectOverlay();
      res.json({ success: true, count: result.count });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to inject overlay: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async killOverlay(_req: Request, res: Response): Promise<void> {
    try {
      const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
      const ok = await ManusOverlayEngine.getInstance().killOverlay();
      res.json({ success: ok });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to kill overlay: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async pauseOverlay(_req: Request, res: Response): Promise<void> {
    try {
      const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
      const ok = await ManusOverlayEngine.getInstance().pauseOverlay();
      res.json({ success: ok });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to pause overlay: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async resumeOverlay(_req: Request, res: Response): Promise<void> {
    try {
      const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
      const ok = await ManusOverlayEngine.getInstance().resumeOverlay();
      res.json({ success: ok });
    } catch (err: any) {
      logger.error('BROWSER_CONTROLLER', `Failed to resume overlay: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /** Lists real installed browsers/profiles as possible cookie/password copy SOURCES for a new Hyperion agent profile. */
  public static async getProfiles(req: Request, res: Response): Promise<void> {
    // ?running=0 skips the process scan (a few seconds) for screens that only need the profile list.
    const browsers = req.query.running === '0' ? chromeProfileManager.overview() : await chromeProfileManager.overviewWithRunning();
    res.json({ success: true, browsers });
  }

  public static async agentProfiles(req: Request, res: Response): Promise<void> {
    const { agentProfileManager } = await import('../../browser/AgentProfiles.js');
    const { action, name, browser, purpose, urls, settings, copyFrom, open } = req.body || {};
    try {
      let out: any;
      if (req.method === 'GET' || !action || action === 'list') out = { profiles: agentProfileManager.list() };
      else if (action === 'create') {
        out = agentProfileManager.create(String(name || ''), browser || 'chrome', purpose || '', { settings, copyFrom });
        if (open !== false) out = await agentProfileManager.openProfile(out.id);
      }
      else if (action === 'open') out = await agentProfileManager.openProfile(String(name), urls || []);
      else if (action === 'close') out = await agentProfileManager.closeProfile(String(name));
      else if (action === 'update') out = agentProfileManager.updateSettings(String(name), settings || {});
      else if (action === 'delete') {
        await agentProfileManager.deleteProfile(String(name));
        out = { deleted: true };
      } else {
        res.status(400).json({ error: 'Unknown action ' + action });
        return;
      }
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  public static async flows(req: Request, res: Response): Promise<void> {
    const { flowRecorder } = await import('../../browser/FlowRecorder.js');
    try {
      const id = req.params.id;
      if (!id) {
        res.json({ success: true, flows: flowRecorder.list() });
        return;
      }
      if (req.params.file) {
        res.type('image/jpeg').sendFile(flowRecorder.thumbPath(id, req.params.file));
        return;
      }
      res.json({ success: true, ...flowRecorder.read(id, false) });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  }
}
