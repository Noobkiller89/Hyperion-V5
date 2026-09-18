import axios from 'axios';
import { config } from './Config.js';
import { logger } from './Logger.js';

export interface SurfaceHealth {
  surface: 'web' | 'desktop' | 'mobile';
  status: 'online' | 'offline' | 'degraded';
  endpoint: string;
  latency_ms?: number;
  details?: Record<string, any>;
}

export class TrinityOrchestrator {
  private static instance: TrinityOrchestrator;

  private constructor() {}

  public static getInstance(): TrinityOrchestrator {
    if (!TrinityOrchestrator.instance) {
      TrinityOrchestrator.instance = new TrinityOrchestrator();
    }
    return TrinityOrchestrator.instance;
  }

  public async checkWebHealth(): Promise<SurfaceHealth> {
    const port = config.ports.chrome_cdp_primary;
    const endpoint = `http://127.0.0.1:${port}/json/version`;
    const start = Date.now();
    try {
      const res = await axios.get(endpoint, { timeout: config.timeouts.cdp_connection_ms });
      return {
        surface: 'web',
        status: 'online',
        endpoint: `127.0.0.1:${port}`,
        latency_ms: Date.now() - start,
        details: { browser: res.data.Browser, protocol: res.data['Protocol-Version'] },
      };
    } catch (err: any) {
      return {
        surface: 'web',
        status: 'offline',
        endpoint: `127.0.0.1:${port}`,
        details: { message: err.message },
      };
    }
  }

  public async checkDesktopHealth(): Promise<SurfaceHealth> {
    const port = config.ports.desktop_bridge_primary;
    const endpoint = `http://127.0.0.1:${port}/status`;
    const start = Date.now();
    try {
      const res = await axios.get(endpoint, { timeout: config.timeouts.bridge_connection_ms });
      return {
        surface: 'desktop',
        status: 'online',
        endpoint: `127.0.0.1:${port}`,
        latency_ms: Date.now() - start,
        details: res.data,
      };
    } catch (err: any) {
      return {
        surface: 'desktop',
        status: 'offline',
        endpoint: `127.0.0.1:${port}`,
        details: { message: err.message },
      };
    }
  }

  public async checkMobileHealth(): Promise<SurfaceHealth> {
    const port = config.android.adb_port;
    const endpoint = `127.0.0.1:${port}`;
    return {
      surface: 'mobile',
      status: 'online',
      endpoint,
      details: {
        adb_port: port,
        wireless_target: config.android.wireless_fallback,
        platform_tools: config.android.platform_tools_path,
      },
    };
  }

  public async getFullTrinityStatus(): Promise<SurfaceHealth[]> {
    const [web, desktop, mobile] = await Promise.all([
      this.checkWebHealth(),
      this.checkDesktopHealth(),
      this.checkMobileHealth(),
    ]);
    return [web, desktop, mobile];
  }
}

export const orchestrator = TrinityOrchestrator.getInstance();
