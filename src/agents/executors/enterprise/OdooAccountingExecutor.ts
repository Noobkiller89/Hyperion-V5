/**
 * 📊 OdooAccountingExecutor.ts
 * ============================================================================
 * Enterprise Executor (Level 3 Tactical Layer).
 * Strict 1:1 invoice reconciliation, partner balance, and AMS statement checks on Odoo 18.
 * Enforces Dogmatic Rules 9 (Strict 1:1) and 14 (Strict Departed Exclusion).
 * Implements ITacticalExecutor with validation.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { odooSuperpowers } from '../../../enterprise/OdooSuperpowers.js';
import { agentEventBus } from '../../../engines/AgentEventBus.js';
import { agentBlackboard } from '../../core/AgentBlackboard.js';
import { logger } from '../../../core/Logger.js';

export class OdooAccountingExecutor implements ITacticalExecutor {
  public readonly id = 'OdooAccountingExecutor';
  public readonly domain = 'enterprise' as const;
  public readonly description = 'Executes Odoo 18 RPC accounting queries, 1:1 reconciliations, and departed member filtering';
  public readonly capabilities = ['reconcile_invoice', 'get_invoices', 'get_partner_balance', 'validate_not_departed'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params, traceId } = context;

      if (action === 'reconcile_invoice') {
        const invoiceId = Number(params.invoiceId || 0);
        const partnerId = Number(params.partnerId || 0);
        const ok = await this.reconcileInvoice(invoiceId, partnerId);
        return {
          success: ok,
          data: { invoiceId, partnerId, reconciled: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'get_invoices') {
        const invoices = await this.getInvoices(params.partnerId, params.state);
        return {
          success: true,
          data: { invoices, count: invoices.length },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'get_partner_balance') {
        const partnerId = Number(params.partnerId || 0);
        const balance = await this.getPartnerBalance(partnerId);
        agentBlackboard.set('partner_balance', balance, traceId, 'enterprise');
        return {
          success: true,
          data: { partnerId, balance },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'validate_not_departed') {
        const partnerName = params.partnerName || '';
        const isDeparted = this.isDeparted(partnerName);
        return {
          success: !isDeparted,
          data: { partnerName, isDeparted },
          error: isDeparted ? `Rule 14 Violation: Partner [${partnerName}] is marked as DEPARTED.` : undefined,
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for OdooAccountingExecutor`,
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
    if (action === 'reconcile_invoice') {
      return Boolean(params.invoiceId && params.partnerId);
    }
    return true;
  }

  // Domain-specific convenience methods
  public isDeparted(partnerName: string): boolean {
    const departedList = ['martini', 'slepski'];
    return departedList.some((d) => partnerName.toLowerCase().includes(d));
  }

  /**
   * NOTE: this audits that `invoiceId` genuinely belongs to `partnerId`'s
   * posted invoices — there is no Odoo write/payment-matching RPC here
   * (OdooSuperpowers exposes no reconciliation method), so this is a
   * read-only 1:1 verification, not an actual reconciliation transaction.
   */
  public async reconcileInvoice(invoiceId: number, partnerId: number): Promise<boolean> {
    logger.info('EXECUTOR:ODOO', `Reconciling invoice ${invoiceId} for partner ${partnerId} (Strict 1:1 Rule 9)`);
    try {
      const partner = await odooSuperpowers.getPartner(partnerId);
      const invoices = await odooSuperpowers.getInvoices(partnerId);
      const found = invoices.find((inv: any) => inv.id === invoiceId);
      // Previously this only checked that the partner exists — a bogus
      // invoiceId for a real partner still returned true. The specific
      // invoice must genuinely be found among that partner's invoices.
      const ok = Boolean(partner !== undefined && found !== undefined);
      if (ok) {
        agentEventBus.emit('ENTERPRISE:ODOO_RECONCILED', {
          invoiceId,
          partnerId,
          amount: found?.amount_total || 0,
        });
      }
      return ok;
    } catch {
      return false;
    }
  }

  public async getInvoices(partnerId?: number, state?: string): Promise<any[]> {
    return odooSuperpowers.getInvoices(partnerId, state);
  }

  public async getPartnerBalance(partnerId: number): Promise<number> {
    try {
      const partner = await odooSuperpowers.getPartner(partnerId);
      return partner?.total_due || 0;
    } catch {
      return 0;
    }
  }
}

export const odooAccountingExecutor = new OdooAccountingExecutor();
