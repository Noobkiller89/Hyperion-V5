import fs from 'node:fs';
import path from 'node:path';
import { statePath } from './StatePaths.js';
import crypto from 'node:crypto';
import os from 'node:os';
import { HostProfile, environmentProfiler } from './EnvironmentProfiler.js';
import { logger } from './Logger.js';

export class EnvironmentPresetManager {
  private static instance: EnvironmentPresetManager;
  private presetsDir: string;
  private cachedProfile: HostProfile | null = null;
  private lastFetchTime = 0;
  private readonly CACHE_TTL_MS = 5000;

  private constructor() {
    this.presetsDir = statePath('learned_skills', 'environments');
    if (!fs.existsSync(this.presetsDir)) {
      fs.mkdirSync(this.presetsDir, { recursive: true });
    }
  }

  public static getInstance(): EnvironmentPresetManager {
    if (!EnvironmentPresetManager.instance) {
      EnvironmentPresetManager.instance = new EnvironmentPresetManager();
    }
    return EnvironmentPresetManager.instance;
  }

  public getHostFingerprint(): string {
    const raw = `${os.hostname()}_${os.platform()}_${os.arch()}_${os.cpus().length}`;
    return crypto.createHash('md5').update(raw).digest('hex').substring(0, 12);
  }

  public async getActiveProfile(forceRefresh = false): Promise<HostProfile> {
    const now = Date.now();
    if (!forceRefresh && this.cachedProfile && now - this.lastFetchTime < this.CACHE_TTL_MS) {
      return this.cachedProfile;
    }

    // Attempt to load from JSON file first for < 5ms recall
    const jsonPath = path.join(this.presetsDir, 'ENVIRONMENT_HOST_PROFILE.json');
    if (!forceRefresh && fs.existsSync(jsonPath)) {
      try {
        const raw = fs.readFileSync(jsonPath, 'utf8');
        this.cachedProfile = JSON.parse(raw);
        this.lastFetchTime = now;
        return this.cachedProfile!;
      } catch (err: any) {
        logger.warn('PRESETS', `Could not read cached profile: ${err.message}. Regenerating.`);
      }
    }

    // Profile from live system
    const profile = await environmentProfiler.profile();
    await environmentProfiler.saveProfile(profile);
    this.cachedProfile = profile;
    this.lastFetchTime = now;
    return profile;
  }

  public async getActiveProfileMarkdown(): Promise<string> {
    const profile = await this.getActiveProfile();
    return environmentProfiler.toMarkdown(profile);
  }

  public saveNamedPreset(name: string, profile: HostProfile): string {
    const sanitized = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const filePath = path.join(this.presetsDir, `${sanitized}.preset.json`);
    fs.writeFileSync(filePath, JSON.stringify(profile, null, 2), 'utf8');
    logger.info('PRESETS', `Saved preset "${name}" to ${filePath}`);
    return filePath;
  }

  public loadPreset(name: string): HostProfile | null {
    const sanitized = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const filePath = path.join(this.presetsDir, `${sanitized}.preset.json`);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  public listPresets(): string[] {
    if (!fs.existsSync(this.presetsDir)) return [];
    return fs
      .readdirSync(this.presetsDir)
      .filter((f) => f.endsWith('.preset.json'))
      .map((f) => f.replace('.preset.json', ''));
  }

  public async updatePortMapping(
    surface: 'chrome_cdp' | 'desktop_bridge' | 'adb_daemon' | 'mission_control',
    port: number
  ): Promise<HostProfile> {
    const profile = await this.getActiveProfile(true);

    switch (surface) {
      case 'chrome_cdp':
        profile.ports.chromeCdp.port = port;
        break;
      case 'desktop_bridge':
        profile.ports.desktopBridge.port = port;
        break;
      case 'adb_daemon':
        profile.ports.adbDaemon.port = port;
        break;
      case 'mission_control':
        profile.ports.missionControl.port = port;
        break;
    }

    // Probe immediately
    const isUp = await environmentProfiler.probePort(port);
    if (surface === 'chrome_cdp') profile.ports.chromeCdp.status = isUp ? 'ONLINE' : 'OFFLINE';
    if (surface === 'desktop_bridge') profile.ports.desktopBridge.status = isUp ? 'ONLINE' : 'OFFLINE';
    if (surface === 'adb_daemon') profile.ports.adbDaemon.status = isUp ? 'ONLINE' : 'OFFLINE';
    if (surface === 'mission_control') profile.ports.missionControl.status = isUp ? 'ONLINE' : 'OFFLINE';

    profile.timestamp = new Date().toISOString();
    await environmentProfiler.saveProfile(profile);
    this.cachedProfile = profile;
    this.lastFetchTime = Date.now();

    return profile;
  }
}

export const environmentPresetManager = EnvironmentPresetManager.getInstance();
