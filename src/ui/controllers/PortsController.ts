import { Request, Response } from 'express';
import { dynamicPortManager, PortSurface } from '../../core/DynamicPortManager.js';
import { config } from '../../core/Config.js';
import { logger } from '../../core/Logger.js';

export class PortsController {
  public static async getPorts(_req: Request, res: Response): Promise<void> {
    try {
      const chromePort = dynamicPortManager.getAllocatedPort('chrome_cdp');
      const bridgePort = dynamicPortManager.getAllocatedPort('desktop_bridge');
      const missionPort = dynamicPortManager.getAllocatedPort('mission_control');
      const adbPort = config.android.adb_port;

      const [chromeFree, bridgeFree, missionFree, adbFree] = await Promise.all([
        dynamicPortManager.isPortAvailable(chromePort),
        dynamicPortManager.isPortAvailable(bridgePort),
        dynamicPortManager.isPortAvailable(missionPort),
        dynamicPortManager.isPortAvailable(adbPort),
      ]);

      res.json({
        success: true,
        allocations: {
          chrome_cdp: {
            port: chromePort,
            inUse: !chromeFree,
            range: config.ports.chrome_cdp_range,
          },
          desktop_bridge: {
            port: bridgePort,
            inUse: !bridgeFree,
            range: config.ports.desktop_bridge_range,
          },
          mission_control: {
            port: missionPort,
            inUse: !missionFree,
            range: config.ports.mission_control_range,
          },
          android_adb: {
            port: adbPort,
            inUse: !adbFree,
          },
        },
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
