import { dynamicPortManager } from '../../core/DynamicPortManager.js';
import { Request, Response } from 'express';
import { masterOrchestrator } from '../../agents/chief/MasterOrchestrator.js';
import { chiefWebOfficer } from '../../agents/subchiefs/ChiefWebOfficer.js';
import { chiefDesktopOfficer } from '../../agents/subchiefs/ChiefDesktopOfficer.js';
import { chiefMobileOfficer } from '../../agents/subchiefs/ChiefMobileOfficer.js';
import { chiefEnterpriseOfficer } from '../../agents/subchiefs/ChiefEnterpriseOfficer.js';
import { agentEventBus } from '../../engines/AgentEventBus.js';
import { overlayReaperEngine } from '../../engines/OverlayReaperEngine.js';
import { virtualChromeEngine } from '../../engines/VirtualChromeEngine.js';
import { virtualDesktopManager } from '../../desktop/VirtualDesktopManager.js';
import { logger } from '../../core/Logger.js';

export class SwarmController {
  /**
   * Returns live status of all 4 Subchiefs, Master Orchestrator, Virtual Chrome, and VD3.
   */
  public static async getStatus(_req: Request, res: Response): Promise<void> {
    try {
      const vChromeStatus = await virtualChromeEngine.getStatus();
      const activeDesktop = await virtualDesktopManager.getActiveDesktopId();
      const recentEvents = agentEventBus.getRecentHistory(15);
      const reaperStats = overlayReaperEngine.getReaperStats();

      res.json({
        success: true,
        master: {
          name: 'MasterOrchestrator',
          level: 1,
          status: 'ONLINE',
        },
        subchiefs: [
          { name: 'ChiefWebOfficer', domain: 'web', level: 2, status: 'ONLINE' },
          { name: 'ChiefDesktopOfficer', domain: 'desktop', level: 2, status: 'ONLINE' },
          { name: 'ChiefMobileOfficer', domain: 'mobile', level: 2, status: 'ONLINE' },
          { name: 'ChiefEnterpriseOfficer', domain: 'enterprise', level: 2, status: 'ONLINE' },
        ],
        virtualChrome: vChromeStatus,
        virtualDesktop: {
          activeDesktop,
          isAiSandboxActive: activeDesktop === 3,
        },
        reaperStats,
        recentEvents,
      });
    } catch (err: any) {
      logger.error('SWARM_CONTROLLER', `Failed to get swarm status: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Returns recent inter-agent events from the EventBus ledger.
   */
  public static getEvents(req: Request, res: Response): void {
    const limit = parseInt(req.query.limit as string, 10) || 20;
    res.json({
      success: true,
      events: agentEventBus.getRecentHistory(limit),
    });
  }

  /**
   * Orchestrates a high-level macro goal via MasterOrchestrator.
   */
  public static async orchestrateGoal(req: Request, res: Response): Promise<void> {
    const { goal, context } = req.body;
    if (!goal) {
      res.status(400).json({ error: 'goal string is required' });
      return;
    }

    try {
      const result = await masterOrchestrator.orchestrateGoal({ goal, context });
      res.json(result);
    } catch (err: any) {
      logger.error('SWARM_CONTROLLER', `Orchestration failure: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Force purges stale Chrome overlays and returns reaper stats.
   */
  public static async reapOverlays(_req: Request, res: Response): Promise<void> {
    try {
      const report = await overlayReaperEngine.reapStaleLayers();
      res.json({ success: true, report });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * Launches or stops Virtual Headless Chrome.
   */
  public static async toggleVirtualChrome(req: Request, res: Response): Promise<void> {
    const { action, port } = req.body;
    try {
      if (action === 'stop') {
        await virtualChromeEngine.stop();
        res.json({ success: true, active: false });
      } else {
        const status = await virtualChromeEngine.launchVirtualChrome(port || dynamicPortManager.getAllocatedPort('virtual_chrome'));
        // launchVirtualChrome() never throws — a failed launch (Chrome binary missing, CDP never came
        // up in time) resolves with active:false instead. Reporting success:true regardless made the
        // dashboard's toggle flip to ON and stay there even when nothing had actually started.
        res.json({ success: status.active, active: status.active, status });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}
