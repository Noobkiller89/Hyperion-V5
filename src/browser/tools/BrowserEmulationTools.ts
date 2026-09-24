import { chromeConnection } from '../ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export interface DeviceMetrics {
  width: number;
  height: number;
  deviceScaleFactor?: number;
  mobile?: boolean;
  userAgent?: string;
}

export class BrowserEmulationTools {
  private networkRequests: Array<{ url: string; method: string; status?: number; timestamp: number }> = [];
  private networkMonitoringEnabled = false;
  private performanceEnabled = false;

  constructor() {
    chromeConnection.on('Network.requestWillBeSent', (params: any) => {
      this.networkRequests.push({
        url: params.request.url,
        method: params.request.method,
        timestamp: Date.now(),
      });
      if (this.networkRequests.length > 500) this.networkRequests.shift();
    });

    chromeConnection.on('Network.responseReceived', (params: any) => {
      const match = this.networkRequests.find((r) => r.url === params.response.url);
      if (match) {
        match.status = params.response.status;
      }
    });
  }

  public async emulateDevice(metrics: DeviceMetrics): Promise<boolean> {
    logger.info('EMULATION', `Emulating device ${metrics.width}x${metrics.height} (mobile=${Boolean(metrics.mobile)})`);
    await chromeConnection.send('Emulation.setDeviceMetricsOverride', {
      width: metrics.width,
      height: metrics.height,
      deviceScaleFactor: metrics.deviceScaleFactor || 1,
      mobile: Boolean(metrics.mobile),
    });

    if (metrics.userAgent) {
      await chromeConnection.send('Network.setUserAgentOverride', {
        userAgent: metrics.userAgent,
      });
    }
    return true;
  }

  public async setColorScheme(scheme: 'dark' | 'light' | 'none'): Promise<boolean> {
    await chromeConnection.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: scheme }],
    });
    return true;
  }

  public async enableNetworkMonitoring(): Promise<boolean> {
    await chromeConnection.send('Network.enable');
    this.networkMonitoringEnabled = true;
    return true;
  }

  /**
   * getNetworkRequests() used to always resolve to `[]` — not because no
   * traffic occurred, but because nothing anywhere ever called
   * enableNetworkMonitoring(), so `Network.enable` was never sent and the
   * constructor's requestWillBeSent/responseReceived listeners never fired.
   */
  public async getNetworkRequests(limit = 50): Promise<Array<{ url: string; method: string; status?: number; timestamp: number }>> {
    if (!this.networkMonitoringEnabled) {
      await this.enableNetworkMonitoring();
    }
    return this.networkRequests.slice(-limit);
  }

  public async getPerformanceMetrics(): Promise<Record<string, number>> {
    if (!this.performanceEnabled) {
      await chromeConnection.send('Performance.enable');
      this.performanceEnabled = true;
    }
    const res = await chromeConnection.send('Performance.getMetrics');
    const result: Record<string, number> = {};
    for (const m of res.metrics || []) {
      result[m.name] = m.value;
    }
    return result;
  }
}

export const browserEmulationTools = new BrowserEmulationTools();
