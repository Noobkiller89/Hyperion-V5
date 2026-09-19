import WebSocket from 'ws';
import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';

export interface NetworkRequestInfo {
  requestId: string;
  url: string;
  method: string;
  status?: number;
  type?: string;
  timestamp: number;
}

export interface ConsoleLogEntry {
  type: string;
  text: string;
  timestamp: number;
}

export class CdpSuperpowers {
  private static instance: CdpSuperpowers;
  private consoleLogs: ConsoleLogEntry[] = [];
  private networkRequests: NetworkRequestInfo[] = [];

  public static getInstance(): CdpSuperpowers {
    if (!CdpSuperpowers.instance) {
      CdpSuperpowers.instance = new CdpSuperpowers();
    }
    return CdpSuperpowers.instance;
  }

  private async getWsUrl(portOverride?: number): Promise<string> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary;
    const resp = await axios.get(`http://127.0.0.1:${port}/json/list`, { timeout: 1500 });
    const pages = resp.data;
    const target = pages.find((p: any) => p.type === 'page') || pages[0];
    if (!target?.webSocketDebuggerUrl) {
      throw new Error(`No WebSocket debugger target available on port ${port}`);
    }
    return target.webSocketDebuggerUrl;
  }

  public async executeCdpCommand(method: string, params: any = {}, portOverride?: number): Promise<any> {
    const wsUrl = await this.getWsUrl(portOverride);
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const id = Math.floor(Math.random() * 1000000);
      const timeout = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error(`CDP command ${method} timed out`));
      }, 5000);

      ws.on('open', () => {
        ws.send(JSON.stringify({ id, method, params }));
      });

      ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.id === id) {
            clearTimeout(timeout);
            ws.close();
            if (msg.error) reject(new Error(JSON.stringify(msg.error)));
            else resolve(msg.result);
          }
        } catch {}
      });

      ws.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  /**
   * Enables zero-popup file uploads and downloads.
   */
  public async setupBypasses(downloadPath?: string, portOverride?: number): Promise<boolean> {
    try {
      await this.executeCdpCommand('Page.enable', {}, portOverride);
      await this.executeCdpCommand('Page.setInterceptFileChooserDialog', { enabled: true }, portOverride);

      if (downloadPath) {
        await this.executeCdpCommand(
          'Page.setDownloadBehavior',
          {
            behavior: 'allow',
            downloadPath,
          },
          portOverride
        );
      }
      logger.info('WEB', 'Zero-Popup File Chooser & Download bypasses enabled via CDP.');
      return true;
    } catch (err: any) {
      logger.warn('WEB', `Could not setup bypasses: ${err.message}`);
      return false;
    }
  }

  /**
   * Injects files directly into an input element without triggering OS open-dialog.
   */
  public async uploadFilesDirect(backendNodeId: number, files: string[], portOverride?: number): Promise<boolean> {
    await this.executeCdpCommand(
      'DOM.setFileInputFiles',
      {
        backendNodeId,
        files,
      },
      portOverride
    );
    logger.info('WEB', `Injected ${files.length} files via DOM.setFileInputFiles (Zero-Popup compliant)`);
    return true;
  }

  /**
   * Retrieves all cookies for the current page context.
   */
  public async getCookies(urls?: string[], portOverride?: number): Promise<any[]> {
    const res = await this.executeCdpCommand('Network.getCookies', { urls: urls || [] }, portOverride);
    return res?.cookies || [];
  }

  /**
   * Sets a cookie in the active browser session.
   */
  public async setCookie(
    name: string,
    value: string,
    domain: string,
    pathStr = '/',
    portOverride?: number
  ): Promise<boolean> {
    await this.executeCdpCommand(
      'Network.setCookie',
      {
        name,
        value,
        domain,
        path: pathStr,
      },
      portOverride
    );
    return true;
  }

  /**
   * Dumps LocalStorage key-value pairs from the active page.
   */
  public async getLocalStorage(portOverride?: number): Promise<Record<string, string>> {
    const script = `
      (function() {
        var store = {};
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          store[k] = localStorage.getItem(k);
        }
        return store;
      })();
    `;
    const res = await this.executeCdpCommand(
      'Runtime.evaluate',
      {
        expression: script,
        returnByValue: true,
      },
      portOverride
    );
    return res?.result?.value || {};
  }
}

export const cdpSuperpowers = CdpSuperpowers.getInstance();
