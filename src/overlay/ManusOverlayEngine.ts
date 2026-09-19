import WebSocket from 'ws';
import axios from 'axios';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { ScreenResolutionAdapter } from '../desktop/ScreenResolutionAdapter.js';
import { buildManusOverlayInjectionScript, OverlayElementDescriptor } from './ManusOverlayScript.js';

export interface NormalizedOverlayElement extends OverlayElementDescriptor {
  normalized: {
    u: number;
    v: number;
  };
}

export class ManusOverlayEngine {
  private static instance: ManusOverlayEngine;
  private adapter: ScreenResolutionAdapter;

  private constructor() {
    this.adapter = new ScreenResolutionAdapter();
  }

  public static getInstance(): ManusOverlayEngine {
    if (!ManusOverlayEngine.instance) {
      ManusOverlayEngine.instance = new ManusOverlayEngine();
    }
    return ManusOverlayEngine.instance;
  }

  private async getActivePageWsUrl(port: number): Promise<string> {
    try {
      const resp = await axios.get(`http://127.0.0.1:${port}/json/list`, { timeout: 1500 });
      const pages = resp.data;
      if (!Array.isArray(pages) || pages.length === 0) {
        throw new Error(`No active Chrome tabs found on port ${port}`);
      }

      // Prioritize standard page targets
      const target = pages.find((p: any) => p.type === 'page') || pages[0];
      if (!target.webSocketDebuggerUrl) {
        throw new Error(`Target tab has no webSocketDebuggerUrl on port ${port}`);
      }
      return target.webSocketDebuggerUrl;
    } catch (err: any) {
      throw new Error(`Failed to query Chrome tabs at http://127.0.0.1:${port}: ${err.message}`);
    }
  }

  private async executeCdp(wsUrl: string, method: string, params: any = {}): Promise<any> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const id = Math.floor(Math.random() * 1000000);
      const timeout = setTimeout(() => {
        try {
          ws.close();
        } catch {}
        reject(new Error(`CDP command ${method} timed out after 4000ms`));
      }, 4000);

      ws.on('open', () => {
        ws.send(JSON.stringify({ id, method, params }));
      });

      ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.id === id) {
            clearTimeout(timeout);
            ws.close();
            if (msg.error) {
              reject(new Error(JSON.stringify(msg.error)));
            } else {
              resolve(msg.result);
            }
          }
        } catch (e) {}
      });

      ws.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  public async injectOverlay(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
    const wsUrl = await this.getActivePageWsUrl(port);

    const script = buildManusOverlayInjectionScript();
    const result = await this.executeCdp(wsUrl, 'Runtime.evaluate', {
      expression: script,
      returnByValue: true,
      awaitPromise: true,
    });

    const val = result?.result?.value;
    const rawElements: OverlayElementDescriptor[] = val?.elements || [];

    const normalizedElements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    logger.info('WEB', `Manus Overlay V5 injected successfully: ${normalizedElements.length} elements badged.`);
    return {
      count: normalizedElements.length,
      elements: normalizedElements,
    };
  }

  public async getBadgedElements(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
    const wsUrl = await this.getActivePageWsUrl(port);

    const script = `
      (function() {
        if (!window.__HY_MANUS_SINGLETON) return [];
        return window.__HY_MANUS_SINGLETON.getElements();
      })();
    `;

    const result = await this.executeCdp(wsUrl, 'Runtime.evaluate', {
      expression: script,
      returnByValue: true,
    });

    const rawElements: OverlayElementDescriptor[] = result?.result?.value || [];
    const elements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    return {
      count: elements.length,
      elements,
    };
  }

  public async clearOverlay(portOverride?: number): Promise<boolean> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
    const wsUrl = await this.getActivePageWsUrl(port);

    const script = `
      (function() {
        if (window.__HY_MANUS_SINGLETON) {
          window.__HY_MANUS_SINGLETON.destroy();
          return true;
        }
        return false;
      })();
    `;

    await this.executeCdp(wsUrl, 'Runtime.evaluate', { expression: script });
    logger.info('WEB', 'Manus Overlay destroyed and cleaned from active tab.');
    return true;
  }

  public async killOverlay(portOverride?: number): Promise<boolean> {
    return this.clearOverlay(portOverride);
  }
}

export const manusOverlayEngine = ManusOverlayEngine.getInstance();
