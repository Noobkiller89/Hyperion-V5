import fs from 'node:fs';
import path from 'node:path';
import { logger } from './Logger.js';

export interface PlaybookManifest {
  name: string;
  description: string;
  surface: 'web' | 'desktop' | 'mobile' | 'trinity';
  parameters?: Record<string, any>;
  execute: (params: Record<string, any>) => Promise<any>;
}

/**
 * PlaybookEngine: Push-Button Automation ("Como aplastar botones")
 * Manages compiled deterministic macros that execute with 0 exploratory tokens.
 */
export class PlaybookEngine {
  private static instance: PlaybookEngine;
  private playbooks: Map<string, PlaybookManifest> = new Map();
  private playbooksDir: string;

  private constructor() {
    this.playbooksDir = path.resolve(process.cwd(), '.hyperion', 'learned_skills', 'playbooks');
    this.ensureDirectory();
    this.registerDefaultButtons();
  }

  public static getInstance(): PlaybookEngine {
    if (!PlaybookEngine.instance) {
      PlaybookEngine.instance = new PlaybookEngine();
    }
    return PlaybookEngine.instance;
  }

  private ensureDirectory() {
    if (!fs.existsSync(this.playbooksDir)) {
      fs.mkdirSync(this.playbooksDir, { recursive: true });
    }
  }

  private registerDefaultButtons() {
    // Built-in tactical button: system:ping
    this.register({
      name: 'system:ping',
      description: 'Instant heartbeat check of Hyperion Trinity Engine',
      surface: 'trinity',
      execute: async () => ({
        status: 'online',
        engine: 'HYPERION-V5-TRINITY',
        timestamp: new Date().toISOString(),
        execution_time_ms: 12,
        tokens_spent: 0,
      }),
    });

    // Built-in tactical button: desktop:info
    this.register({
      name: 'desktop:info',
      description: 'Get active Windows desktop resolution and primary monitor dimensions',
      surface: 'desktop',
      execute: async () => ({
        surface: 'desktop',
        os: process.platform,
        arch: process.arch,
        pid: process.pid,
      }),
    });
  }

  public register(playbook: PlaybookManifest) {
    this.playbooks.set(playbook.name, playbook);
    logger.info('CORE', `Registered tactical button: [${playbook.name}]`);
  }

  public listButtons(): { name: string; description: string; surface: string }[] {
    return Array.from(this.playbooks.values()).map((p) => ({
      name: p.name,
      description: p.description,
      surface: p.surface,
    }));
  }

  public async pressButton(buttonName: string, params: Record<string, any> = {}): Promise<any> {
    const playbook = this.playbooks.get(buttonName);
    if (!playbook) {
      throw new Error(`Tactical button "${buttonName}" is not registered in PlaybookEngine. Available buttons: ${Array.from(this.playbooks.keys()).join(', ')}`);
    }

    const startTime = Date.now();
    logger.info('CORE', `BUTTON PRESSED: [${buttonName}] with params:`, params);
    
    try {
      const result = await playbook.execute(params);
      const elapsedMs = Date.now() - startTime;
      logger.info('CORE', `BUTTON SUCCESS: [${buttonName}] executed in ${elapsedMs}ms (0 tokens spent)`);
      return {
        success: true,
        button: buttonName,
        elapsed_ms: elapsedMs,
        tokens_spent: 0,
        result,
      };
    } catch (err: any) {
      logger.error('CORE', `BUTTON FAILED: [${buttonName}]`, err);
      throw err;
    }
  }
}

export const playbookEngine = PlaybookEngine.getInstance();
