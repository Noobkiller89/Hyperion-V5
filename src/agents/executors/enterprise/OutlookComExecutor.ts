/**
 * 📧 OutlookComExecutor.ts
 * ============================================================================
 * Enterprise Executor (Level 3 Tactical Layer).
 * Outlook Desktop COM in-thread (.Reply) without .Save(), Outbox==0, anti-duplicate 24h.
 * Enforces Dogmatic Rule 12 strictly.
 * Implements ITacticalExecutor with validation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { outlookSuperpowers } from '../../../enterprise/OutlookSuperpowers.js';
import { agentEventBus } from '../../../engines/AgentEventBus.js';
import { logger } from '../../../core/Logger.js';

export class OutlookComExecutor implements ITacticalExecutor {
  public readonly id = 'OutlookComExecutor';
  public readonly domain = 'enterprise' as const;
  public readonly description = 'Executes Outlook Desktop COM threaded replies (.Reply) adhering to Rule 12';
  public readonly capabilities = ['reply_in_thread', 'search_emails'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'reply_in_thread') {
        const subjectSearch = params.subjectSearch || params.subjectFilter || '';
        const senderSearch = params.senderSearch || '';
        const replyText = params.replyText || params.body || '';
        const attachments = params.attachments || (params.attachmentPath ? [params.attachmentPath] : []);

        const ok = await this.replyInThread(subjectSearch, senderSearch, replyText, attachments);
        return {
          success: ok,
          data: { subjectSearch, dispatched: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'search_emails') {
        const query = params.query || params.subject || '';
        const limit = Number(params.limit || 5);
        const emails = await this.searchEmails(query, limit);
        return {
          success: true,
          data: { emails, count: emails.length },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for OutlookComExecutor`,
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
    if (context.action === 'reply_in_thread') {
      return Boolean(context.params.replyText || context.params.body);
    }
    return true;
  }

  // Domain-specific convenience methods
  public async replyInThread(
    subjectSearch: string,
    senderSearch: string,
    replyText: string,
    attachments?: string[]
  ): Promise<boolean> {
    logger.info('EXECUTOR:OUTLOOK_COM', `Replying in thread for "${subjectSearch}" (Strict Rule 12: No .Save, Outbox==0)`);
    const res = await outlookSuperpowers.replyInThread(subjectSearch, senderSearch, replyText, attachments || []);
    if (res.success) {
      agentEventBus.emit('ENTERPRISE:OUTLOOK_DISPATCHED', {
        messageId: Date.now().toString(),
        threadSubject: subjectSearch,
      });
    }
    return res.success;
  }

  public async searchEmails(subjectQuery: string, limit = 5): Promise<any[]> {
    return outlookSuperpowers.searchInbox(subjectQuery, '', limit);
  }
}

export const outlookComExecutor = new OutlookComExecutor();
