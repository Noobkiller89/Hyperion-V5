import { Request, Response } from 'express';
import { dynamicPortManager, PortSurface } from '../../core/DynamicPortManager.js';
import { config } from '../../core/Config.js';
import { logger } from '../../core/Logger.js';

export class PortsController {
  public static async getPorts(_req: Request, res: Response): Promise<void> {
    try {
      // Power-Grid scan: read the REAL allocated ports (dynamic cascade or
      // manual overrides), never assume a fixed 9000..9008 layout — the
      // cascade base shifts automatically if it's occupied by another process.
      const surfaceRoles: Record<PortSurface, string> = {
        mission_control: 'Mission Control Pilot UX & Dashboard (frontend)',
        backend_core: 'Backend Core API (Express/REST)',
        master_orchestrator: 'Master Orchestrator / SurfaceRouter / EventBus',
        desktop_bridge: 'Win32 Desktop Bridge — real desktop (primary/visible virtual desktop)',
        desktop_bridge_virtual: 'Win32 Desktop Bridge — AI-dedicated secondary virtual desktop',
        chrome_cdp: 'Chrome CDP Primary (Visible)',
        virtual_chrome: 'Virtual Chrome Headless (Dedicated AI Sandbox)',
        terminal_admin: 'Terminal Admin Elevated Worker (UAC/UIPI)',
        cli_bridge: 'bin/hyperion.js CLI status/command server',
        android_adb: 'Android ADB Proxy / Stream',
        android_adb_daemon: 'Real adb.exe server (ANDROID_ADB_SERVER_PORT)',
        sse: 'Real-time SSE / Event Stream',
      };
      const allocations = dynamicPortManager.getAllAllocations();

      const powerGrid: Record<string, { role: string; inUse: boolean; surface: PortSurface }> = {};
      const allocationsPayload: Record<string, { port: number; inUse: boolean }> = {};

      for (const surface of Object.keys(surfaceRoles) as PortSurface[]) {
        const port = allocations[surface];
        const free = await dynamicPortManager.isPortAvailable(port);
        powerGrid[String(port)] = { role: surfaceRoles[surface], inUse: !free, surface };
        allocationsPayload[surface] = { port, inUse: !free };
      }

      res.json({
        success: true,
        mode: dynamicPortManager.getMode(),
        cascadeBasePort: dynamicPortManager.getCascadeBasePort(),
        powerGrid,
        allocations: allocationsPayload,
        // The real ADB daemon is external (adb start-server), reachable at whatever port
        // ANDROID_ADB_SERVER_PORT was set to (now part of the cascade); android_adb above is
        // Hyperion's own HTTP proxy for it — two different things.
        adbDaemon: await (async () => {
          const p = dynamicPortManager.getAllocatedPort('android_adb_daemon') || config.android.adb_port;
          return { port: p, inUse: !(await dynamicPortManager.isPortAvailable(p)) };
        })(),
      });
    } catch (err: any) {
      logger.error('PORTS_CONTROLLER', `Failed to query ports: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async scanRange(req: Request, res: Response): Promise<void> {
    const { start, end } = req.body;
    if (typeof start !== 'number' || typeof end !== 'number' || start > end) {
      res.status(400).json({ error: 'Invalid range: start and end must be numbers with start <= end.' });
      return;
    }

    try {
      const results: Array<{ port: number; available: boolean }> = [];
      for (let p = start; p <= end; p++) {
        const available = await dynamicPortManager.isPortAvailable(p);
        results.push({ port: p, available });
      }

      res.json({ success: true, range: [start, end], scan: results });
    } catch (err: any) {
      logger.error('PORTS_CONTROLLER', `Range scan failed: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async updatePort(req: Request, res: Response): Promise<void> {
    const { surface, port } = req.body;
    const validSurfaces: PortSurface[] = ['chrome_cdp', 'desktop_bridge', 'mission_control'];

    if (!validSurfaces.includes(surface) || typeof port !== 'number') {
      res.status(400).json({ error: 'Invalid payload: surface must be chrome_cdp, desktop_bridge, or mission_control, and port must be a number.' });
      return;
    }

    try {
      await dynamicPortManager.setCustomPort(surface, port);
      logger.info('PORTS_CONTROLLER', `Reconfigured surface port: ${surface} -> ${port}`);
      res.json({ success: true, surface, port, message: `Port for ${surface} successfully set to ${port}` });
    } catch (err: any) {
      logger.error('PORTS_CONTROLLER', `Failed to update port: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }
}
