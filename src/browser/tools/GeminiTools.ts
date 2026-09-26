import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../../core/StatePaths.js';
import { logger } from '../../core/Logger.js';
import { cdpNativeTools } from '../CdpNativeTools.js';
import { agentTokenTracker } from '../../engines/AgentTokenTracker.js';

export interface GeminiPromptRequest {
  prompt: string;
  timeoutMs?: number;
  saveToVault?: boolean;
  vaultCategory?: 'docs' | 'other';
  /** Explicit opt-in to simulated behavior (for tests without a live CDP session). Never implied silently. */
  dryRun?: boolean;
}

export interface GeminiPromptResult {
  success: boolean;
  prompt: string;
  responseMarkdown: string;
  savedVaultPath?: string;
  timestamp: string;
  tokensSaved: number;
  error?: string;
  /** Which required step first failed, if any — for honest diagnostics instead of a bare true/false. */
  failedStep?: string;
}

export class GeminiTools {
  private static instance: GeminiTools;
  private vaultDocsDir: string;

  private constructor() {
    this.vaultDocsDir = statePath('vault', 'docs');
    if (!fs.existsSync(this.vaultDocsDir)) {
      fs.mkdirSync(this.vaultDocsDir, { recursive: true });
    }
  }

  public static getInstance(): GeminiTools {
    if (!GeminiTools.instance) {
      GeminiTools.instance = new GeminiTools();
    }
    return GeminiTools.instance;
  }

  public async promptGemini(req: GeminiPromptRequest): Promise<GeminiPromptResult> {
    const timeoutMs = req.timeoutMs || 60000;
    const saveToVault = req.saveToVault !== false;
    logger.info('GEMINI_WEB', `Injecting prompt into Google Gemini Web (visible Chrome CDP) - ${req.prompt.substring(0, 40)}...`);

    if (req.dryRun) {
      logger.info('GEMINI_WEB', 'dryRun=true: returning simulated result, no CDP action attempted.');
      const responseMarkdown = '# Simulated Gemini Response (dryRun)';
      let savedVaultPath: string | undefined;
      if (saveToVault) {
        const filename = `gemini_response_${Date.now()}.md`;
        savedVaultPath = path.join(this.vaultDocsDir, filename);
        const header = `# Google Gemini Web Response\n**Prompt**: ${req.prompt}\n**Date**: ${new Date().toISOString()}\n\n---\n\n`;
        fs.writeFileSync(savedVaultPath, header + responseMarkdown, 'utf8');
      }
      agentTokenTracker.recordUsage('chief_web', 0, 5000);
      return {
        success: true,
        prompt: req.prompt,
        responseMarkdown,
        savedVaultPath,
        timestamp: new Date().toISOString(),
        tokensSaved: 5000,
      };
    }

    const fail = (step: string, err: any): GeminiPromptResult => {
      logger.error('GEMINI_WEB', `Gemini Web interaction failed at step [${step}]: ${err?.message || err}`);
      return {
        success: false,
        prompt: req.prompt,
        responseMarkdown: '',
        timestamp: new Date().toISOString(),
        tokensSaved: 0,
        error: err?.message || String(err),
        failedStep: step,
      };
    };

    try {
      // 1. Navegación a Gemini SPA — required.
      await cdpNativeTools.navigate('https://gemini.google.com/app');

      // 2. Inyección en Editor de Texto — required.
      await cdpNativeTools.type(
        req.prompt,
        'div.ql-editor[contenteditable="true"], rich-textarea div[contenteditable="true"]'
      );
      await cdpNativeTools.click(
        'button[aria-label*="Send"], button[aria-label*="Enviar"], button.send-button'
      );

      // 3. Monitoreo de Generación y Estabilidad de Texto — the only real
      // evidence Gemini actually replied. No more fabricated fallback text:
      // if this doesn't genuinely observe a stable response, it throws.
      const responseMarkdown = await this.waitForGenerationComplete(timeoutMs);

      // 4. Guardado en Bóveda si requerido
      let savedVaultPath: string | undefined;
      if (saveToVault) {
        const timestamp = Date.now();
        const filename = `gemini_response_${timestamp}.md`;
        savedVaultPath = path.join(this.vaultDocsDir, filename);
        const header = `# Google Gemini Web Response\n**Prompt**: ${req.prompt}\n**Date**: ${new Date().toISOString()}\n\n---\n\n`;
        fs.writeFileSync(savedVaultPath, header + responseMarkdown, 'utf8');
        logger.info('GEMINI_WEB', `Saved Gemini response to vault: ${filename}`);
      }

      // 5. Telemetría
      agentTokenTracker.recordUsage('chief_web', 0, 5000);

      return {
        success: true,
        prompt: req.prompt,
        responseMarkdown,
        savedVaultPath,
        timestamp: new Date().toISOString(),
        tokensSaved: 5000,
      };
    } catch (err: any) {
      return fail('cdp_action', err);
    }
  }

  /**
   * Polls until the response stabilizes (same text observed 3 polls in a
   * row) or throws on timeout / genuine CDP failure — never fabricates text.
   */
  private async waitForGenerationComplete(timeoutMs: number): Promise<string> {
    const start = Date.now();
    let lastContent = '';
    let stableCount = 0;

    while (Date.now() - start < timeoutMs) {
      const content = await cdpNativeTools.evaluate(`
        (() => {
          const stopBtn = document.querySelector('button[aria-label*="Stop"], button[aria-label*="Detener"]');
          const messages = document.querySelectorAll('message-content, div.model-response-text');
          const lastMsg = messages.length > 0 ? messages[messages.length - 1].textContent : '';
          return JSON.stringify({ isGenerating: !!stopBtn, text: lastMsg || '' });
        })()
      `, true);

      if (content) {
        const parsed = JSON.parse(content);
        if (!parsed.isGenerating && parsed.text.length > 0) {
          if (parsed.text === lastContent) {
            stableCount++;
            if (stableCount >= 3) {
              return parsed.text;
            }
          } else {
            stableCount = 0;
            lastContent = parsed.text;
          }
        }
      }

      await new Promise((r) => setTimeout(r, 500));
    }

    throw new Error('Timed out waiting for a stable Gemini response — generation never settled or no response was detected.');
  }
}

export const geminiTools = GeminiTools.getInstance();
