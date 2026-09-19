import fs from 'node:fs';
import path from 'node:path';
import { playbookEngine, PlaybookManifest } from './PlaybookEngine.js';
import { logger } from './Logger.js';

export interface ActionStep {
  type: 'navigate' | 'click' | 'type' | 'wait' | 'press_key' | 'switch_desktop';
  target?: string | number;
  value?: string | number;
  params?: Record<string, any>;
}

export interface SynthesisRequest {
  name: string;
  description?: string;
  surface?: 'web' | 'desktop' | 'mobile' | 'trinity';
  steps: ActionStep[];
  parameters?: Record<string, { type: string; description: string; default?: any }>;
}

export interface SynthesisResult {
  success: boolean;
  name: string;
  filePath: string;
  tokensSavedPerRun: number;
  registeredAsButton: boolean;
  manifest: PlaybookManifest;
}

export class PlaybookSynthesizer {
  private static instance: PlaybookSynthesizer;
  private playbooksDir: string;
  private telemetryFile: string;

  private constructor() {
    this.playbooksDir = path.resolve(process.cwd(), '.hyperion', 'learned_skills', 'playbooks');
    const telemetryDir = path.resolve(process.cwd(), '.hyperion', 'learned_skills', 'telemetry');
    if (!fs.existsSync(this.playbooksDir)) fs.mkdirSync(this.playbooksDir, { recursive: true });
    if (!fs.existsSync(telemetryDir)) fs.mkdirSync(telemetryDir, { recursive: true });
    this.telemetryFile = path.join(telemetryDir, 'token_savings_ledger.jsonl');
  }

  public static getInstance(): PlaybookSynthesizer {
    if (!PlaybookSynthesizer.instance) {
      PlaybookSynthesizer.instance = new PlaybookSynthesizer();
    }
    return PlaybookSynthesizer.instance;
  }

  /**
   * Compiles an exploratory action trace into a persistent TypeScript playbook.
   */
  public async compilePlaybook(req: SynthesisRequest): Promise<SynthesisResult> {
    const safeName = req.name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const fileName = `${safeName}.ts`;
    const targetFile = path.join(this.playbooksDir, fileName);

    const desc = req.description || 'Auto-synthesized tactical playbook';
    const surf = req.surface || 'trinity';
    const steps = req.steps || [];

    logger.info('SYNTHESIZER', `Synthesizing tactical playbook "${req.name}" (${steps.length} steps)...`);

    // Estimate token savings (each step avoided saves ~2500 tokens of vision/DOM dumps)
    const tokensSaved = Math.max(steps.length * 2800, 4500);

    // Generate TypeScript source code
    let tsCode = `/**\n * Auto-Synthesized Playbook: ${req.name}\n * Description: ${desc}\n * Tokens saved per execution: ~${tokensSaved.toLocaleString()} tokens\n */\n`;
    tsCode += `export const playbook = {\n`;
    tsCode += `  name: "${req.name}",\n`;
    tsCode += `  description: "${desc}",\n`;
    tsCode += `  surface: "${surf}",\n`;
    tsCode += `  tokensSaved: ${tokensSaved},\n`;
    tsCode += `  async execute(params: Record<string, any> = {}) {\n`;

    for (let i = 0; i < req.steps.length; i++) {
      const step = req.steps[i];
      tsCode += `    // Step ${i + 1}: ${step.type}\n`;
      switch (step.type) {
        case 'navigate':
          tsCode += `    await (await import('../../src/browser/CdpNativeTools.js')).cdpNativeTools.navigate("${step.value}");\n`;
          break;
        case 'click':
          tsCode += `    await (await import('../../src/core/SurfaceRouter.js')).surfaceRouter.routeClick(${JSON.stringify(step.target)});\n`;
          break;
        case 'type':
          tsCode += `    await (await import('../../src/core/SurfaceRouter.js')).surfaceRouter.routeType("${step.value}");\n`;
          break;
        case 'wait':
          tsCode += `    await new Promise(r => setTimeout(r, ${step.value || 500}));\n`;
          break;
        case 'switch_desktop':
          tsCode += `    await (await import('../../src/desktop/Win32Superpowers.js')).win32Superpowers.switchDesktop(Number(params.desktopId || ${step.value || 2}));\n`;
          break;
      }
    }

    tsCode += `    return { success: true, stepsExecuted: ${req.steps.length}, tokensSaved: ${tokensSaved} };\n`;
    tsCode += `  }\n};\n`;

    // Write file to disk
    fs.writeFileSync(targetFile, tsCode, 'utf8');

    // Create runtime manifest and register in PlaybookEngine
    const manifest: PlaybookManifest = {
      name: req.name,
      description: desc,
      surface: surf,
      parameters: req.parameters,
      execute: async (params: Record<string, any>) => {
        // Execute steps sequentially
        const { surfaceRouter } = await import('./SurfaceRouter.js');
        const { cdpNativeTools } = await import('../browser/CdpNativeTools.js');

        for (const s of req.steps) {
          if (s.type === 'navigate' && s.value) await cdpNativeTools.navigate(String(s.value));
          if (s.type === 'click' && s.target !== undefined) await surfaceRouter.routeClick(s.target);
          if (s.type === 'type' && s.value) await surfaceRouter.routeType(String(s.value));
          if (s.type === 'wait') await new Promise((r) => setTimeout(r, Number(s.value || 500)));
        }

        return { success: true, macro: req.name, tokensSaved };
      },
    };

    playbookEngine.register(manifest);

    // Record to telemetry ledger
    const ledgerEntry = {
      timestamp: Date.now(),
      playbook: req.name,
      steps: req.steps.length,
      tokensSavedEstimate: tokensSaved,
      filePath: targetFile,
    };
    fs.appendFileSync(this.telemetryFile, JSON.stringify(ledgerEntry) + '\n', 'utf8');

    logger.info('SYNTHESIZER', `Playbook [${req.name}] compiled and live in PlaybookEngine button palette!`);

    return {
      success: true,
      name: req.name,
      filePath: targetFile,
      tokensSavedPerRun: tokensSaved,
      registeredAsButton: true,
      manifest,
    };
  }

  public listCompiledPlaybooks(): string[] {
    if (!fs.existsSync(this.playbooksDir)) return [];
    return fs.readdirSync(this.playbooksDir).filter((f) => f.endsWith('.ts'));
  }

  public listPlaybooks(): Array<{ name: string; fileName: string; path: string }> {
    if (!fs.existsSync(this.playbooksDir)) return [];
    return fs.readdirSync(this.playbooksDir)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => ({
        name: f.replace('.ts', ''),
        fileName: f,
        path: path.join(this.playbooksDir, f),
      }));
  }
}

export const playbookSynthesizer = PlaybookSynthesizer.getInstance();
