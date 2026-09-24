/**
 * 💼 ChiefEnterpriseOfficer.ts
 * ============================================================================
 * Subchief of Enterprise & Financial Operations (Level 2 Command Layer).
 * 
 * Commands Odoo 18 RPC, Outlook COM in-thread dispatch, Star TSP100 thermal printing,
 * and AES-256 Asset Vault.
 * Enforces the accounting rules of the installation (plugins may add their own):
 *   - Strict 1:1 invoice reconciliation
 *   - Outlook .Reply only, no .Save(), Outbox==0, anti-duplicate 24h
 *   - Strict exclusion of Departed members from statements
 *   - Star TSP100 continuous roll 72mm x Receipt with 12mm cut feed
 * Implements ISubchief with Saga compensation.
 * ============================================================================
 */

import { ISubchief, SubchiefHealth, SubchiefDirective, ITacticalExecutor } from '../types/AgentTypes.js';
import { odooAccountingExecutor } from '../executors/enterprise/OdooAccountingExecutor.js';
import { outlookComExecutor } from '../executors/enterprise/OutlookComExecutor.js';
import { assetVaultExecutor } from '../executors/enterprise/AssetVaultExecutor.js';
import { odooSuperpowers } from '../../enterprise/OdooSuperpowers.js';
import { logger } from '../../core/Logger.js';

export interface EnterpriseTaskDirective extends SubchiefDirective {
  action:
    | 'reconcile_odoo'
    | 'query_invoices'
    | 'reply_outlook'
    | 'render_template'
    | 'save_template'
    | 'list_templates'
    | 'save_asset'
    | 'sync_docs'
    | 'calibrate_star_receipt'
    | 'validate_receipt_spec'
    | 'validate_not_departed';
  invoiceId?: number;
  partnerId?: number;
  subjectSearch?: string;
  senderSearch?: string;
  replyText?: string;
  attachments?: string[];
  templateId?: string;
  templateDomain?: 'outlook' | 'odoo';
  variables?: Record<string, any>;
  templateData?: any;
  sourcePath?: string;
  category?: 'mails' | 'images' | 'vouchers' | 'templates' | 'docs' | 'other';
  tags?: string[];
  paperSize?: string;
  ruc?: string;
  partnerName?: string;
}

export class ChiefEnterpriseOfficer implements ISubchief {
  private static instance: ChiefEnterpriseOfficer;
  private executors: Map<string, ITacticalExecutor> = new Map();

  public readonly id = 'ChiefEnterpriseOfficer';
  public readonly domain = 'enterprise' as const;
  public readonly capabilities = [
    'odoo_18_rpc',
    'reconciliation_1to1',
    'outlook_com_in_thread',
    'rule12_outbox_zero',
    'star_tsp100_calibration',
    'rule17_receipt_continuous',
    'aes256_asset_vault',
    'workflow_doc_sync',
  ];

  /** Lets an optional plugin add an executor (e.g. a private pack's own). */
  public registerExecutor(execKey: string, executor: ITacticalExecutor): void {
    this.executors.set(execKey, executor);
  }

  private starReceipt(): any {
    const ex = this.executors.get('star_receipt');
    if (!ex) throw new Error('Receipt printer actions are not available in this build (no plugin registered them).');
    return ex;
  }

  private constructor() {
    this.executors.set('odoo', odooAccountingExecutor);
    this.executors.set('outlook', outlookComExecutor);
    this.executors.set('vault', assetVaultExecutor);
  }

  public static getInstance(): ChiefEnterpriseOfficer {
    if (!ChiefEnterpriseOfficer.instance) {
      ChiefEnterpriseOfficer.instance = new ChiefEnterpriseOfficer();
    }
    return ChiefEnterpriseOfficer.instance;
  }

  public getExecutors(): ITacticalExecutor[] {
    return Array.from(this.executors.values());
  }

  public getExecutor(idOrKey: string): ITacticalExecutor | undefined {
    return (
      this.executors.get(idOrKey) ||
      Array.from(this.executors.values()).find(
        (e) => e.id.toLowerCase() === idOrKey.toLowerCase()
      )
    );
  }

  /**
   * Health check for Enterprise domain.
   */
  public async getHealth(): Promise<SubchiefHealth> {
    const start = Date.now();
    const credsReady = Boolean(odooSuperpowers);
    const latencyMs = Date.now() - start;

    return {
      domain: 'enterprise',
      status: credsReady ? 'HEALTHY' : 'DEGRADED',
      surfaceReady: credsReady,
      activeExecutors: [...this.executors.values()].map((e) => e.id),
      latencyMs,
    };
  }

  /**
   * Autonomous self-healing for enterprise incidents.
   */
  public async selfHeal(incident: string): Promise<boolean> {
    logger.warn('CHIEF:ENTERPRISE', `Activating self-healing loop for incident: "${incident}"`);
    try {
      if (incident.includes('outlook') || incident.includes('mapi') || incident.includes('password')) {
        // This only IDENTIFIES a known degraded-Outlook pattern — it does
        // not actually invoke any Gmail/web fallback (selfHeal only
        // receives the error message string, not the original directive's
        // recipient/subject/body, so there's nothing here to retry through
        // another channel yet). Returning true made MasterOrchestrator mark
        // a failed reply_outlook step as "healed" with no email ever sent
        // through any channel — honestly report unhealed instead.
        logger.warn('CHIEF:ENTERPRISE', 'Rule 15 pattern matched (Outlook Desktop degraded) but no automatic Gmail Web fallback is wired up yet — reporting unhealed.');
        return false;
      }
      return false;
    } catch (err: any) {
      logger.error('CHIEF:ENTERPRISE', `Self-healing failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Execute tactical enterprise directive via specialized executors.
   */
  public async executeDirective(
    directiveOrAction: EnterpriseTaskDirective | string,
    params: Record<string, any> = {}
  ): Promise<any> {
    const directive: EnterpriseTaskDirective =
      typeof directiveOrAction === 'string'
        ? { action: directiveOrAction as any, ...params }
        : directiveOrAction;

    logger.info('CHIEF:ENTERPRISE', `Executing tactical enterprise directive: [${directive.action}] (Trace: ${directive.traceId || 'none'})`);

    try {
      switch (directive.action) {
        case 'reconcile_odoo':
          if (directive.invoiceId === undefined || directive.partnerId === undefined) {
            throw new Error('invoiceId and partnerId are required');
          }
          return odooAccountingExecutor.reconcileInvoice(directive.invoiceId, directive.partnerId);

        case 'validate_not_departed':
          // Rule 14 "Strict Departed Exclusion" — the executor already
          // implements this correctly, but nothing here ever routed to it,
          // so it was only reachable through OdooAccountingExecutor's own
          // dead execute() switch (never called by any real code path).
          if (!directive.partnerName) throw new Error('partnerName is required');
          {
            const isDeparted = odooAccountingExecutor.isDeparted(directive.partnerName);
            return {
              success: !isDeparted,
              partnerName: directive.partnerName,
              isDeparted,
              error: isDeparted ? `Rule 14 Violation: Partner [${directive.partnerName}] is marked as DEPARTED.` : undefined,
            };
          }

        case 'query_invoices':
          return odooAccountingExecutor.getInvoices(directive.partnerId);

        case 'reply_outlook':
          if (!directive.subjectSearch || !directive.senderSearch || !directive.replyText) {
            throw new Error('subjectSearch, senderSearch, replyText are required');
          }
          return outlookComExecutor.replyInThread(
            directive.subjectSearch,
            directive.senderSearch,
            directive.replyText,
            directive.attachments
          );

        case 'render_template':
          if (!directive.templateId) throw new Error('templateId is required for render_template');
          const { emailTemplateEngine } = await import('../../workflow/EmailTemplateEngine.js');
          return emailTemplateEngine.renderTemplate(directive.templateId, directive.variables || {});

        case 'list_templates':
          const { emailTemplateEngine: engineList } = await import('../../workflow/EmailTemplateEngine.js');
          return engineList.listTemplates(directive.templateDomain);

        case 'save_template':
          if (!directive.templateData) throw new Error('templateData is required for save_template');
          const { emailTemplateEngine: engineSave } = await import('../../workflow/EmailTemplateEngine.js');
          return engineSave.saveTemplate(directive.templateData);

        case 'calibrate_star_receipt':
          return (this.starReceipt()).getCalibrationSpec();

        case 'validate_receipt_spec':
          return (this.starReceipt()).validateSpec({
            paperSize: directive.paperSize,
            ruc: directive.ruc,
          });

        case 'save_asset':
          if (!directive.sourcePath || !directive.category) throw new Error('sourcePath and category are required');
          return assetVaultExecutor.saveAsset(directive.sourcePath, directive.category, directive.tags || []);

        case 'sync_docs':
          return assetVaultExecutor.syncWorkflowDocs();

        default:
          throw new Error(`Unknown enterprise action: ${(directive as any).action}`);
      }
    } catch (err: any) {
      logger.error('CHIEF:ENTERPRISE', `Directive [${directive.action}] failed: ${err.message}`);
      throw err;
    }
  }

  /**
   * Compensating transaction hook for Saga Rollback.
   *
   * Unlike ChiefWebOfficer/ChiefMobileOfficer/ChiefDesktopOfficer (which
   * genuinely undo 1-2 specific actions), no real compensation exists here
   * for ANY enterprise action yet — there is no Odoo un-reconcile RPC, no
   * Outlook un-send, and AssetVaultManager exposes no delete method, so a
   * saved vault file can't actually be removed from here either. Returning
   * `true` unconditionally previously made MasterOrchestrator log a real
   * invoice reconciliation / sent email / vault write as "cleanly
   * compensated" when none of those real-world side effects were ever
   * reversed — this now honestly reports that no rollback happened.
   */
  public async compensateDirective(directive: EnterpriseTaskDirective): Promise<boolean> {
    logger.warn('CHIEF:ENTERPRISE', `No real compensation implemented for enterprise directive [${directive.action}] — Saga rollback cannot undo this step.`);
    return false;
  }
}

export const chiefEnterpriseOfficer = ChiefEnterpriseOfficer.getInstance();
