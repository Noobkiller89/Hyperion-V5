import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';
import { exec, execSync } from 'node:child_process';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';

export const DEFAULT_GAMES_DIR = 'c:\\Users\\contabilidad\\Documents\\Erick\\Games';

export interface GameCatalogItem {
  folder: string;
  readyToPlay: boolean;
  hasExe: boolean;
  exes: string[];
}

export interface BridgeActionResult {
  status: 'success' | 'error';
  action: string;
  data?: any;
  message?: string;
}

export class GamesSuperbridge {
  private static instance: GamesSuperbridge;
  private gamesDir: string;

  private constructor() {
    this.gamesDir = fs.existsSync(DEFAULT_GAMES_DIR)
      ? DEFAULT_GAMES_DIR
      : path.resolve(process.cwd(), 'Games');
  }

  public static getInstance(): GamesSuperbridge {
    if (!GamesSuperbridge.instance) {
      GamesSuperbridge.instance = new GamesSuperbridge();
    }
    return GamesSuperbridge.instance;
  }

  private getBridgeUrl(portOverride?: number): string {
    const port = portOverride ?? dynamicPortManager.getAllocatedPort('desktop_bridge') ?? config.ports.desktop_bridge_primary;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * Executes an interactive action on the Port 9000 Desktop Superbridge.
   * Actions: status, windows, press, click, screenshot, launch, kill, focus, switch_desktop.
   */
  public async executeBridgeAction(
    action: 'status' | 'windows' | 'press' | 'click' | 'screenshot' | 'launch' | 'kill' | 'focus' | 'switch_desktop',
    params: any = {},
    portOverride?: number
  ): Promise<BridgeActionResult> {
    const baseUrl = this.getBridgeUrl(portOverride);
    logger.info('GAMES_BRIDGE', `Executing bridge action: ${action} on ${baseUrl}`);

    try {
      if (action === 'status' || action === 'windows') {
        const res = await axios.get(`${baseUrl}/${action}`, { timeout: 3000 });
        return { status: 'success', action, data: res.data };
      }

      if (action === 'screenshot') {
        const res = await axios.get(`${baseUrl}/screenshot`, {
          timeout: 8000,
          responseType: 'arraybuffer',
        });
        const buffer = Buffer.from(res.data);
        const base64 = buffer.toString('base64');
        const dumpsDir = path.join(this.gamesDir, 'CrashDumps');
        if (!fs.existsSync(dumpsDir)) {
          fs.mkdirSync(dumpsDir, { recursive: true });
        }
        const filePath = path.join(dumpsDir, `bridge_shot_${Date.now()}.png`);
        fs.writeFileSync(filePath, buffer);

        return {
          status: 'success',
          action,
          data: {
            savedPath: filePath,
            sizeBytes: buffer.length,
            base64Preview: `data:image/png;base64,${base64.slice(0, 100)}...`,
            base64Full: base64,
          },
        };
      }

      // POST actions: press, click, launch, kill, focus, switch_desktop
      const res = await axios.post(`${baseUrl}/${action}`, params, { timeout: 5000 });
      return { status: 'success', action, data: res.data };
    } catch (err: any) {
      logger.warn('GAMES_BRIDGE', `Bridge action ${action} failed: ${err.message}`);
      return {
        status: 'error',
        action,
        message: `Bridge error on ${baseUrl}/${action}: ${err.message}`,
      };
    }
  }

  /**
   * Lists all games in the Erick Game Vault.
   */
  public listCatalog(category = 'ALL'): GameCatalogItem[] {
    if (!fs.existsSync(this.gamesDir)) return [];

    const entries = fs.readdirSync(this.gamesDir, { withFileTypes: true });
    const result: GameCatalogItem[] = [];

    for (const e of entries) {
      if (!e.isDirectory() || e.name.startsWith('.') || e.name.startsWith('_') || e.name === 'CrashDumps') {
        continue;
      }
      const fullPath = path.join(this.gamesDir, e.name);
      const hasBat = fs.existsSync(path.join(fullPath, 'JUGAR.bat'));
      let exes: string[] = [];
      try {
        exes = fs.readdirSync(fullPath).filter((f) => f.toLowerCase().endsWith('.exe'));
      } catch {}

      result.push({
        folder: e.name,
        readyToPlay: hasBat,
        hasExe: exes.length > 0,
        exes: exes.slice(0, 3),
      });
    }

    return result;
  }

  /**
   * Launches a game through its official JUGAR.bat with working directory.
   */
  public async launchGame(gameFolder: string): Promise<{ success: boolean; message: string }> {
    const fullPath = path.join(this.gamesDir, gameFolder);
    if (!fs.existsSync(fullPath)) {
      return { success: false, message: `Game folder not found: ${fullPath}` };
    }

    const bat = path.join(fullPath, 'JUGAR.bat');
    if (!fs.existsSync(bat)) {
      return { success: false, message: `JUGAR.bat not found in ${gameFolder}` };
    }

    exec(`start "" "${bat}"`, { cwd: fullPath, shell: 'cmd.exe' });
    logger.info('GAMES_BRIDGE', `Launched game: ${gameFolder} via JUGAR.bat`);
    return { success: true, message: `Launched ${gameFolder} via JUGAR.bat in background` };
  }

  /**
   * Diagnostic for GTA San Andreas Mixed (LAA flag, Fastman92 limits, WindowedMode, gta_sa.set, bridge).
   */
  public async auditGtaMixed(folderName = 'GTA_San_Andreas_Mixed'): Promise<any> {
    let targetDir = path.join(this.gamesDir, folderName);
    if (!fs.existsSync(targetDir) && fs.existsSync(path.join(this.gamesDir, 'GTA Mixed'))) {
      targetDir = path.join(this.gamesDir, 'GTA Mixed');
    }

    const issues: string[] = [];
    const checks: Record<string, any> = {};

    // 1. Check LAA on gta_sa.exe
    const exePath = path.join(targetDir, 'gta_sa.exe');
    if (fs.existsSync(exePath)) {
      try {
        const buf = fs.readFileSync(exePath);
        const peOffset = buf.readUInt32LE(0x3c);
        const characteristics = buf.readUInt16LE(peOffset + 4 + 18);
        const isLaa = Boolean(characteristics & 0x0020);
        checks.laa_flag = { isLaa, characteristics };
        if (!isLaa) issues.push('gta_sa.exe does not have Large Address Aware (LAA) bit set.');
      } catch (e: any) {
        checks.laa_flag = { error: e.message };
      }
    } else {
      issues.push('gta_sa.exe not found.');
    }

    // 2. Check Fastman92 Limit Adjuster INI
    const flaIni = path.join(targetDir, 'fastman92limitAdjuster_GTASA.ini');
    if (fs.existsSync(flaIni)) {
      const content = fs.readFileSync(flaIni, 'utf8');
      const memMatch = content.match(/^\s*#?\s*Memory available\s*=\s*(\d+)/m);
      const memVal = memMatch ? parseInt(memMatch[1], 10) : null;
      checks.fastman92 = { memoryAvailable: memVal };
      if (memVal && memVal > 1536) {
        issues.push(`Memory available is set to ${memVal} MB. Max recommended for Intel HD is 1024-1536 MB to prevent heap crash.`);
      }
    } else {
      issues.push('fastman92limitAdjuster_GTASA.ini missing.');
    }

    // 3. Check WindowedMode INI
    const wIni = path.join(targetDir, 'scripts', 'III.VC.SA.WindowedMode.ini');
    if (fs.existsSync(wIni)) {
      const wContent = fs.readFileSync(wIni, 'utf8');
      const widthMatch = wContent.match(/WindowWidth\s*=\s*(\d+)/);
      const widthVal = widthMatch ? parseInt(widthMatch[1], 10) : null;
      checks.windowedMode = { width: widthVal };
      if (widthVal && widthVal !== 1024) {
        issues.push(`Window resolution is ${widthVal}px. Recommended is 1024x768 with border for Intel HD 630.`);
      }
    } else {
      issues.push('III.VC.SA.WindowedMode.ini missing.');
    }

    // 4. Check Desktop Superbridge liveness
    const bridgeStatus = await this.executeBridgeAction('status');
    checks.bridgePort9000 = { online: bridgeStatus.status === 'success', details: bridgeStatus.data };
    if (bridgeStatus.status !== 'success') {
      issues.push('Desktop Superbridge (port 9000) is offline.');
    }

    return {
      targetDir,
      verdict: issues.length === 0 ? 'READY_TO_TEST' : 'NEEDS_CALIBRATION',
      checks,
      issues,
    };
  }

  /**
   * Applies verified calibration fixes to GTA Mixed automatically.
   */
  public async applyGtaMixedFixes(
    folderName = 'GTA_San_Andreas_Mixed',
    memoryMb = 1024,
    disableCode = 'D8B38-03DAE-A8D69-689A3-8C006'
  ): Promise<any> {
    let targetDir = path.join(this.gamesDir, folderName);
    if (!fs.existsSync(targetDir) && fs.existsSync(path.join(this.gamesDir, 'GTA Mixed'))) {
      targetDir = path.join(this.gamesDir, 'GTA Mixed');
    }

    const fixes: string[] = [];

    // 1. Calibrate Fastman92 INI
    const flaIni = path.join(targetDir, 'fastman92limitAdjuster_GTASA.ini');
    if (fs.existsSync(flaIni)) {
      let content = fs.readFileSync(flaIni, 'utf8');
      content = content.replace(/^\s*#?\s*Memory available\s*=.*/m, `Memory available = ${memoryMb}`);
      content = content.replace(/^\s*#?\s*Enable error reporting\s*=.*/m, 'Enable error reporting = 0');
      content = content.replace(/^\s*#?\s*Enable vehicle audio loader\s*=.*/m, 'Enable vehicle audio loader = 0');
      content = content.replace(/^\s*#?\s*FLA main window disable code\s*=.*/m, `FLA main window disable code = ${disableCode}`);
      content = content.replace(/^\s*#?\s*Max number of IMG archives\s*=.*/m, 'Max number of IMG archives = 18');
      fs.writeFileSync(flaIni, content, 'utf8');
      fixes.push(`Calibrated Fastman92: Memory=${memoryMb}MB, error_reporting=0, audio_loader=0`);
    }

    // 2. Configure WindowedMode INI
    const scriptsDir = path.join(targetDir, 'scripts');
    if (!fs.existsSync(scriptsDir)) fs.mkdirSync(scriptsDir, { recursive: true });
    const wIni = path.join(scriptsDir, 'III.VC.SA.WindowedMode.ini');
    const wConfig = `[Settings]\nBorder = 1\nBorderless = 0\nWindowWidth = 1024\nWindowHeight = 768\nPosX = 100\nPosY = 100\nAlwaysOnTop = 0\n`;
    fs.writeFileSync(wIni, wConfig, 'utf8');
    fixes.push('Configured III.VC.SA.WindowedMode.ini: 1024x768 with Border=1');

    return { targetDir, fixesApplied: fixes };
  }

  /**
   * Applies surgical micro-patches to gta_sa.exe.
   */
  public patchBinary(
    patchName: 'vinewood_menu_nop' | 'directshow_null_check' | 'add_damage_atomic_nop' | 'all',
    folderName = 'GTA_San_Andreas_Mixed'
  ): any {
    let targetDir = path.join(this.gamesDir, folderName);
    if (!fs.existsSync(targetDir) && fs.existsSync(path.join(this.gamesDir, 'GTA Mixed'))) {
      targetDir = path.join(this.gamesDir, 'GTA Mixed');
    }

    const exePath = path.join(targetDir, 'gta_sa.exe');
    if (!fs.existsSync(exePath)) {
      throw new Error(`gta_sa.exe not found at ${exePath}`);
    }

    // Backup
    const bakPath = `${exePath}.bak_${Date.now()}`;
    fs.copyFileSync(exePath, bakPath);

    const fd = fs.openSync(exePath, 'r+');
    const patchesApplied: string[] = [];

    try {
      if (patchName === 'vinewood_menu_nop' || patchName === 'all') {
        const nops = Buffer.alloc(19, 0x90);
        fs.writeSync(fd, nops, 0, 19, 0xdf288);
        patchesApplied.push('vinewood_menu_nop (19 NOPs at 0xDF288)');
      }

      if (patchName === 'directshow_null_check' || patchName === 'all') {
        const patch = Buffer.from([0x85, 0xc0, 0x75, 0x04, 0xeb, 0x07, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90]);
        fs.writeSync(fd, patch, 0, 18, 0x3474d6);
        patchesApplied.push('directshow_null_check (NULL pointer check at 0x3474D6)');
      }

      if (patchName === 'add_damage_atomic_nop' || patchName === 'all') {
        const nops = Buffer.alloc(7, 0x90);
        fs.writeSync(fd, nops, 0, 7, 0xc5b26);
        patchesApplied.push('add_damage_atomic_nop (7 NOPs at 0xC5B26)');
      }
    } finally {
      fs.closeSync(fd);
    }

    return {
      exePath,
      backupPath: bakPath,
      patchesApplied,
    };
  }

  public async getStatus(portOverride?: number): Promise<any> {
    return this.executeBridgeAction('status', {}, portOverride);
  }
}

export const gamesSuperbridge = GamesSuperbridge.getInstance();
