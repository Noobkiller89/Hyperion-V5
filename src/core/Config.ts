import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { logger } from './Logger.js';

export const OmniConfigSchema = z.object({
  version: z.string().default('5.0.0'),
  name: z.string().default('hyperion-v5'),
  environment: z.enum(['development', 'production', 'test']).default('production'),
  ports: z.object({
    chrome_cdp_primary: z.number().default(9222),
    chrome_cdp_range: z.tuple([z.number(), z.number()]).default([9222, 9230]),
    desktop_bridge_primary: z.number().default(9000),
    desktop_bridge_range: z.tuple([z.number(), z.number()]).default([9000, 9005]),
    mission_control_primary: z.number().default(9100),
    mission_control_range: z.tuple([z.number(), z.number()]).default([9100, 9110]),
    sse_primary: z.number().default(9300),
    sse_range: z.tuple([z.number(), z.number()]).default([9300, 9310]),
  }),
  android: z.object({
    adb_port: z.number().default(5037),
    preferred_device_serial: z.string().nullable().default(null),
    platform_tools_path: z.string().nullable().default(null),
    wireless_fallback: z.string().nullable().default(null),
  }),
  timeouts: z.object({
    cdp_connection_ms: z.number().default(3000),
    bridge_connection_ms: z.number().default(1500),
    adb_connection_ms: z.number().default(4000),
    action_assertion_ms: z.number().default(800),
    manus_overlay_loop_ms: z.number().default(250),
  }),
  token_economy: z.object({
    enabled: z.boolean().default(true),
    phash_threshold_pct: z.number().default(2.0),
    dom_compression: z.boolean().default(true),
    playbook_auto_synthesis: z.boolean().default(true),
  }),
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
        return OmniConfigSchema.parse(parsed);
      } catch (err: any) {
        logger.warn('CONFIG', `Failed to parse omni.config.json: ${err.message}. Using defaults.`);
      }
    }
    return OmniConfigSchema.parse({});
  }

  public get(): OmniConfig {
    return this.config;
  }
}

export const config = ConfigManager.getInstance().get();
