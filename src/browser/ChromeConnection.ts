import WebSocket from 'ws';
import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';

export interface CdpTarget {
  id: string;
  title: string;
  type: string;
  url: string;
  webSocketDebuggerUrl: string;
}

export class ChromeConnection {
  private static instance: ChromeConnection;
  private ws: WebSocket | null = null;
  private currentPort = 9222;
  private messageCallbacks: Map<number, { resolve: (val: any) => void; reject: (err: any) => void }> = new Map();
  private eventListeners: Map<string, Array<(params: any) => void>> = new Map();

  public static getInstance(): ChromeConnection {
    if (!ChromeConnection.instance) {
      ChromeConnection.instance = new ChromeConnection();
    }
    return ChromeConnection.instance;
  }

  public async getActiveTarget(portOverride?: number): Promise<CdpTarget> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
    this.currentPort = port;

    const resp = await axios.get(`http://127.0.0.1:${port}/json/list`, { timeout: 2000 });
    const targets: CdpTarget[] = resp.data;
    const pageTarget = targets.find((t) => t.type === 'page' && !t.url.startsWith('chrome-extension://')) || targets[0];

    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error(`No active CDP page target found on port ${port}`);
    }
    return pageTarget;
  }

  public async getOrConnectWs(portOverride?: number): Promise<WebSocket> {
    const target = await this.getActiveTarget(portOverride);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return this.ws;
    }

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      const timeout = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error(`WebSocket connection timeout to ${target.webSocketDebuggerUrl}`));
      }, 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        this.ws = ws;
        logger.info('CDP', `Connected to Chrome target: "${target.title}" on port ${this.currentPort}`);
        resolve(ws);
      });

      ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.id !== undefined && this.messageCallbacks.has(msg.id)) {
            const cb = this.messageCallbacks.get(msg.id)!;
            this.messageCallbacks.delete(msg.id);
            if (msg.error) cb.reject(new Error(JSON.stringify(msg.error)));
            else cb.resolve(msg.result);
          } else if (msg.method) {
            const listeners = this.eventListeners.get(msg.method) || [];
            for (const l of listeners) {
              try { l(msg.params); } catch {}
            }
          }
        } catch {}
      });

      ws.on('error', (err) => {
        logger.warn('CDP', `WebSocket error: ${err.message}`);
      });

      ws.on('close', () => {
        this.ws = null;
        logger.info('CDP', 'WebSocket connection closed');
      });
    });
  }

  public async send(method: string, params: any = {}, portOverride?: number): Promise<any> {
    const ws = await this.getOrConnectWs(portOverride);
    const id = Math.floor(Math.random() * 1000000);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.messageCallbacks.delete(id);
        reject(new Error(`CDP command ${method} timed out (15s)`));
      }, 15000);

      this.messageCallbacks.set(id, {
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  public on(event: string, callback: (params: any) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  public off(event: string, callback: (params: any) => void): void {
    const arr = this.eventListeners.get(event);
    if (!arr) return;
    this.eventListeners.set(event, arr.filter((cb) => cb !== callback));
  }

  public isSocketConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

export const chromeConnection = ChromeConnection.getInstance();
