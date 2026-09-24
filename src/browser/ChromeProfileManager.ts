import fs from 'node:fs';
import path from 'node:path';
import { BROWSERS, BrowserId, ProfileInfo, findExe, getBrowser, listProfilesOf, lastUsedProfile, countProcesses } from './BrowserCatalog.js';

export interface BrowserOverview {
  id: BrowserId;
  name: string;
  installed: boolean;
  running: boolean;
  profiles: ProfileInfo[];
}

export interface Selection {
  browser: BrowserId;
  folder: string;
}

/**
 * Which browser + profile Hyperion takes CDP control of. Covers every
 * Chromium-based browser on the PC (Chrome, Chromium, Brave, Edge) and every
 * profile in each; changeable any time. Persists as "browser|folder" in
 * .hyperion/chrome_profile.txt (a bare "folder" means Chrome, for old files).
 */
export class ChromeProfileManager {
  private static instance: ChromeProfileManager;

  public static getInstance(): ChromeProfileManager {
    if (!ChromeProfileManager.instance) ChromeProfileManager.instance = new ChromeProfileManager();
    return ChromeProfileManager.instance;
  }

  private get saveFile(): string {
    return path.resolve(process.cwd(), '.hyperion', 'chrome_profile.txt');
  }

  private parse(raw: string | undefined | null): Selection | null {
    const v = (raw || '').trim();
    if (!v) return null;
    const [a, b] = v.split('|');
    if (b !== undefined) {
      return BROWSERS.some((x) => x.id === a) ? { browser: a as BrowserId, folder: b } : null;
    }
    return { browser: 'chrome', folder: a };
  }

  /** Every installed browser with its profiles (no process scan, instant). */
  public overview(): BrowserOverview[] {
    return BROWSERS.map((def) => {
      const installed = !!findExe(def);
      return { id: def.id, name: def.name, installed, running: false, profiles: installed ? listProfilesOf(def) : [] };
    });
  }

  /** Same as overview() plus whether each browser is running (scans processes without blocking the server). */
  public async overviewWithRunning(): Promise<BrowserOverview[]> {
    const base = this.overview();
    return Promise.all(base.map(async (b) => ({ ...b, running: b.installed ? (await countProcesses(getBrowser(b.id))) > 0 : false })));
  }

  public listProfiles(): ProfileInfo[] {
    return this.overview().flatMap((b) => b.profiles);
  }

  public getSelected(): Selection | null {
    const fromEnv = this.parse(process.env.HYPERION_CHROME_PROFILE);
    if (fromEnv) return fromEnv;
    try {
      return this.parse(fs.readFileSync(this.saveFile, 'utf8'));
    } catch {
      return null;
    }
  }

  /** Selection, or Chrome's last-used profile when nothing was chosen. */
  public resolve(): Selection {
    const sel = this.getSelected();
    if (sel) return sel;
    return { browser: 'chrome', folder: lastUsedProfile(getBrowser('chrome')) };
  }

  public setSelected(browser: BrowserId, folder: string): ProfileInfo {
    const def = getBrowser(browser);
    const found = listProfilesOf(def).find((p) => p.folder === folder);
    if (!found) throw new Error(`Profile "${folder}" does not exist in ${def.name} on this PC.`);
    fs.mkdirSync(path.dirname(this.saveFile), { recursive: true });
    fs.writeFileSync(this.saveFile, `${browser}|${folder}`, 'utf8');
    process.env.HYPERION_CHROME_PROFILE = `${browser}|${folder}`;
    return found;
  }

  public clearSelected(): void {
    try {
      fs.unlinkSync(this.saveFile);
    } catch {}
    delete process.env.HYPERION_CHROME_PROFILE;
  }
}

export const chromeProfileManager = ChromeProfileManager.getInstance();
