import net from 'node:net';
import { logger } from './Logger.js';
import { config } from './Config.js';
import { environmentPresetManager } from './EnvironmentPresetManager.js';

export type PortSurface = 'chrome_cdp' | 'desktop_bridge' | 'mission_control' | 'sse';

export class DynamicPortManager {
  private static instance: DynamicPortManager;
  private activeAllocations: Map<PortSurface, number> = new Map();

  private constructor() {
    this.activeAllocations.set('chrome_cdp', config.ports.chrome_cdp_primary);
    this.activeAllocations.set('desktop_bridge', config.ports.desktop_bridge_primary);
    this.activeAllocations.set('mission_control', config.ports.mission_control_primary);
    this.activeAllocations.set('sse', config.ports.sse_primary);
  }

  public static getInstance(): DynamicPortManager {
    if (!DynamicPortManager.instance) {
      DynamicPortManager.instance = new DynamicPortManager();
    }
    return DynamicPortManager.instance;
  }

  public async isPortAvailable(port: number, host = '127.0.0.1'): Promise<boolean> {
    return new Promise((resolve) => {
      const server = net.createServer();

      server.once('error', (err: any) => {
        if (err.code === 'EADDRINUSE') {
          resolve(false);
        } else {
          resolve(false);
        }
      });

      server.once('listening', () => {
        server.close(() => {
          resolve(true);
        });
      });

      server.listen(port, host);
    });
  }

  public async findAvailablePort(preferredPort: number, range: [number, number]): Promise<number> {
    const isPreferredFree = await this.isPortAvailable(preferredPort);
    if (isPreferredFree) {
      return preferredPort;
    }

    logger.warn('PORT_MANAGER', `Preferred port ${preferredPort} is in use. Scanning range [${range[0]}..${range[1]}]...`);

    const [start, end] = range;
    for (let p = start; p <= end; p++) {
      if (p === preferredPort) continue;
      const isFree = await this.isPortAvailable(p);
      if (isFree) {
        logger.info('PORT_MANAGER', `Discovered free alternative port: ${p}`);
        return p;
      }
    }

    throw new Error(`No available ports found in configured range [${start}..${end}]`);
  }

  public async resolvePort(surface: PortSurface, requestedPort?: number): Promise<number> {
    let preferred: number;
    let range: [number, number];

    switch (surface) {
      case 'chrome_cdp':
        preferred = requestedPort ?? this.activeAllocations.get('chrome_cdp') ?? config.ports.chrome_cdp_primary;
        range = config.ports.chrome_cdp_range;
        break;
      case 'desktop_bridge':
        preferred = requestedPort ?? this.activeAllocations.get('desktop_bridge') ?? config.ports.desktop_bridge_primary;
        range = config.ports.desktop_bridge_range;
        break;
      case 'mission_control':
        preferred = requestedPort ?? this.activeAllocations.get('mission_control') ?? config.ports.mission_control_primary;
        range = config.ports.mission_control_range;
        break;
      case 'sse':
        preferred = requestedPort ?? this.activeAllocations.get('sse') ?? config.ports.sse_primary;
        range = config.ports.sse_range;
        break;
    }

    const resolved = await this.findAvailablePort(preferred, range);
    this.activeAllocations.set(surface, resolved);

    // Sync to config
    if (surface === 'chrome_cdp') config.ports.chrome_cdp_primary = resolved;
    if (surface === 'desktop_bridge') config.ports.desktop_bridge_primary = resolved;
    if (surface === 'mission_control') config.ports.mission_control_primary = resolved;
    if (surface === 'sse') config.ports.sse_primary = resolved;

    // Sync to environment presets
    if (surface !== 'sse') {
      const mappedSurface = surface as 'chrome_cdp' | 'desktop_bridge' | 'mission_control';
      await environmentPresetManager.updatePortMapping(mappedSurface, resolved);
    }

    return resolved;
  }

  public getAllocatedPort(surface: PortSurface): number {
    return this.activeAllocations.get(surface) ?? 0;
  }

  public async setCustomPort(surface: PortSurface, port: number): Promise<number> {
    this.activeAllocations.set(surface, port);
    if (surface === 'chrome_cdp') config.ports.chrome_cdp_primary = port;
    if (surface === 'desktop_bridge') config.ports.desktop_bridge_primary = port;
    if (surface === 'mission_control') config.ports.mission_control_primary = port;
    if (surface === 'sse') config.ports.sse_primary = port;

    if (surface !== 'sse') {
      const mappedSurface = surface as 'chrome_cdp' | 'desktop_bridge' | 'mission_control';
      await environmentPresetManager.updatePortMapping(mappedSurface, port);
    }

    logger.info('PORT_MANAGER', `Updated custom port for ${surface} -> ${port}`);
    return port;
  }
}

export const dynamicPortManager = DynamicPortManager.getInstance();
