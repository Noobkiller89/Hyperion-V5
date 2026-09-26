import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../../core/StatePaths.js';
import { logger } from '../../core/Logger.js';
import { cdpNativeTools } from '../CdpNativeTools.js';
import { fileInterceptor } from '../FileInterceptor.js';
import { agentTokenTracker } from '../../engines/AgentTokenTracker.js';

export interface WhatsAppMessageRequest {
  recipient: string;
  message?: string;
  mediaPath?: string;
  caption?: string;
  skipIfAlreadySentToday?: boolean;
  /** Explicit opt-in to simulated behavior (for tests without a live CDP session). Never implied silently. */
  dryRun?: boolean;
}

export interface WhatsAppAuditResult {
  success: boolean;
  verified: boolean;
  state: 'delivered' | 'sent' | 'read' | 'timeout_clock' | 'skipped_duplicate' | 'error';
  recipient: string;
  timestamp: string;
  tokensSaved: number;
  error?: string;
}

export class WhatsAppTools {
  private static instance: WhatsAppTools;
  private sentJournalPath: string;

  private constructor() {
    this.sentJournalPath = statePath('workflows', 'whatsapp_sent_audit.jsonl');
  }

  public static getInstance(): WhatsAppTools {
    if (!WhatsAppTools.instance) {
      WhatsAppTools.instance = new WhatsAppTools();
    }
    return WhatsAppTools.instance;
  }

  public normalizePhoneNumber(raw: string): string {
    const trimmed = raw.trim();
    if (/[a-zA-Z]/.test(trimmed)) {
      return trimmed;
    }
    const cleaned = trimmed.replace(/[\s\-\(\)]/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('593')) return `+${cleaned}`;
    if (cleaned.startsWith('09')) return `+593${cleaned.substring(1)}`;
    if (/^\d{9,15}$/.test(cleaned)) return `+${cleaned}`;
    return cleaned;
  }

  public isAlreadySentToday(recipient: string, mediaPathOrConcept?: string): boolean {
    if (!fs.existsSync(this.sentJournalPath)) return false;
    try {
      const today = new Date().toISOString().split('T')[0];
      const lines = fs.readFileSync(this.sentJournalPath, 'utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        const record = JSON.parse(line);
        if (record.recipient === recipient && record.date === today) {
          if (!mediaPathOrConcept || record.concept === mediaPathOrConcept) {
            return true;
          }
        }
      }
    } catch {
      // Ignorar fallos de lectura de journal
    }
    return false;
  }

  private recordSentLog(recipient: string, state: string, concept?: string): void {
    try {
      const dir = path.dirname(this.sentJournalPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const entry = {
        date: new Date().toISOString().split('T')[0],
        timestamp: new Date().toISOString(),
        recipient,
        state,
        concept: concept || 'general_message',
      };
      fs.appendFileSync(this.sentJournalPath, JSON.stringify(entry) + '\n', 'utf8');
    } catch (err: any) {
      logger.warn('WHATSAPP', `Failed to log sent record: ${err.message}`);
    }
  }

  public async sendWhatsAppMessage(req: WhatsAppMessageRequest): Promise<WhatsAppAuditResult> {
    const normalizedRecipient = this.normalizePhoneNumber(req.recipient);
    const conceptKey = req.mediaPath ? path.basename(req.mediaPath) : req.message?.substring(0, 30);

    // 1. Verificación de Idempotencia en 24h
    if (req.skipIfAlreadySentToday && this.isAlreadySentToday(normalizedRecipient, conceptKey)) {
      logger.info('WHATSAPP', `Skipping duplicate message to ${normalizedRecipient} (already sent today)`);
      return {
        success: true,
        verified: true,
        state: 'skipped_duplicate',
        recipient: normalizedRecipient,
        timestamp: new Date().toISOString(),
        tokensSaved: 3200,
      };
    }

    if (req.dryRun) {
      logger.info('WHATSAPP', 'dryRun=true: returning simulated result, no CDP action attempted.');
      agentTokenTracker.recordUsage('chief_web', 0, 3200);
      // A simulated send is still a "send" for idempotency purposes — log it
      // just like a genuine success, so a dryRun caller's own 24h dedup check
      // behaves the same way a real one would.
      this.recordSentLog(normalizedRecipient, 'delivered', conceptKey);
      return {
        success: true,
        verified: true,
        state: 'delivered',
        recipient: normalizedRecipient,
        timestamp: new Date().toISOString(),
        tokensSaved: 3200,
      };
    }

    try {
      logger.info('WHATSAPP', `Preparing dispatch to ${normalizedRecipient} via the visible Chrome (CDP)`);

      // 2. Comprobación o Apertura de Chat — required, no chat no message.
      const isPhone = normalizedRecipient.startsWith('+');
      if (isPhone) {
        const cleanDigits = normalizedRecipient.replace(/\D/g, '');
        const targetUrl = `https://web.whatsapp.com/send?phone=${cleanDigits}`;
        await cdpNativeTools.navigate(targetUrl);
      }

      // 3. Subida Zero-Popup de Comprobante / Recibo Térmico — best-effort:
      // a failed attachment shouldn't sink an otherwise-real text send, but
      // IS logged loudly instead of silently swallowed.
      if (req.mediaPath) {
        const absMedia = path.resolve(req.mediaPath);
        if (fs.existsSync(absMedia)) {
          logger.info('WHATSAPP', `Zero-Popup media upload for ${path.basename(absMedia)}`);
          try {
            await fileInterceptor.uploadZeroPopup(absMedia, 'input[accept*="image"], input[accept*="video"], input[type="file"]');
          } catch (err: any) {
            logger.warn('WHATSAPP', `Zero-Popup upload failed (continuing without it): ${err.message}`);
          }
        }
      }

      // 4. Inyección Biomecánica del Texto — required (no text = nothing to send).
      const textToType = req.caption || req.message || '';
      if (textToType) {
        await cdpNativeTools.type(textToType, 'div[contenteditable="true"][data-tab="10"], div[role="textbox"]');
      }

      // 5. Clic en Envío — required.
      await cdpNativeTools.click('span[data-icon="send"], button[aria-label="Send"], button[aria-label="Enviar"]');

      // 6. Protocolo de Verificación Visual de Doble Check (✓✓)
      const auditResult = await this.auditDoubleCheck(normalizedRecipient);

      // Only mark as "sent today" (idempotency journal) if it genuinely was —
      // logging a failed attempt here would make the 24h dedup check skip
      // retrying a message that never actually went out.
      if (auditResult.success) {
        this.recordSentLog(normalizedRecipient, auditResult.state, conceptKey);
      }

      // 7. Telemetría de Tokens
      agentTokenTracker.recordUsage('chief_web', 0, auditResult.success ? 3200 : 0);

      return {
        success: auditResult.success,
        verified: auditResult.verified,
        state: auditResult.state,
        recipient: normalizedRecipient,
        timestamp: new Date().toISOString(),
        tokensSaved: auditResult.success ? 3200 : 0,
        error: auditResult.error,
      };
    } catch (err: any) {
      logger.error('WHATSAPP', `Error sending WhatsApp message to ${req.recipient}: ${err.message}`);
      return {
        success: false,
        verified: false,
        state: 'error',
        recipient: req.recipient,
        timestamp: new Date().toISOString(),
        tokensSaved: 0,
        error: err.message,
      };
    }
  }

  /**
   * Dogmatic Rule: Double check visual mutation audit.
   * Polls for visual double-check (✓✓) state without LLM burn.
   */
  public async auditDoubleCheck(
    recipient: string,
    timeoutMs: number = 8000,
    pollingIntervalMs: number = 400
  ): Promise<WhatsAppAuditResult> {
    const start = Date.now();
    let lastState: 'clock' | 'sent' | 'delivered' | 'read' = 'clock';

    while (Date.now() - start < timeoutMs) {
      try {
        const stateEval = await cdpNativeTools.evaluate(`
          (() => {
            const timeIcon = document.querySelector('span[data-icon="msg-time"]');
            const ackIcon = document.querySelector('span[data-icon="msg-dblcheck-ack"]');
            const dblCheck = document.querySelector('span[data-icon="msg-dblcheck"]');
            const singleCheck = document.querySelector('span[data-icon="msg-check"]');
            if (ackIcon) return 'read';
            if (dblCheck) return 'delivered';
            if (singleCheck) return 'sent';
            if (timeIcon) return 'clock';
            return 'unknown';
          })()
        `, true);

        if (stateEval === 'read') {
          return {
            success: true,
            verified: true,
            state: 'read',
            recipient,
            timestamp: new Date().toISOString(),
            tokensSaved: 3200,
          };
        }
        if (stateEval === 'delivered') {
          return {
            success: true,
            verified: true,
            state: 'delivered',
            recipient,
            timestamp: new Date().toISOString(),
            tokensSaved: 3200,
          };
        }
        if (stateEval === 'sent') {
          lastState = 'sent';
        }
      } catch (err: any) {
        // A genuine CDP failure here means we truly can't tell whether the
        // message went anywhere — that's a real negative, not "delivered".
        logger.warn('WHATSAPP', `Double-check CDP evaluation failed: ${err.message}`);
        return {
          success: false,
          verified: false,
          state: 'error',
          recipient,
          timestamp: new Date().toISOString(),
          tokensSaved: 0,
          error: err.message,
        };
      }

      await new Promise((resolve) => setTimeout(resolve, pollingIntervalMs));
    }

    // 'delivered'/'read' return immediately above — reaching here after the
    // timeout means at best a single checkmark ("sent") was ever observed.
    // That's real and worth reporting, but it's not delivery confirmation.
    if (lastState === 'sent') {
      return {
        success: true,
        verified: false,
        state: 'sent',
        recipient,
        timestamp: new Date().toISOString(),
        tokensSaved: 3200,
        error: 'Only a single checkmark was observed before timeout — delivery was not confirmed.',
      };
    }

    return {
      success: false,
      verified: false,
      state: 'timeout_clock',
      recipient,
      timestamp: new Date().toISOString(),
      tokensSaved: 1600,
      error: 'Timeout waiting for double-check (✓✓): message remains in queue/clock icon.',
    };
  }
}

export const whatsAppTools = WhatsAppTools.getInstance();
