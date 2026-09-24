import axios from 'axios';
import { config } from './Config.js';
import { logger } from './Logger.js';
import { environmentProfiler } from './EnvironmentProfiler.js';
import { dynamicPortManager } from './DynamicPortManager.js';
import { chromeConnection } from '../browser/ChromeConnection.js';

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
    // Prefer whatever Chrome is actually driving the viewport/omni_web right now (a Hyperion
    // agent profile's own dynamic port, set via chromeConnection.setActivePort on open) over the
    // static chrome_cdp cascade slot: once the user is on the agent-profile workflow, that fixed
    // slot has nothing listening on it — nothing is ever launched there — so this used to report
    // "offline" while a real, connected browser sat on a different port the whole time.
    const port = chromeConnection.getActivePort() ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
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
    const port = dynamicPortManager.getAllocatedPort('desktop_bridge') ?? config.ports.desktop_bridge_primary;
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
    const port = dynamicPortManager.getAllocatedPort('android_adb_daemon') || config.android.adb_port;
    const endpoint = `127.0.0.1:${port}`;
    const start = Date.now();

    // Real probes, matching checkWebHealth/checkDesktopHealth — this used to
    // unconditionally report 'online' with zero verification.
    const adbDaemonReachable = await environmentProfiler.probePort(port);
    const devices = environmentProfiler.getConnectedAndroidDevices();

    if (!adbDaemonReachable) {
      return {
        surface: 'mobile',
        status: 'offline',
        endpoint,
        details: { message: `ADB daemon not reachable on port ${port}` },
      };
    }

    return {
      surface: 'mobile',
      status: devices.length > 0 ? 'online' : 'degraded',
      endpoint,
      latency_ms: Date.now() - start,
      details: {
        adb_port: port,
        wireless_target: config.android.wireless_fallback,
        platform_tools: config.android.platform_tools_path,
        connectedDevices: devices,
        message: devices.length > 0 ? undefined : 'ADB daemon reachable but no device/emulator is connected',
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
