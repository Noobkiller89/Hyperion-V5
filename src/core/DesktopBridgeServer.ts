/**
 * 🖥️ DesktopBridgeServer.ts
 * ============================================================================
 * Spawns the real, persistent Win32 Desktop Bridge HTTP server
 * (src/desktop/py_bridge/desktop_bridge_server.py) as a detached background
 * process — the piece that was designed (Antigravity brain history,
 * implementation_plan.md Sec. 7) but never actually built. Once this is
 * running, DesktopBridgeClient.ts / Win32Superpowers.ts stop silently
 * falling back to empty results and get real answers instead.
 * ============================================================================
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import axios from 'axios';
import { logger } from './Logger.js';
import { dynamicPortManager } from './DynamicPortManager.js';

interface LaunchState {
  inFlight: Promise<boolean> | null;
  lastAttemptAt: number;
}

export class DesktopBridgeServer {
  private static instance: DesktopBridgeServer;
  // Keyed by port — the real desktop_bridge instance and the
  // desktop_bridge_virtual instance run as two separate processes and must
  // not share a single in-flight/cooldown guard, or launching one would
  // block launching the other.
  private launches: Map<number, LaunchState> = new Map();
  private readonly RETRY_COOLDOWN_MS = 20000; // avoid piling up orphaned processes if a cold start is slow

  public static getInstance(): DesktopBridgeServer {
    if (!DesktopBridgeServer.instance) {
      DesktopBridgeServer.instance = new DesktopBridgeServer();
    }
    return DesktopBridgeServer.instance;
  }

  private getLaunchState(port: number): LaunchState {
    let state = this.launches.get(port);
    if (!state) {
      state = { inFlight: null, lastAttemptAt: 0 };
      this.launches.set(port, state);
    }
    return state;
  }

  private async isAlive(port: number): Promise<boolean> {
    try {
      await axios.get(`http://127.0.0.1:${port}/status`, { timeout: 800 });
      return true;
    } catch {
      return false;
    }
  }

  private resolvePythonExecutable(): string | null {
    const venvPython = path.resolve(process.cwd(), '.venv', 'Scripts', 'python.exe');
    if (fs.existsSync(venvPython)) return venvPython;
    return null; // caller falls back to PreflightToolchainInstaller's system search
  }

  /**
   * Ensures the real (primary/visible-desktop) bridge is up, spawning it if
   * needed. Guards against concurrent launches the same way ChromeLauncher does.
   */
  public async ensureRunning(portOverride?: number): Promise<boolean> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('desktop_bridge');
    return this.ensureRunningOn(port);
  }

  /**
   * Ensures the AI-dedicated virtual-desktop bridge instance is up — same
   * server, spawned as a second independent process bound to
   * desktop_bridge_virtual's own port, with targetDesktop wired so every
   * write action on that instance operates on the secondary Windows virtual
   * desktop instead of whatever the real desktop_bridge instance is doing.
   */
  public async ensureVirtualRunning(portOverride?: number, targetDesktop = 2): Promise<boolean> {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('desktop_bridge_virtual');
    return this.ensureRunningOn(port, targetDesktop);
  }

  private async ensureRunningOn(port: number, targetDesktop?: number): Promise<boolean> {
    if (await this.isAlive(port)) {
      return true;
    }

    const state = this.getLaunchState(port);

    if (state.inFlight) {
      return state.inFlight;
    }

    if (Date.now() - state.lastAttemptAt < this.RETRY_COOLDOWN_MS) {
      return false; // still cooling down from a recent attempt — don't spawn another process yet
    }
    state.lastAttemptAt = Date.now();

    state.inFlight = this.doLaunch(port, targetDesktop).finally(() => {
      state.inFlight = null;
    });
    return state.inFlight;
  }

  private spawnedPids = new Set<number>();
  private exitHookInstalled = false;

  /**
   * The bridge is spawned detached, so when this server exits it would live on forever and every
   * run would add another one on a new port (dozens of orphan python.exe). Remember the ones this
   * process started and stop exactly those (by PID, with their children) when it exits.
   */
  private trackChild(pid: number | undefined): void {
    if (!pid) return;
    this.spawnedPids.add(pid);
    if (this.exitHookInstalled) return;
    this.exitHookInstalled = true;
    const stopAll = () => this.stopSpawned();
    process.on('exit', stopAll);
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.on(sig, () => {
        stopAll();
        process.exit(0);
      });
    }
  }

  public stopSpawned(): void {
    for (const pid of this.spawnedPids) {
      try {
        if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
        else process.kill(pid);
      } catch {
        // already gone
      }
    }
    this.spawnedPids.clear();
  }

  private async doLaunch(port: number, targetDesktop?: number): Promise<boolean> {
    let pythonPath = this.resolvePythonExecutable();
    if (!pythonPath) {
      const { preflightToolchainInstaller } = await import('./PreflightToolchainInstaller.js');
      const found = await preflightToolchainInstaller.findPythonExecutable();
      pythonPath = found?.path ?? null;
    }
    if (!pythonPath) {
      logger.warn('DESKTOP_BRIDGE_SRV', 'No Python executable found — cannot start the real Desktop Bridge server (falling back to empty responses).');
      return false;
    }

    const scriptPath = path.resolve(process.cwd(), 'src', 'desktop', 'py_bridge', 'desktop_bridge_server.py');
    if (!fs.existsSync(scriptPath)) {
      logger.warn('DESKTOP_BRIDGE_SRV', `Script not found at ${scriptPath}`);
      return false;
    }

    const scriptArgs = [scriptPath, String(port)];
    if (targetDesktop) scriptArgs.push(String(targetDesktop));

    logger.info('DESKTOP_BRIDGE_SRV', `Spawning Desktop Bridge Server on port ${port}${targetDesktop ? ` (virtual desktop ${targetDesktop})` : ''} via ${pythonPath}...`);
    const child = spawn(pythonPath, scriptArgs, {
      detached: true,
      stdio: 'ignore',
      cwd: process.cwd(),
      windowsHide: true, // python.exe is a console-subsystem binary — without this, Windows pops a visible terminal per spawn attempt
    });
    child.unref();
    this.trackChild(child.pid);

    const startTime = Date.now();
    while (Date.now() - startTime < 8000) {
      if (await this.isAlive(port)) {
        logger.info('DESKTOP_BRIDGE_SRV', `Desktop Bridge Server online on port ${port} in ${Date.now() - startTime}ms`);
        return true;
      }
      await new Promise((r) => setTimeout(r, 300));
    }

    logger.warn('DESKTOP_BRIDGE_SRV', `Timed out waiting for Desktop Bridge Server on port ${port}`);
    return false;
  }
}

export const desktopBridgeServer = DesktopBridgeServer.getInstance();
