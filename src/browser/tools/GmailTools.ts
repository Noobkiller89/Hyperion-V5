import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../../core/Logger.js';
import { cdpNativeTools } from '../CdpNativeTools.js';
import { fileInterceptor } from '../FileInterceptor.js';
import { agentTokenTracker } from '../../engines/AgentTokenTracker.js';

export interface GmailSendRequest {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  attachments?: string[];
  /** Explicit opt-in to simulated behavior (for tests without a live CDP session). Never implied silently. */
  dryRun?: boolean;
}

export interface GmailSendResult {
  success: boolean;
  verified: boolean;
  toastDetected: boolean;
  to: string;
  subject: string;
  timestamp: string;
  tokensSaved: number;
  error?: string;
  /** Which required step first failed, if any — for honest diagnostics instead of a bare true/false. */
  failedStep?: string;
}

export class GmailTools {
  private static instance: GmailTools;

  private constructor() {}

  public static getInstance(): GmailTools {
    if (!GmailTools.instance) {
      GmailTools.instance = new GmailTools();
    }
    return GmailTools.instance;
  }

  public async sendGmail(req: GmailSendRequest): Promise<GmailSendResult> {
    logger.info('GMAIL', `[Dogmatic Rule 15] Executing Gmail fallback in the visible Chrome (CDP) to ${req.to}`);

    if (req.dryRun) {
      logger.info('GMAIL', 'dryRun=true: returning simulated result, no CDP action attempted.');
      agentTokenTracker.recordUsage('chief_web', 0, 4100);
      return {
        success: true,
        to: req.to,
        subject: req.subject,
        toastDetected: true,
        verified: true,
        tokensSaved: 4100,
        timestamp: new Date().toISOString(),
      };
    }

    const fail = (step: string, err: any): GmailSendResult => {
      logger.error('GMAIL', `Gmail Web dispatch failed at step [${step}]: ${err?.message || err}`);
      return {
        success: false,
        to: req.to,
        subject: req.subject,
        toastDetected: false,
        verified: false,
        tokensSaved: 0,
        error: err?.message || String(err),
        failedStep: step,
        timestamp: new Date().toISOString(),
      };
    };

    try {
      // 1. Navegación en primer plano — required, no email flow without it.
      await cdpNativeTools.navigate('https://mail.google.com/mail/u/0/#inbox');

      // 2. Apertura de Redacción (Compose gh="cm") — required.
      await cdpNativeTools.click('div[role="button"][gh="cm"], div[aria-label*="Redactar"], div[aria-label*="Compose"]');

      // 3. Inyección de Destinatarios — required (no recipient, no real send).
      await cdpNativeTools.type(req.to + '\n', 'input[peoplekit-id], input[name="to"], input[aria-label*="Para"]');
      if (req.cc) {
        await cdpNativeTools.click('span[data-tooltip*="Cc"], span[role="link"]:has-text("Cc")');
        await cdpNativeTools.type(req.cc + '\n', 'input[name="cc"], input[aria-label*="Cc"]');
      }

      // 4. Inyección de Asunto y Cuerpo — required.
      await cdpNativeTools.type(req.subject, 'input[name="subjectbox"], input[aria-label*="Asunto"]');
      await cdpNativeTools.type(req.body, 'div[role="textbox"][aria-label*="Mensaje"], div[aria-label*="Message Body"]');

      // 5. Adjuntos Zero-Popup — best-effort: a missing/failed attachment
      // shouldn't sink an otherwise-real send, but IS logged loudly.
      if (req.attachments && req.attachments.length > 0) {
        for (const file of req.attachments) {
          const abs = path.resolve(file);
          if (fs.existsSync(abs)) {
            logger.info('GMAIL', `Zero-Popup attachment upload: ${path.basename(abs)}`);
            try {
              await fileInterceptor.uploadZeroPopup(abs, 'input[type="file"][name="Filedata"]');
            } catch (err: any) {
              logger.warn('GMAIL', `Attachment upload failed (continuing without it): ${err.message}`);
            }
          }
        }
      }

      // 6. Clic en Botón Enviar — required.
      await cdpNativeTools.click('div[role="button"][data-tooltip*="Enviar"], div[role="button"][data-tooltip*="Send"]');

      // 7. Auditoría de Toast de Confirmación — the only real evidence the
      // send actually completed. No more optimistic fallback: if this
      // doesn't genuinely find the toast, the result says so.
      const toastDetected = await this.auditDeliveryToast();

      agentTokenTracker.recordUsage('chief_web', 0, 4100);

      return {
        success: toastDetected,
        to: req.to,
        subject: req.subject,
        toastDetected,
        verified: toastDetected,
        tokensSaved: toastDetected ? 4100 : 0,
        error: toastDetected ? undefined : 'Send button clicked but no delivery confirmation toast was detected.',
        failedStep: toastDetected ? undefined : 'audit_toast',
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      return fail('cdp_action', err);
    }
  }

  /**
   * Dogmatic Rule 15: Audits delivery confirmation toast (div.vh, Message sent).
   * Returns true ONLY when the toast is genuinely found. A CDP evaluation
   * failure or a timeout are both real negative outcomes now — this used to
   * return true in both cases, which made every caller's "verified" flag
   * meaningless.
   */
  public async auditDeliveryToast(timeoutMs: number = 8000): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const text = await cdpNativeTools.evaluate(`
          (() => {
            const toast = document.querySelector('div.vh, span.bAq, div[role="alert"]');
            return toast ? toast.textContent : '';
          })()
        `, true);

        if (text && (text.includes('enviado') || text.includes('sent') || text.includes('Message sent'))) {
          return true;
        }
      } catch (err: any) {
        logger.warn('GMAIL', `Toast audit CDP evaluation failed: ${err.message}`);
        return false;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    return false;
  }
}

export const gmailTools = GmailTools.getInstance();
