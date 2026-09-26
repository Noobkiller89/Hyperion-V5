import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../core/StatePaths.js';
import http from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import WebSocket from 'ws';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { findExe, getBrowser, type BrowserId } from './BrowserCatalog.js';
import { chromeConnection } from './ChromeConnection.js';

/** What can be copied from an existing browser profile (read-only on the source). */
const execFileAsync = promisify(execFile);

export const COPYABLE_ITEMS: Record<string, string[]> = {
  passwords: ['Login Data', 'Login Data For Account'],
  cookies: ['Network', 'Cookies'],
  bookmarks: ['Bookmarks'],
  history: ['History', 'Favicons'],
  autofill: ['Web Data'],
  preferences: ['Preferences', 'Secure Preferences'],
  extensions: ['Extensions', 'Extension Settings', 'Local Extension Settings'],
  sitedata: ['Local Storage', 'IndexedDB', 'Session Storage'],
};

export interface CopyFrom {
  browser: BrowserId;
  /** Source profile folder, e.g. "Profile 2". */
  folder: string;
  /** Keys of COPYABLE_ITEMS. */
  items: string[];
}

export interface CopyReport {
  copied: string[];
  failed: { item: string; reason: string }[];
}

export interface ProfileSettings {
  /** Pages opened every time the profile is opened. */
  startUrls?: string[];
  headless?: boolean;
  /** Extra Chromium flags (--proxy-server=..., --lang=...). Never --user-data-dir or --remote-debugging-*. */
  extraArgs?: string[];
  windowSize?: { width: number; height: number };
}

export interface AgentProfile {
  id: string;
  name: string;
  browser: BrowserId;
  purpose: string;
  createdAt: string;
  settings: ProfileSettings;
  copyReport?: CopyReport;
  /** CDP port while the window is open, otherwise null. */
  port: number | null;
  dataDir: string;
}

interface Registry {
  profiles: Record<string, Omit<AgentProfile, 'port' | 'dataDir'>>;
}

/**
 * Persistent, dedicated browser profiles for AI agents ("Hyperion Work Agent",
 * "Hyperion Social", ...). Each one is its own user-data-dir under
 * .hyperion/agent_profiles/<id>, so CDP works on any Chromium (a non-default
 * dir) without ever touching, copying or cloning the user's real profile.
 * The user signs in once inside the window; the session persists. Windows are
 * closed only gracefully (Browser.close) — never killed.
 */
export class AgentProfileManager {
  private static instance: AgentProfileManager;
  private open = new Map<string, number>();

  public static getInstance(): AgentProfileManager {
    if (!AgentProfileManager.instance) AgentProfileManager.instance = new AgentProfileManager();
    return AgentProfileManager.instance;
  }

  private get root(): string {
    return statePath('agent_profiles');
  }
  private get registryFile(): string {
    return path.join(this.root, 'registry.json');
  }

  private readRegistry(): Registry {
    try {
      return JSON.parse(fs.readFileSync(this.registryFile, 'utf8'));
    } catch {
      return { profiles: {} };
    }
  }
  private writeRegistry(reg: Registry): void {
    fs.mkdirSync(this.root, { recursive: true });
    fs.writeFileSync(this.registryFile, JSON.stringify(reg, null, 2), 'utf8');
  }

  public static slug(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
  }

  private view(id: string, p: Registry['profiles'][string]): AgentProfile {
    return { ...p, port: this.open.get(id) ?? null, dataDir: path.join(this.root, id) };
  }

  public list(): AgentProfile[] {
    const reg = this.readRegistry();
    return Object.entries(reg.profiles).map(([id, p]) => this.view(id, p));
  }

  public get(idOrName: string): AgentProfile | null {
    const reg = this.readRegistry();
    const id = reg.profiles[idOrName] ? idOrName : AgentProfileManager.slug(idOrName);
    const p = reg.profiles[id];
    return p ? this.view(id, p) : null;
  }

  private static cleanSettings(settings: ProfileSettings = {}): ProfileSettings {
    const extraArgs = (settings.extraArgs || []).filter((a) => /^--[\w-]+(=.*)?$/.test(a) && !/^--(user-data-dir|remote-debugging|profile-directory)/.test(a));
    const startUrls = (settings.startUrls || []).filter((u) => /^(https?:|chrome:|about:)/i.test(u));
    const flat = settings as ProfileSettings & { windowWidth?: number; windowHeight?: number };
    const w = settings.windowSize || (flat.windowWidth && flat.windowHeight ? { width: flat.windowWidth, height: flat.windowHeight } : undefined);
    return {
      startUrls,
      headless: settings.headless === true,
      extraArgs,
      ...(w && w.width > 200 && w.height > 200 ? { windowSize: { width: Math.round(w.width), height: Math.round(w.height) } } : {}),
    };
  }

  /**
   * Copies chosen data from an existing profile into this agent profile. The
   * source is only read. Local State is copied too because it holds the key
   * that decrypts passwords and cookies. Locked files are reported, not faked.
   */
  private copyData(dataDir: string, from: CopyFrom): CopyReport {
    const srcRoot = getBrowser(from.browser).userDataDir;
    const srcProfile = path.join(srcRoot, from.folder);
    const report: CopyReport = { copied: [], failed: [] };
    if (!fs.existsSync(srcProfile)) {
      report.failed.push({ item: from.folder, reason: 'Source profile folder does not exist.' });
      return report;
    }
    const dstProfile = path.join(dataDir, 'Default');
    fs.mkdirSync(dstProfile, { recursive: true });
    try {
      fs.copyFileSync(path.join(srcRoot, 'Local State'), path.join(dataDir, 'Local State'));
    } catch (e: any) {
      report.failed.push({ item: 'Local State', reason: e.message });
    }
    for (const key of from.items) {
      const files = COPYABLE_ITEMS[key];
      if (!files) {
        report.failed.push({ item: key, reason: 'Unknown item.' });
        continue;
      }
      let any = false;
      for (const f of files) {
        const src = path.join(srcProfile, f);
        if (!fs.existsSync(src)) continue;
        try {
          fs.cpSync(src, path.join(dstProfile, f), { recursive: true, force: true });
          any = true;
        } catch (e: any) {
          report.failed.push({ item: `${key}/${f}`, reason: `${e.code || 'error'}: ${e.message} (close the source browser and retry)` });
        }
      }
      if (any) report.copied.push(key);
    }
    return report;
  }

  public create(name: string, browser: BrowserId = 'chrome', purpose = '', options: { settings?: ProfileSettings; copyFrom?: CopyFrom } = {}): AgentProfile {
    const id = AgentProfileManager.slug(name);
    if (!id) throw new Error('Profile name must contain letters or digits.');
    const reg = this.readRegistry();
    if (reg.profiles[id]) throw new Error(`Agent profile "${id}" already exists.`);
    getBrowser(browser);
    fs.mkdirSync(path.join(this.root, id), { recursive: true });
    const dataDir = path.join(this.root, id);
    const copyReport = options.copyFrom ? this.copyData(dataDir, options.copyFrom) : undefined;
    reg.profiles[id] = {
      id,
      name,
      browser,
      purpose,
      createdAt: new Date().toISOString(),
      settings: AgentProfileManager.cleanSettings(options.settings),
      ...(copyReport ? { copyReport } : {}),
    };
    this.writeRegistry(reg);
    return this.view(id, reg.profiles[id]);
  }

  /**
   * Changes the settings of an existing profile (start pages, headless, flags, window size) without
   * touching its data dir, so cookies and logins stay. Takes effect the next time it is opened.
   */
  public updateSettings(idOrName: string, settings: ProfileSettings): AgentProfile {
    const prof = this.get(idOrName);
    if (!prof) throw new Error(`Agent profile "${idOrName}" does not exist.`);
    const reg = this.readRegistry();
    reg.profiles[prof.id].settings = AgentProfileManager.cleanSettings({ ...reg.profiles[prof.id].settings, ...settings });
    this.writeRegistry(reg);
    return this.view(prof.id, reg.profiles[prof.id]);
  }

  /** Copies data from an existing profile into an already-created agent profile. Must be closed. */
  public copyInto(idOrName: string, from: CopyFrom): CopyReport {
    const prof = this.get(idOrName);
    if (!prof) throw new Error(`Agent profile "${idOrName}" does not exist.`);
    if (this.open.has(prof.id)) throw new Error('Close the profile before copying into it.');
    const report = this.copyData(prof.dataDir, from);
    const reg = this.readRegistry();
    reg.profiles[prof.id].copyReport = report;
    this.writeRegistry(reg);
    return report;
  }

  /** CDP port of the browser process started with this exact user-data-dir (read from its command line). */
  private async portFromProcess(dataDir: string): Promise<number | null> {
    try {
      const needle = dataDir.replace(/'/g, "''");
      const ps = "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--user-data-dir=*" + needle + "*' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { $_.CommandLine }";
      const { stdout: out } = await execFileAsync('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true, timeout: 15000 });
      const m = /--remote-debugging-port=(\d+)/.exec(String(out));
      return m ? parseInt(m[1], 10) : null;
    } catch {
      return null;
    }
  }

  /**
   * Port of the profile's live window, discovered from its own process command
   * line. Works across processes (MCP server, UI server, scripts) and after
   * restarts — no in-memory state needed.
   */
  public async livePort(idOrName: string): Promise<number | null> {
    const prof = this.get(idOrName);
    if (!prof) return null;
    const cached = this.open.get(prof.id);
    if (cached && (await this.cdpUp(cached))) return cached;
    const port = await this.portFromProcess(prof.dataDir);
    if (port && (await this.cdpUp(port))) {
      this.open.set(prof.id, port);
      return port;
    }
    this.open.delete(prof.id);
    return null;
  }

  /**
   * Which browser a tool call acts on. Explicit `profile` wins (auto-opened if
   * needed). Without it: the only open profile; never a guess between several.
   */
  public async resolveTarget(profile?: string): Promise<{ profile: string; port: number }> {
    if (profile) {
      const p = this.get(profile);
      if (!p) throw new Error(`Unknown Hyperion profile "${profile}". Existing: ${this.list().map((x) => x.id).join(', ') || '(none)'}`);
      const opened = await this.openProfile(p.id);
      return { profile: p.id, port: opened.port as number };
    }
    const live: { profile: string; port: number }[] = [];
    for (const p of this.list()) {
      const port = await this.livePort(p.id);
      if (port) live.push({ profile: p.id, port });
    }
    if (live.length === 1) return live[0];
    if (live.length === 0) throw new Error('No Hyperion profile is open. Pass profile:"<name>" (it will be opened) or create one with omni_agent_profile.');
    throw new Error(`Several profiles are open (${live.map((l) => l.profile).join(', ')}). Pass profile:"<name>" to say which one.`);
  }

  private async cdpUp(port: number, timeoutMs = 800): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/json/version', timeout: timeoutMs }, (res) => {
        resolve(res.statusCode === 200);
        res.resume();
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  /** A freshly launched Chrome answers /json/version before its first page target exists. */
  private async waitForPageTarget(port: number, timeoutMs = 15000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await new Promise<boolean>((resolve) => {
        http
          .get({ host: '127.0.0.1', port, path: '/json/list', timeout: 1000 }, (res) => {
            let body = '';
            res.on('data', (c) => (body += c));
            res.on('end', () => {
              try {
                resolve(JSON.parse(body).some((t: any) => t.type === 'page'));
              } catch {
                resolve(false);
              }
            });
          })
          .on('error', () => resolve(false));
      });
      if (ok) return;
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  private async nextFreePort(): Promise<number> {
    const base = dynamicPortManager.getAllocatedPort('chrome_cdp') + 20;
    const used = new Set<number>([...this.open.values(), ...Object.values(dynamicPortManager.getAllAllocations())]);
    for (let p = base; p < base + 60; p++) {
      if (!used.has(p) && (await dynamicPortManager.isPortAvailable(p))) return p;
    }
    throw new Error('No free CDP port found for an agent profile.');
  }

  /** Opens the profile's window with CDP (or returns the port if it is already open). */
  public async openProfile(idOrName: string, urls: string[] = []): Promise<AgentProfile & { relaunched: boolean }> {
    const prof = this.get(idOrName);
    if (!prof) throw new Error(`Agent profile "${idOrName}" does not exist. Create it first.`);
    const known = await this.livePort(prof.id);
    if (known) {
      chromeConnection.setActivePort(known);
      return { ...prof, port: known, relaunched: false };
    }

    const def = getBrowser(prof.browser);
    const exe = findExe(def);
    if (!exe) throw new Error(`${def.name} is not installed.`);
    const port = await this.nextFreePort();
    for (const lock of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
      try {
        fs.unlinkSync(path.join(prof.dataDir, lock));
      } catch {}
    }
    const args = [
      `--remote-debugging-port=${port}`,
      '--remote-allow-origins=*',
      `--user-data-dir=${prof.dataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-search-engine-choice-screen',
      // An agent's window is often behind others; without these Chrome throttles it and every CDP action waits seconds.
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      ...(prof.settings.headless ? ['--headless=new'] : []),
      ...(prof.settings.windowSize ? [`--window-size=${prof.settings.windowSize.width},${prof.settings.windowSize.height}`] : []),
      ...(prof.settings.extraArgs || []),
      ...(urls.length ? urls : prof.settings.startUrls || []),
    ];
    logger.info('AGENT_PROFILE', `Opening "${prof.name}" (${def.name}) with CDP :${port}`);
    spawn(exe, args, { detached: true, stdio: 'ignore' }).unref();
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (await this.cdpUp(port, 500)) {
        await this.waitForPageTarget(port);
        // Warm the network stack once, here, so the agent's first real page load is not the slow one.
        if (!(prof.settings.startUrls || []).length && !urls.length) {
          try {
            await chromeConnection.send('Page.navigate', { url: `http://127.0.0.1:${port}/json/version` }, port, 60000);
            await chromeConnection.send('Page.navigate', { url: 'about:blank' }, port, 15000);
          } catch {
            // best effort: never fail an open because of the warm-up
          }
        }
        this.open.set(prof.id, port);
        chromeConnection.setActivePort(port);
        return { ...prof, port, relaunched: true };
      }
    }
    throw new Error(`${def.name} opened but CDP did not answer on :${port}.`);
  }

  /** Graceful close through CDP. Never terminates the process. */
  public async closeProfile(idOrName: string): Promise<{ closed: boolean; note: string }> {
    const prof = this.get(idOrName);
    if (!prof) throw new Error(`Agent profile "${idOrName}" does not exist.`);
    const port = await this.livePort(prof.id);
    if (!port) return { closed: false, note: 'It is not open.' };
    const version: any = await new Promise((resolve) => {
      http
        .get({ host: '127.0.0.1', port, path: '/json/version', timeout: 1500 }, (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => {
            try {
              resolve(JSON.parse(body));
            } catch {
              resolve(null);
            }
          });
        })
        .on('error', () => resolve(null));
    });
    if (version?.webSocketDebuggerUrl) {
      await new Promise<void>((resolve) => {
        const ws = new WebSocket(version.webSocketDebuggerUrl);
        const done = () => {
          try {
            ws.close();
          } catch {}
          resolve();
        };
        ws.on('open', () => {
          ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
          setTimeout(done, 500);
        });
        ws.on('error', done);
        ws.on('close', () => resolve());
      });
    }
    for (let i = 0; i < 20; i++) {
      if (!(await this.cdpUp(port, 400))) {
        this.open.delete(prof.id);
        if (chromeConnection.getActivePort() === port) chromeConnection.setActivePort(null);
        return { closed: true, note: 'Closed gracefully.' };
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    return { closed: false, note: 'The window did not close (maybe a dialog is open). It was not forced.' };
  }

  /** Removes the profile from the registry and deletes its own data dir (never anything outside .hyperion/agent_profiles). */
  public async deleteProfile(idOrName: string): Promise<void> {
    const prof = this.get(idOrName);
    if (!prof) throw new Error(`Agent profile "${idOrName}" does not exist.`);
    if (await this.livePort(prof.id)) throw new Error('Close the profile before deleting it (omni_agent_profile close).');
    const dir = path.resolve(prof.dataDir);
    if (path.dirname(dir) !== this.root) throw new Error('Refusing to delete a directory outside the agent profiles folder.');
    let lastErr: any = null;
    for (let i = 0; i < 12; i++) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
        lastErr = null;
        break;
      } catch (e: any) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    if (lastErr) throw new Error(`Could not delete the profile folder (the browser is still releasing its files): ${lastErr.message}`);
    const reg = this.readRegistry();
    delete reg.profiles[prof.id];
    this.writeRegistry(reg);
  }
}

export const agentProfileManager = AgentProfileManager.getInstance();
