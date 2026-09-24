/**
 * 🌐 B2bWebExecutor.ts
 * ============================================================================
 * Web Executor (Level 3 Tactical Layer).
 * Manages WhatsApp Web, Gmail Playwright (Rule 15), and Gemini Web UI.
 * Implements ITacticalExecutor with validation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { b2bAutomationEngine } from '../../../browser/b2b/B2bAutomationEngine.js';
import { logger } from '../../../core/Logger.js';

export class B2bWebExecutor implements ITacticalExecutor {
  public readonly id = 'B2bWebExecutor';
  public readonly domain = 'web' as const;
  public readonly description = 'Executes B2B web automations for WhatsApp Web, Gmail Playwright, and Gemini Web UI';
  public readonly capabilities = ['whatsapp_send', 'gmail_send', 'gemini_prompt'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'whatsapp_send') {
        const ok = await this.sendWhatsAppMessage(params.recipient, params.message, params.voucherPath);
        return {
          success: ok,
          data: { recipient: params.recipient, sent: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'gmail_send') {
        const ok = await this.sendGmail(params.recipient, params.subject, params.body, params.attachmentPath);
        return {
          success: ok,
          data: { recipient: params.recipient, sent: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'gemini_prompt') {
        const response = await this.promptGemini(params.prompt);
        return {
          success: Boolean(response),
          data: { response },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for B2bWebExecutor`,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async validate(context: ExecutionContext): Promise<boolean> {
    const { action, params } = context;
    if (action === 'whatsapp_send' || action === 'gmail_send') {
      return Boolean(params.recipient);
    }
    if (action === 'gemini_prompt') {
      return Boolean(params.prompt);
    }
    return true;
  }

  // Domain-specific convenience methods
  public async sendWhatsAppMessage(recipient: string, message: string, voucherPath?: string): Promise<boolean> {
    logger.info('EXECUTOR:B2B_WEB', `Dispatching WhatsApp Web message to ${recipient}`);
    const res = await b2bAutomationEngine.sendWhatsApp(recipient, message, voucherPath);
    return res.success;
  }

  public async sendGmail(recipient: string, subject: string, body: string, attachmentPath?: string): Promise<boolean> {
    logger.info('EXECUTOR:B2B_WEB', `Dispatching Gmail Web in foreground to ${recipient}`);
    const res = await b2bAutomationEngine.sendGmail(recipient, subject, body, attachmentPath);
    return res.success;
  }

  public async promptGemini(prompt: string): Promise<string> {
    logger.info('EXECUTOR:B2B_WEB', `Querying Gemini Web UI: "${prompt.substring(0, 30)}..."`);
    const res = await b2bAutomationEngine.promptGemini(prompt);
    return (res.evidence as any)?.responseText || res.message || '';
  }
}

export const b2bWebExecutor = new B2bWebExecutor();
