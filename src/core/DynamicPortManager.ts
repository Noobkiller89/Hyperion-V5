import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { logger } from './Logger.js';
import { config } from './Config.js';
import { environmentPresetManager } from './EnvironmentPresetManager.js';

export type PortSurface =
  | 'mission_control'
  | 'backend_core'
  | 'master_orchestrator'
  | 'desktop_bridge'
  | 'desktop_bridge_virtual'
  | 'chrome_cdp'
  | 'virtual_chrome'
  | 'terminal_admin'
  | 'cli_bridge'
  | 'android_adb'
  | 'android_adb_daemon'
  | 'sse';

export type PortMode = 'cascade' | 'manual';

export interface PortAllocationState {
  surface: PortSurface;
  port: number;
  available: boolean;
  offset?: number;
}

export class DynamicPortManager extends EventEmitter {
  private static instance: DynamicPortManager;
  private mode: PortMode = 'cascade';
  private cascadeBasePort = 9900;
  private activeAllocations: Map<PortSurface, number> = new Map();
  private manualOverrides: Map<PortSurface, number> = new Map();

  // Strict contiguous sequence order (Offsets 0 to 10). Base moved off the
  // 9000..9008 block: it's chronically squatted by other local tools
  // (Antigravity's own bridge, chrome-devtools-mcp, etc.) on this host.
  // Order and grouping decided explicitly by the user: frontend, backend,
  // orchestrator, then the two desktop surfaces (real desktop next to the
  // AI's own virtual desktop so they're never confused for one another),
  // then the two Chrome surfaces (visible next to headless, same reasoning),
  // then terminal admin and the CLI bridge, then ADB and the event stream.
  public static readonly SURFACE_ORDER: PortSurface[] = [
    'mission_control',        // +0  (e.g. 9900) — frontend / Mission Control UI
    'backend_core',           // +1  (e.g. 9901) — backend
    'master_orchestrator',    // +2  (e.g. 9902) — swarm/orchestrator health
    'desktop_bridge',         // +3  (e.g. 9903) — real Win32 desktop (primary/visible virtual desktop)
    'desktop_bridge_virtual', // +4  (e.g. 9904) — same Win32 bridge, scoped to the AI's own secondary virtual desktop
    'chrome_cdp',             // +5  (e.g. 9905) — Chrome CDP, visible
    'virtual_chrome',         // +6  (e.g. 9906) — Chrome CDP, headless (AI's own)
    'terminal_admin',         // +7  (e.g. 9907) — elevated terminal
    'cli_bridge',             // +8  (e.g. 9908) — bin/hyperion.js's own network-reachable status/command server
    'android_adb',            // +9  (e.g. 9909) — Hyperion's own ADB status/proxy server
    'android_adb_daemon',     // +10 (e.g. 9910) — the REAL `adb.exe` server itself (ANDROID_ADB_SERVER_PORT); was hardcoded to the system default 5037, now cascades like everything else
    'sse',                    // +11 (e.g. 9911) — real-time agent event stream
  ];

  private constructor() {
    super();
    this.loadPersistedState();
  }

  public static getInstance(): DynamicPortManager {
    if (!DynamicPortManager.instance) {
      DynamicPortManager.instance = new DynamicPortManager();
    }
    return DynamicPortManager.instance;
  }

  /**
   * Under the test runner, never touch the real project config: the singleton
   * survives across test files, and setCascadeMode/setManualMode persist to
   * disk on every call, so tests would otherwise silently overwrite
   * configs/omni.config.json with whatever port mode the last test set.
   */
  private isTestEnv(): boolean {
    return !!process.env.VITEST || process.env.NODE_ENV === 'test';
  }

  private loadPersistedState(): void {
    // 1. Set default cascade allocations (base + 0..10)
    DynamicPortManager.SURFACE_ORDER.forEach((surface, index) => {
      this.activeAllocations.set(surface, this.cascadeBasePort + index);
    });

    if (this.isTestEnv()) {
      this.applyAllocations();
      return;
    }

    // 2. Read configs/omni.config.json if present
    try {
      const configPath = path.resolve(process.cwd(), 'configs', 'omni.config.json');
      if (fs.existsSync(configPath)) {
        const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (raw.port_mode === 'manual' || raw.port_mode === 'cascade') {
          this.mode = raw.port_mode;
        }
        if (typeof raw.cascade_base_port === 'number') {
          this.cascadeBasePort = raw.cascade_base_port;
        }
        if (raw.manual_ports && typeof raw.manual_ports === 'object') {
          for (const [key, val] of Object.entries(raw.manual_ports)) {
            if (typeof val === 'number') {
              this.manualOverrides.set(key as PortSurface, val);
            }
          }
        }
      }
    } catch (err: any) {
      logger.warn('PORT_MANAGER', `Failed to load omni.config.json: ${err.message}`);
    }

    this.applyAllocations();
  }

  private applyAllocations(): void {
    if (this.mode === 'cascade') {
      DynamicPortManager.SURFACE_ORDER.forEach((surface, index) => {
        this.activeAllocations.set(surface, this.cascadeBasePort + index);
      });
    } else {
      DynamicPortManager.SURFACE_ORDER.forEach((surface, index) => {
        const manualVal = this.manualOverrides.get(surface);
        this.activeAllocations.set(surface, manualVal ?? (this.cascadeBasePort + index));
      });
    }
  }

  public savePersistedState(): void {
    if (this.isTestEnv()) return;
    try {
      const configDir = path.resolve(process.cwd(), 'configs');
      if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });

      const stateDir = path.resolve(process.cwd(), '.hyperion');
      if (!fs.existsSync(stateDir)) fs.mkdirSync(stateDir, { recursive: true });

      const payload = {
        port_mode: this.mode,
        cascade_base_port: this.cascadeBasePort,
        manual_ports: Object.fromEntries(this.manualOverrides.entries()),
        active_allocations: Object.fromEntries(this.activeAllocations.entries()),
        updated_at: new Date().toISOString(),
      };

      fs.writeFileSync(path.join(configDir, 'omni.config.json'), JSON.stringify(payload, null, 2), 'utf8');
      fs.writeFileSync(path.join(stateDir, 'ports_state.json'), JSON.stringify(payload, null, 2), 'utf8');
    } catch (err: any) {
      logger.warn('PORT_MANAGER', `Failed to persist ports state: ${err.message}`);
    }
  }

  public getMode(): PortMode {
    return this.mode;
  }

  public getCascadeBasePort(): number {
    return this.cascadeBasePort;
  }

  public async isPortAvailable(port: number, host = '127.0.0.1'): Promise<boolean> {
    return new Promise((resolve) => {
      const server = net.createServer();

      server.once('error', () => {
        resolve(false);
      });

      server.once('listening', () => {
        server.close(() => {
          resolve(true);
        });
      });

      server.listen(port, host);
    });
  }

  /**
   * Adaptive Backoff Probing (Windows Latency Eliminator):
   * Probes port state with exponential backoff (50ms, 100ms, 250ms... up to maxTimeoutMs)
   * instead of fixed sleeps, eliminating false timeouts during Windows DLL loading.
   */
  public async waitForPortStatus(
    port: number,
    expectedListening: boolean,
    maxTimeoutMs = 10000,
    host = '127.0.0.1'
  ): Promise<boolean> {
    const startTime = Date.now();
    let delay = 50;

    while (Date.now() - startTime < maxTimeoutMs) {
      const isAvailable = await this.isPortAvailable(port, host);
      const isListening = !isAvailable;

      if (isListening === expectedListening) {
        return true;
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 1.5, 800);
    }

    return false;
  }

  /**
   * Find a contiguous block of 9 ports starting from candidate base.
   */
  public async scanContiguousCascadeBlock(startBase = 9900): Promise<number> {
    const blockSize = DynamicPortManager.SURFACE_ORDER.length;
    let candidate = startBase;

    for (let attempt = 0; attempt < 20; attempt++) {
      let isBlockFree = true;
      for (let i = 0; i < blockSize; i++) {
        const port = candidate + i;
        const available = await this.isPortAvailable(port);
        if (!available) {
          isBlockFree = false;
          break;
        }
      }

      if (isBlockFree) {
        return candidate;
      }

      // Jump to next block of 10
      candidate += 10;
    }

    return startBase;
  }

  /**
   * Switch to cascade mode with contiguous consecutive ports.
   */
  public async setCascadeMode(basePort = 9900, autoScan = false): Promise<number> {
    this.mode = 'cascade';
    if (autoScan) {
      this.cascadeBasePort = await this.scanContiguousCascadeBlock(basePort);
    } else {
      this.cascadeBasePort = basePort;
    }

    this.applyAllocations();
    this.savePersistedState();
    this.emit('ports_updated', { mode: 'cascade', allocations: this.getAllAllocations() });
    logger.info('PORT_MANAGER', `Switched to CASCADE mode on base port ${this.cascadeBasePort} (+0..+${DynamicPortManager.SURFACE_ORDER.length - 1})`);
    return this.cascadeBasePort;
  }

  /**
   * Switch to manual mode and optionally set specific port overrides.
   */
  public setManualMode(overrides?: Partial<Record<PortSurface, number>>): void {
    this.mode = 'manual';
    if (overrides) {
      for (const [key, val] of Object.entries(overrides)) {
        if (typeof val === 'number') {
          this.manualOverrides.set(key as PortSurface, val);
        }
      }
    }

    this.applyAllocations();
    this.savePersistedState();
    this.emit('ports_updated', { mode: 'manual', allocations: this.getAllAllocations() });
    logger.info('PORT_MANAGER', `Switched to MANUAL mode with custom port allocations.`);
  }

  /**
   * Set single manual port.
   */
  public setManualPort(surface: PortSurface, port: number): void {
    this.mode = 'manual';
    this.manualOverrides.set(surface, port);
    this.applyAllocations();
    this.savePersistedState();
    this.emit('ports_updated', { mode: 'manual', surface, port });
  }

  /**
   * Alias for backward compatibility with older tools and controllers.
   */
  public setCustomPort(surface: PortSurface, port: number): void {
    this.setManualPort(surface, port);
  }

  public getAllocatedPort(surface: PortSurface): number {
    return this.activeAllocations.get(surface) ?? (this.cascadeBasePort + DynamicPortManager.SURFACE_ORDER.indexOf(surface));
  }

  public getAllAllocations(): Record<PortSurface, number> {
    const result: Partial<Record<PortSurface, number>> = {};
    for (const surface of DynamicPortManager.SURFACE_ORDER) {
      result[surface] = this.getAllocatedPort(surface);
    }
    return result as Record<PortSurface, number>;
  }

  public getAllocatedPorts(): Record<PortSurface, number> {
    return this.getAllAllocations();
  }

  public getPowerGridOverview(): Record<string, { surface: PortSurface; port: number }> {
    const result: Record<string, { surface: PortSurface; port: number }> = {};
    for (const surface of DynamicPortManager.SURFACE_ORDER) {
      result[surface] = {
        surface,
        port: this.getAllocatedPort(surface),
      };
    }
    return result;
  }

  /**
   * Probe all 9 ports in real time to return availability status.
   */
  public async scanAllPortsStatus(): Promise<PortAllocationState[]> {
    const results: PortAllocationState[] = [];
    for (let i = 0; i < DynamicPortManager.SURFACE_ORDER.length; i++) {
      const surface = DynamicPortManager.SURFACE_ORDER[i];
      const port = this.getAllocatedPort(surface);
      const available = await this.isPortAvailable(port);
      results.push({
        surface,
        port,
        available,
        offset: i,
      });
    }
    return results;
  }

  public async findAvailablePort(preferredPort: number, range: [number, number]): Promise<number> {
    const isPreferredFree = await this.isPortAvailable(preferredPort);
    if (isPreferredFree) {
      return preferredPort;
    }

    const [start, end] = range;
    for (let p = start; p <= end; p++) {
      if (p === preferredPort) continue;
      const isFree = await this.isPortAvailable(p);
      if (isFree) {
        return p;
      }
    }

    return preferredPort;
  }

  public async resolvePort(surface: PortSurface, requestedPort?: number): Promise<number> {
    if (requestedPort !== undefined) {
      if (this.mode === 'manual') {
        this.setManualPort(surface, requestedPort);
      }
      return requestedPort;
    }
    return this.getAllocatedPort(surface);
  }

  public setAllocatedPort(surface: PortSurface, port: number): void {
    if (this.mode === 'manual') {
      this.setManualPort(surface, port);
    } else {
      this.activeAllocations.set(surface, port);
    }
  }
}

export const dynamicPortManager = DynamicPortManager.getInstance();
