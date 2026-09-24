import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { profileCloner } from './ProfileCloner.js';
import { chromeProfileManager } from './ChromeProfileManager.js';
import { realChromeManager } from './RealChromeManager.js';
import type { BrowserId } from './BrowserCatalog.js';

export interface LaunchOptions {
  port?: number;
  userDataDir?: string;
  headless?: boolean;
  urls?: string[];
  timeoutMs?: number;
  /** Chrome profile folder inside userDataDir (e.g. "Default", "Profile 1"). Auto-resolved when omitted. */
  profileDirectory?: string;
}

export class ChromeLauncher {
  /**
   * Chrome shows the "Who's using Chrome?" picker (and a blank/failed first
   * navigation) when launched against a multi-profile user-data-dir without an
   * explicit --profile-directory. Hyperion must always pick one itself:
   * explicit option > HYPERION_CHROME_PROFILE env > the profile Chrome last
   * used in this user-data-dir (Local State) > first existing profile folder > "Default".
   */
  public resolveProfileDirectory(userDataDir: string, requested?: string): string {
    if (requested) return requested;
    // Chosen in the dashboard / bat menu [P] / omni_chrome_profile (only when it is a Chrome profile).
    const sel = chromeProfileManager.getSelected();
    if (sel && sel.browser === 'chrome') return sel.folder;
    try {
      const state = JSON.parse(fs.readFileSync(path.join(userDataDir, 'Local State'), 'utf8'));
      const lastUsed: string | undefined = state?.profile?.last_used;
      if (lastUsed && fs.existsSync(path.join(userDataDir, lastUsed))) return lastUsed;
    } catch {}
    try {
      const dirs = fs.readdirSync(userDataDir, { withFileTypes: true }).filter((d) => d.isDirectory());
      if (dirs.some((d) => d.name === 'Default')) return 'Default';
      const other = dirs.find((d) => /^Profile \d+$/.test(d.name));
      if (other) return other.name;
    } catch {}
    return 'Default';
  }

  private static instance: ChromeLauncher;
  private inFlightLaunches: Map<number, Promise<{ port: number; profileDir: string; pid?: number }>> = new Map();

  public static getInstance(): ChromeLauncher {
    if (!ChromeLauncher.instance) {
      ChromeLauncher.instance = new ChromeLauncher();
    }
    return ChromeLauncher.instance;
  }

  public findChromeBinary(): string | null {
    if (process.platform === 'win32') {
      const candidates = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || 'C:\\Users\\Default\\AppData\\Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      ];

      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    } else if (process.platform === 'darwin') {
      const macPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
      if (fs.existsSync(macPath)) return macPath;
    } else {
      const linuxCandidates = ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
      for (const candidate of linuxCandidates) {
        if (fs.existsSync(candidate)) return candidate;
      }
    }
    return null;
  }

  public async isCdpReady(port: number, timeoutMs = 1000): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(
        {
          host: '127.0.0.1',
          port,
          path: '/json/version',
          timeout: timeoutMs,
        },
        (res) => {
          if (res.statusCode === 200) {
            resolve(true);
          } else {
            resolve(false);
          }
          res.resume();
        }
      );

      req.on('error', () => {
        resolve(false);
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  /**
   * Guards against concurrent launches of the same port: if a caller (e.g. a
   * periodic health-check poll) invokes this again while a previous launch
   * for that port is still starting up, it reuses the in-flight promise
   * instead of spawning a second Chrome process.
   */
  public async launchIsolated(options?: LaunchOptions): Promise<{ port: number; profileDir: string; pid?: number }> {
    const port = options?.port || dynamicPortManager.getAllocatedPort('chrome_cdp') || config.ports.chrome_cdp_primary || 9905;
    const existing = this.inFlightLaunches.get(port);
    if (existing) {
      return existing;
    }

    const launchPromise = this.doLaunchIsolated(port, options).finally(() => {
      this.inFlightLaunches.delete(port);
    });
    this.inFlightLaunches.set(port, launchPromise);
    return launchPromise;
  }

  private async doLaunchIsolated(port: number, options?: LaunchOptions): Promise<{ port: number; profileDir: string; pid?: number }> {
    const timeoutMs = options?.timeoutMs || 8000;

    // 1. Check if Chrome CDP is already listening on this port
    const alreadyReady = await this.isCdpReady(port, 800);
    if (alreadyReady) {
      logger.info('CHROME_LAUNCHER', `Chrome CDP is already active and listening on port ${port}. Zero-Taskkill honored.`);
      return { port, profileDir: profileCloner.getTargetProfilePath(port) };
    }

    // 2. Locate chrome.exe
    const chromePath = this.findChromeBinary();
    if (!chromePath) {
      throw new Error('Google Chrome executable not found on host machine. Please verify Chrome installation.');
    }

    // 3. Seed isolated profile
    const sourceUserDataDir = profileCloner.getDefaultChromeUserDataDir();
    const selectedProfile = this.resolveProfileDirectory(sourceUserDataDir, options?.profileDirectory);
    const profileDir = options?.userDataDir || profileCloner.seedProfileIfNew(port, { profileName: selectedProfile });

    // 4. Construct isolated arguments
    const profileDirectory = selectedProfile;
    logger.info('CHROME_LAUNCHER', `Using Chrome profile "${profileDirectory}" in ${profileDir}`);

    const args = [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      `--profile-directory=${profileDirectory}`,
      '--remote-allow-origins=*',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-search-engine-choice-screen',
      '--disable-features=Translate',
      '--disable-popup-blocking',
    ];

    if (options?.headless) {
      args.push('--headless=new');
    }

    if (options?.urls && options.urls.length > 0) {
      args.push(...options.urls);
    }

    logger.info('CHROME_LAUNCHER', `Spawning isolated Chrome on port ${port} from ${chromePath}...`);

    const proc = spawn(chromePath, args, {
      detached: true,
      stdio: 'ignore',
    });

    proc.unref();

    // 5. Poll until CDP /json/version responds
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const ready = await this.isCdpReady(port, 500);
      if (ready) {
        logger.info('CHROME_LAUNCHER', `Chrome CDP successfully established and listening on port ${port} in ${Date.now() - startTime}ms`);
        return { port, profileDir, pid: proc.pid };
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    throw new Error(`Timed out waiting for Chrome CDP on port ${port} after ${timeoutMs}ms`);
  }

  /**
   * Saves the chosen browser+profile and takes CDP control of that REAL
   * browser with it (same profile, same window as a normal launch — no
   * clone). See RealChromeManager for how a running browser is handled.
   */
  public async switchProfile(browser: BrowserId, folder: string, confirm = false, port?: number) {
    const info = chromeProfileManager.setSelected(browser, folder);
    const cdpPort = port || dynamicPortManager.getAllocatedPort('chrome_cdp') || config.ports.chrome_cdp_primary || 9905;
    return realChromeManager.takeControl(browser, info.folder, cdpPort, confirm);
  }
}

export const chromeLauncher = ChromeLauncher.getInstance();
