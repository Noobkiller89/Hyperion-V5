import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type BrowserId = 'chrome' | 'chromium' | 'brave' | 'edge';

export interface BrowserDef {
  id: BrowserId;
  name: string;
  exeCandidates: string[];
  userDataDir: string;
  processName: string;
}

const local = process.env.LOCALAPPDATA || '';
const pf = process.env.ProgramFiles || 'C:\\Program Files';
const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

export const BROWSERS: BrowserDef[] = [
  {
    id: 'chrome',
    name: 'Google Chrome',
    processName: 'chrome',
    exeCandidates: [
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ],
    userDataDir: path.join(local, 'Google', 'Chrome', 'User Data'),
  },
  {
    id: 'chromium',
    name: 'Chromium',
    processName: 'chrome',
    exeCandidates: [
      path.join(local, 'Chromium', 'Application', 'chrome.exe'),
      path.join(pf, 'Chromium', 'Application', 'chrome.exe'),
    ],
    userDataDir: path.join(local, 'Chromium', 'User Data'),
  },
  {
    id: 'brave',
    name: 'Brave',
    processName: 'brave',
    exeCandidates: [
      path.join(pf, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      path.join(pf86, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      path.join(local, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    ],
    userDataDir: path.join(local, 'BraveSoftware', 'Brave-Browser', 'User Data'),
  },
  {
    id: 'edge',
    name: 'Microsoft Edge',
    processName: 'msedge',
    exeCandidates: [
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    ],
    userDataDir: path.join(local, 'Microsoft', 'Edge', 'User Data'),
  },
];

export function getBrowser(id: BrowserId): BrowserDef {
  const def = BROWSERS.find((b) => b.id === id);
  if (!def) throw new Error(`Unknown browser "${id}". Valid: ${BROWSERS.map((b) => b.id).join(', ')}`);
  return def;
}

export function findExe(def: BrowserDef): string | null {
  return def.exeCandidates.find((c) => fs.existsSync(c)) || null;
}

/**
 * Processes of this browser that belong to the user's REAL instance: same
 * executable AND either no --user-data-dir (the default folder) or one that
 * points at the real data dir / Hyperion's junction to it. Instances started
 * with their own data dir (Hyperion's isolated Chromes, Antigravity's Chrome
 * on :9001, ...) are somebody else's and are never counted or closed.
 */
function realInstanceFilter(def: BrowserDef, exe: string): string {
  const real = def.userDataDir.replace(/'/g, "''");
  const junction = path.resolve(process.cwd(), '.hyperion', 'browser_data', def.id).replace(/'/g, "''");
  return `Get-CimInstance Win32_Process -Filter "Name='${def.processName}.exe'" | Where-Object { $_.ExecutablePath -ieq '${exe.replace(/'/g, "''")}' -and (($_.CommandLine -notmatch '--user-data-dir=') -or ($_.CommandLine -like '*${real}*') -or ($_.CommandLine -like '*${junction}*')) }`;
}

/** Number of running processes of the user's real instance of this browser (async: never blocks the server). */
export async function countProcesses(def: BrowserDef): Promise<number> {
  const exe = findExe(def);
  if (!exe) return 0;
  try {
    const { stdout } = await execFileAsync('powershell', ['-NoProfile', '-Command', `(${realInstanceFilter(def, exe)} | Measure-Object).Count`], {
      windowsHide: true,
      timeout: 15000,
    });
    return parseInt(String(stdout).trim(), 10) || 0;
  } catch {
    return 0;
  }
}

export interface ProfileInfo {
  browser: BrowserId;
  folder: string;
  name: string;
  email: string;
}

/** Profiles a Chromium-based browser keeps in its Local State (same format for Chrome, Chromium, Brave, Edge). */
export function listProfilesOf(def: BrowserDef): ProfileInfo[] {
  try {
    const state = JSON.parse(fs.readFileSync(path.join(def.userDataDir, 'Local State'), 'utf8'));
    const cache = state?.profile?.info_cache || {};
    return Object.entries<any>(cache).map(([folder, v]) => ({
      browser: def.id,
      folder,
      name: v?.name || folder,
      email: v?.user_name || '',
    }));
  } catch {
    return [];
  }
}

export function lastUsedProfile(def: BrowserDef): string {
  try {
    const state = JSON.parse(fs.readFileSync(path.join(def.userDataDir, 'Local State'), 'utf8'));
    const last: string | undefined = state?.profile?.last_used;
    if (last && fs.existsSync(path.join(def.userDataDir, last))) return last;
  } catch {}
  return 'Default';
}
