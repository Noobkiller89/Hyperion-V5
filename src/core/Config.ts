import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { logger } from './Logger.js';

export const DefaultPorts = {
  mission_control_primary: 9900,
  mission_control_range: [9900, 9915] as [number, number],
  backend_core_primary: 9901,
  master_orchestrator_primary: 9902,
  desktop_bridge_primary: 9903,
  desktop_bridge_range: [9903, 9915] as [number, number],
  desktop_bridge_virtual_primary: 9904,
  terminal_admin_primary: 9907,
  cli_bridge_primary: 9908,
  chrome_cdp_primary: 9905,
  chrome_cdp_range: [9905, 9920] as [number, number],
  android_adb_proxy: 9909,
  virtual_chrome_primary: 9906,
  virtual_chrome_range: [9906, 9920] as [number, number],
  sse_primary: 9910,
  sse_range: [9910, 9920] as [number, number],
};

export const DefaultAndroid = {
  adb_port: 5037,
  preferred_device_serial: null,
  platform_tools_path: null,
  wireless_fallback: null,
};

export const DefaultTimeouts = {
  cdp_connection_ms: 3000,
  bridge_connection_ms: 1500,
  adb_connection_ms: 4000,
  action_assertion_ms: 800,
  manus_overlay_loop_ms: 250,
};

export const DefaultTokenEconomy = {
  enabled: true,
  phash_threshold_pct: 2.0,
  dom_compression: true,
  playbook_auto_synthesis: true,
};

export const OmniConfigSchema = z.object({
  version: z.string().default('5.0.0'),
  name: z.string().default('hyperion-v5'),
  environment: z.enum(['development', 'production', 'test']).default('production'),
  port_mode: z.enum(['cascade', 'manual']).default('cascade'),
  cascade_base_port: z.number().default(9900),
  manual_ports: z.record(z.string(), z.number()).optional(),
  ports: z.object({
    mission_control_primary: z.number().default(9900),
    mission_control_range: z.tuple([z.number(), z.number()]).default([9900, 9915]),
    backend_core_primary: z.number().default(9901),
    master_orchestrator_primary: z.number().default(9902),
    desktop_bridge_primary: z.number().default(9903),
    desktop_bridge_range: z.tuple([z.number(), z.number()]).default([9903, 9915]),
    desktop_bridge_virtual_primary: z.number().default(9904),
    terminal_admin_primary: z.number().default(9907),
    cli_bridge_primary: z.number().default(9908),
    chrome_cdp_primary: z.number().default(9905),
    chrome_cdp_range: z.tuple([z.number(), z.number()]).default([9905, 9920]),
    android_adb_proxy: z.number().default(9909),
    virtual_chrome_primary: z.number().default(9906),
    virtual_chrome_range: z.tuple([z.number(), z.number()]).default([9906, 9920]),
    sse_primary: z.number().default(9910),
    sse_range: z.tuple([z.number(), z.number()]).default([9910, 9920]),
  }).default(DefaultPorts),
  android: z.object({
    adb_port: z.number().default(5037),
    preferred_device_serial: z.string().nullable().default(null),
    platform_tools_path: z.string().nullable().default(null),
    wireless_fallback: z.string().nullable().default(null),
  }).default(DefaultAndroid),
  timeouts: z.object({
    cdp_connection_ms: z.number().default(3000),
    bridge_connection_ms: z.number().default(1500),
    adb_connection_ms: z.number().default(4000),
    action_assertion_ms: z.number().default(800),
    manus_overlay_loop_ms: z.number().default(250),
  }).default(DefaultTimeouts),
  token_economy: z.object({
    enabled: z.boolean().default(true),
    phash_threshold_pct: z.number().default(2.0),
    dom_compression: z.boolean().default(true),
    playbook_auto_synthesis: z.boolean().default(true),
  }).default(DefaultTokenEconomy),
});

export type OmniConfig = z.infer<typeof OmniConfigSchema>;

export class ConfigManager {
  private static instance: ConfigManager;
  private config: OmniConfig;

  private constructor() {
    this.config = this.loadConfig();
  }

  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  private loadConfig(): OmniConfig {
    const configPath = path.resolve(process.cwd(), 'configs', 'omni.config.json');
    if (fs.existsSync(configPath)) {
      try {
        const raw = fs.readFileSync(configPath, 'utf8');
        const parsed = JSON.parse(raw);
        const merged = {
          ports: DefaultPorts,
          android: DefaultAndroid,
          timeouts: DefaultTimeouts,
          token_economy: DefaultTokenEconomy,
          ...parsed,
        };
        return OmniConfigSchema.parse(merged);
      } catch (err: any) {
        logger.warn('CONFIG', `Failed to parse omni.config.json: ${err.message}. Using defaults.`);
      }
    }
    return OmniConfigSchema.parse({
      ports: DefaultPorts,
      android: DefaultAndroid,
      timeouts: DefaultTimeouts,
      token_economy: DefaultTokenEconomy,
    });
  }

  public get(): OmniConfig {
    return this.config;
  }
}

export const configManager = ConfigManager.getInstance();
export const config = configManager.get();
