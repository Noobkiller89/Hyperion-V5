import axios from 'axios';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { Server as SocketIoServer } from 'socket.io';
import { SystemTelemetry, SurfaceConnectionStatus } from '../types/MissionControlTypes.js';
import { dynamicPortManager } from '../../core/DynamicPortManager.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { chromeLauncher } from '../../browser/ChromeLauncher.js';
import { manusOverlayEngine } from '../../overlay/ManusOverlayEngine.js';
import { manusOverlayExecutor } from '../../agents/executors/web/ManusOverlayExecutor.js';
import { config } from '../../core/Config.js';
import { logger } from '../../core/Logger.js';

const execAsync = promisify(exec);

export class TelemetryBroadcaster {
  private static instance: TelemetryBroadcaster;
  private io?: SocketIoServer;
  private timer?: NodeJS.Timeout;
  private startTime = Date.now();
  private totalScreenshots = 0;
  private totalMacros = 0;

  public static getInstance(): TelemetryBroadcaster {
    if (!TelemetryBroadcaster.instance) {
      TelemetryBroadcaster.instance = new TelemetryBroadcaster();
    }
    return TelemetryBroadcaster.instance;
  }

  public setSocketServer(io: SocketIoServer): void {
    this.io = io;
  }

  public start(intervalMs = 2000): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(async () => {
      try {
        const telemetry = await this.gatherTelemetry();
        if (this.io) {
          this.io.emit('telemetry:update', telemetry);
        }
      } catch (err: any) {
        logger.debug('TELEMETRY', `Gather error: ${err.message}`);
      }
    }, intervalMs);
    if (this.timer.unref) {
      this.timer.unref();
    }
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  public recordMacroExecution(): void {
    this.totalMacros += 1;
  }

  public recordScreenshot(): void {
    this.totalScreenshots += 1;
  }

  public async gatherTelemetry(): Promise<SystemTelemetry> {
    const mem = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    const chromeStatus = await this.checkChromeStatus();
    const desktopStatus = await this.checkDesktopStatus();
    const mobileStatus = await this.checkMobileStatus();
    const tokenMetrics = (await import('../../engines/AgentTokenTracker.js')).agentTokenTracker.getSummary();

    return {
      timestamp: Date.now(),
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
      memory: {
        rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
        heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
        heapTotalMb: Math.round((mem.heapTotal / (1024 * 1024)) * 10) / 10,
        externalMb: Math.round((mem.external / (1024 * 1024)) * 10) / 10,
      },
      cpu: {
        user: Math.round(cpuUsage.user / 1000),
        system: Math.round(cpuUsage.system / 1000),
      },
      surfaces: {
        chrome: chromeStatus,
        desktop: desktopStatus,
        mobile: mobileStatus,
      },
      ports: {
        chrome_cdp: dynamicPortManager.getAllocatedPort('chrome_cdp'),
        desktop_bridge: dynamicPortManager.getAllocatedPort('desktop_bridge'),
        mission_control: dynamicPortManager.getAllocatedPort('mission_control'),
        adb: (dynamicPortManager.getAllocatedPort('android_adb_daemon') || config.android.adb_port),
      },
      stats: {
        activeSessions: 1,
        totalScreenshotsCaptured: this.totalScreenshots,
        totalMacroExecutions: this.totalMacros,
        // No more random increment — mirrors the one real, measured source
        // (AgentTokenTracker) instead of a fabricated counter that seeded at
        // 142000 and grew by a random 1500-4000 on every macro run.
        tokenSavingsAccumulated: tokenMetrics.totalTokensSaved,
      },
      tokenMetrics,
    };
  }

  /**
   * "Chrome connected" and "Manus overlay active" used to be two independent
   * manual steps. Here they're merged: a reachable Chrome auto-opens the
   * shared CDP socket and auto-injects/re-injects Manus if it isn't already
   * present (e.g. after a page navigation cleared the singleton) — "online"
   * now means both are true, not just that the process is up.
   */
  private async checkChromeStatus(): Promise<SurfaceConnectionStatus> {
    // Prefer whichever Chrome is actually driving omni_web/the viewport right now (a Hyperion
    // agent profile's own dynamic port, set via chromeConnection.setActivePort on open) over the
    // static chrome_cdp cascade slot: nothing is ever launched on that fixed slot once the user is
    // on the agent-profile workflow (the old "take control of the real browser" feature that used
    // to bind there was removed), so this used to always report the surface offline/connecting
    // while a real, connected agent-profile browser sat on a different port the whole time.
    const port = chromeConnection.getActivePort() ?? dynamicPortManager.getAllocatedPort('chrome_cdp');
    const start = Date.now();
    try {
      const res = await axios.get(`http://127.0.0.1:${port}/json/version`, { timeout: 800 });

      let wsConnected = chromeConnection.isSocketConnected();
      if (!wsConnected) {
        try {
          await chromeConnection.getOrConnectWs(port);
          wsConnected = true;
        } catch {
          wsConnected = false;
        }
      }

      let overlayActive = false;
      if (wsConnected) {
        overlayActive = await manusOverlayEngine.isOverlayActive(port);
        if (!overlayActive) {
          try {
            await manusOverlayExecutor.ensureOverlayActive();
            // ensureOverlayActive() resolving without throwing is not proof
            // the overlay singleton actually exists in the page — re-check
            // the real DOM state instead of assuming success from a bare
            // non-throw.
            overlayActive = await manusOverlayEngine.isOverlayActive(port);
          } catch (err: any) {
            logger.warn('TELEMETRY', `Auto Manus overlay injection failed: ${err.message}`);
          }
        }
      }

      return {
        surface: 'chrome',
        state: wsConnected && overlayActive ? 'online' : 'connecting',
        port,
        latencyMs: Date.now() - start,
        details: {
          browser: res.data?.Browser || 'Chrome',
          protocolVersion: res.data?.['Protocol-Version'],
          manusOverlayActive: overlayActive,
        },
        lastSeen: Date.now(),
      };
    } catch {
      // Chrome isn't reachable at all: auto-launch an isolated, visible CDP
      // instance instead of leaving the surface permanently OFFLINE waiting
      // for someone to start Chrome by hand. Fire-and-forget — ChromeLauncher
      // itself guards against a second launch if one is already in flight,
      // and the next telemetry tick(s) will pick up the result.
      // Never pop a real Chrome window from a test run.
      if (process.env.VITEST || process.env.NODE_ENV === 'test') {
        return { surface: 'chrome', state: 'offline', port, latencyMs: -1, lastSeen: 0 };
      }
      return {
        surface: 'chrome',
        state: 'offline',
        port,
        latencyMs: -1,
        lastSeen: 0,
      };
    }
  }

  private async checkDesktopStatus(): Promise<SurfaceConnectionStatus> {
    const port = dynamicPortManager.getAllocatedPort('desktop_bridge');
    const start = Date.now();
    try {
      const res = await axios.get(`http://127.0.0.1:${port}/status`, { timeout: 800 });
      return {
        surface: 'desktop',
        state: 'online',
        port,
        latencyMs: Date.now() - start,
        details: {
          version: res.data?.version || 'v2.0.0',
          monitors: res.data?.monitors?.length || 1,
        },
        lastSeen: Date.now(),
      };
    } catch {
      // Not reachable: the DesktopBridgeServer guards its own concurrent
      // launches, so it's safe to call this on every tick when offline.
      const { desktopBridgeServer } = await import('../../core/DesktopBridgeServer.js');
      desktopBridgeServer.ensureRunning(port).catch((err: any) => {
        logger.warn('TELEMETRY', `Auto-restart of Desktop Bridge Server failed: ${err.message}`);
      });

      return {
        surface: 'desktop',
        state: 'offline',
        port,
        latencyMs: -1,
        lastSeen: 0,
      };
    }
  }

  private async checkMobileStatus(): Promise<SurfaceConnectionStatus> {
    const start = Date.now();
    try {
      const { stdout } = await execAsync('adb devices', { timeout: 1000 });
      const hasDevice = stdout.split('\n').slice(1).some((line) => line.trim().endsWith('device'));
      return {
        surface: 'mobile',
        state: hasDevice ? 'online' : 'offline',
        port: (dynamicPortManager.getAllocatedPort('android_adb_daemon') || config.android.adb_port),
        latencyMs: Date.now() - start,
        details: {
          deviceFound: hasDevice,
        },
        lastSeen: hasDevice ? Date.now() : 0,
      };
    } catch {
      return {
        surface: 'mobile',
        state: 'offline',
        port: (dynamicPortManager.getAllocatedPort('android_adb_daemon') || config.android.adb_port),
        latencyMs: -1,
        lastSeen: 0,
      };
    }
  }
}

export const telemetryBroadcaster = TelemetryBroadcaster.getInstance();
