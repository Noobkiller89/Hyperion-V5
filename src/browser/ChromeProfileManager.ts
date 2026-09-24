import { BROWSERS, BrowserId, ProfileInfo, findExe, getBrowser, listProfilesOf, countProcesses } from './BrowserCatalog.js';

export interface BrowserOverview {
  id: BrowserId;
  name: string;
  installed: boolean;
  running: boolean;
  profiles: ProfileInfo[];
}

/**
 * Read-only inventory of every Chromium-based browser on this PC (Chrome, Chromium, Brave, Edge)
 * and every profile in each. Used to offer a real profile as a *source to copy cookies/passwords
 * from* when creating a dedicated Hyperion agent profile (see AgentProfiles.ts / omni_agent_profile);
 * Hyperion never attaches to or drives the user's real browser directly.
 */
export class ChromeProfileManager {
  private static instance: ChromeProfileManager;

  public static getInstance(): ChromeProfileManager {
    if (!ChromeProfileManager.instance) ChromeProfileManager.instance = new ChromeProfileManager();
    return ChromeProfileManager.instance;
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
}

export const chromeProfileManager = ChromeProfileManager.getInstance();
