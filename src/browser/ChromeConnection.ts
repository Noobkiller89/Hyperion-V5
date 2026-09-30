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

interface CdpPortState {
  ws: WebSocket | null;
  host: string;
  messageCallbacks: Map<number, { resolve: (val: any) => void; reject: (err: any) => void }>;
  connectingPromise: Promise<WebSocket> | null;
  /** Tab the socket is attached to. */
  targetId?: string;
  /** Tab chosen with activateTarget: reconnects stay on it instead of taking the first page listed. */
  selectedTargetId?: string;
}

export class ChromeConnection {
  private static instance: ChromeConnection;
  // Keyed by port — each Chrome instance (visible chrome_cdp, headless
  // virtual_chrome, etc.) gets its own independent WebSocket, host, and
  // in-flight message table. Previously this was a single flat `this.ws`
  // shared across every port: calling send() for the headless port while
  // already connected to the visible one silently reused the wrong,
  // already-open socket instead of reconnecting, because the "already
  // connected?" check never compared against the requested port.
  private connections: Map<number, CdpPortState> = new Map();
  private eventListeners: Map<string, Array<(params: any) => void>> = new Map();
  private lastUsedPort: number;

  private constructor() {
    this.lastUsedPort = this.getDefaultPort();
  }

  public static getInstance(): ChromeConnection {
    if (!ChromeConnection.instance) {
      ChromeConnection.instance = new ChromeConnection();
    }
    return ChromeConnection.instance;
  }

  /**
   * The Hyperion agent profile the legacy tools (vision, overlay, click, ...)
   * act on when no port is passed. Set when a profile is opened, cleared when
   * it closes; omni_web still takes an explicit profile per call.
   */
  private activePort: number | null = null;

  public setActivePort(port: number | null): void {
    this.activePort = port;
    if (port) this.lastUsedPort = port;
  }

  public getActivePort(): number | null {
    return this.activePort;
  }

  private getDefaultPort(): number {
    return this.activePort ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary ?? 9905;
  }

  private resolvePort(portOverride?: number): number {
    return portOverride ?? this.getDefaultPort();
  }

  private getState(port: number): CdpPortState {
    let state = this.connections.get(port);
    if (!state) {
      state = { ws: null, host: 'localhost', messageCallbacks: new Map(), connectingPromise: null };
      this.connections.set(port, state);
    }
    return state;
  }

  public getCurrentPort(): number {
    return this.lastUsedPort;
  }

  /** Tab Hyperion is working on for a port (the one it is attached to, else the one last chosen). */
  public getCurrentTargetId(portOverride?: number): string | undefined {
    const state = this.getState(this.resolvePort(portOverride));
    return (state.ws ? state.targetId : undefined) ?? state.selectedTargetId;
  }

  public async listTargets(portOverride?: number): Promise<CdpTarget[]> {
    const port = this.resolvePort(portOverride);
    this.lastUsedPort = port;
    const state = this.getState(port);

    const hostsToTry = ['localhost', '127.0.0.1'];
    for (const h of hostsToTry) {
      try {
        const resp = await axios.get(`http://${h}:${port}/json/list`, { timeout: 1500 });
        if (Array.isArray(resp.data) && resp.data.length > 0) {
          state.host = h;
          return resp.data;
        }
      } catch {}
    }
    return [];
  }

  public async getActiveTarget(portOverride?: number): Promise<CdpTarget> {
    const port = this.resolvePort(portOverride);
    const targets = await this.listTargets(port);
    // Skip Chrome's own profile picker / extension pages: attaching to
    // chrome://profile-picker means no profile was ever selected.
    const isRealPage = (t: CdpTarget) =>
      t.type === 'page' && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('chrome://profile-picker');
    const selected = this.getState(port).selectedTargetId;
    const pageTarget =
      (selected && targets.find((t) => t.id === selected && t.type === 'page')) ||
      targets.find(isRealPage) ||
      targets.find((t) => t.type === 'page') ||
      targets[0];

    if (!pageTarget || !pageTarget.webSocketDebuggerUrl) {
      throw new Error(`No active CDP page target found on probed ports [${port}]`);
    }
    return pageTarget;
  }

  public async activateTarget(targetId: string, portOverride?: number): Promise<boolean> {
    const port = this.resolvePort(portOverride);
    const state = this.getState(port);
    try {
      await axios.get(`http://${state.host}:${port}/json/activate/${encodeURIComponent(targetId)}`, { timeout: 2000 });
      state.selectedTargetId = targetId;
      // Reset this port's ws so its next command binds to the newly focused target.
      if (state.ws) {
        try { state.ws.close(); } catch {}
        state.ws = null;
      }
      return true;
    } catch (err: any) {
      logger.warn('CDP', `Failed to activate tab ${targetId} on port ${port}: ${err.message}`);
      return false;
    }
  }

  public async getOrConnectWs(portOverride?: number): Promise<WebSocket> {
    const port = this.resolvePort(portOverride);
    const state = this.getState(port);
    this.lastUsedPort = port;

    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      return state.ws;
    }

    // Coalesce concurrent connect attempts to the same port into one socket.
    if (state.connectingPromise) {
      return state.connectingPromise;
    }

    const target = await this.getActiveTarget(port);

    state.connectingPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      const timeout = setTimeout(() => {
        try { ws.close(); } catch {}
        state.connectingPromise = null;
        reject(new Error(`WebSocket connection timeout to ${target.webSocketDebuggerUrl}`));
      }, 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        state.ws = ws;
        state.targetId = target.id;
        state.connectingPromise = null;
        logger.info('CDP', `Connected to Chrome target: "${target.title}" on port ${port}`);
        resolve(ws);
      });

      ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.id !== undefined && state.messageCallbacks.has(msg.id)) {
            const cb = state.messageCallbacks.get(msg.id)!;
            state.messageCallbacks.delete(msg.id);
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
        logger.warn('CDP', `WebSocket error on port ${port}: ${err.message}`);
      });

      ws.on('close', () => {
        state.ws = null;
        logger.info('CDP', `WebSocket connection closed (port ${port})`);
      });
    });

    return state.connectingPromise;
  }

  /**
   * @param sessionId a flattened child session (Target.attachToTarget with flatten:true), e.g. a
   *        cross-site iframe running in its own process.
   */
  public async send(method: string, params: any = {}, portOverride?: number, timeoutMs = 15000, sessionId?: string): Promise<any> {
    const port = this.resolvePort(portOverride);
    const ws = await this.getOrConnectWs(port);
    const state = this.getState(port);
    const id = Math.floor(Math.random() * 1000000);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        state.messageCallbacks.delete(id);
        reject(new Error(`CDP command ${method} timed out (${Math.round(timeoutMs / 1000)}s)`));
      }, timeoutMs);

      state.messageCallbacks.set(id, {
        resolve: (res) => {
          clearTimeout(timer);
          resolve(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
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

  /**
   * With no port given, checks the default chrome_cdp (primary/visible) port
   * specifically — never whichever port some unrelated caller last touched.
   */
  public isSocketConnected(portOverride?: number): boolean {
    const port = this.resolvePort(portOverride);
    const state = this.connections.get(port);
    return !!state && state.ws !== null && state.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Re-attaches to whatever tab is frontmost right now, if it changed since the last attach.
   * Chrome's own /json/list puts the most recently activated tab first (verified empirically: calling
   * /json/activate/<id> reorders it to the front) — that is true whether Hyperion switched tabs
   * itself (activateTarget) or the user clicked a different tab by hand in the real window. Without
   * this, a long-lived socket stayed glued to whatever tab it first connected to, so the dashboard
   * viewport never reflected a tab change the user made themselves.
   */
  public async syncToFrontTab(portOverride?: number): Promise<void> {
    const port = this.resolvePort(portOverride);
    const state = this.connections.get(port);
    if (!state?.ws || state.ws.readyState !== WebSocket.OPEN) return; // no live attach to drift from yet
    try {
      const targets = await this.listTargets(port);
      const front = targets.find((t) => t.type === 'page' && !t.url.startsWith('chrome-extension://') && !t.url.startsWith('chrome://'));
      if (front && front.id !== state.targetId && front.webSocketDebuggerUrl) {
        try { state.ws.close(); } catch {}
        state.ws = null;
        state.selectedTargetId = front.id;
      }
    } catch {
      // best effort: a failed check just keeps the current attach for this cycle
    }
  }
}

export const chromeConnection = ChromeConnection.getInstance();
