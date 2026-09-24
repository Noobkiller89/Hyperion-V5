// Tool handlers: enterprise. Generated from the former giant dispatch switches; edit freely.

import { crossSurfacePipeline } from '../../core/CrossSurfacePipeline.js';

import { odooSuperpowers } from '../../enterprise/OdooSuperpowers.js';
import { outlookSuperpowers } from '../../enterprise/OutlookSuperpowers.js';

import { assetVaultManager } from '../../workflow/AssetVaultManager.js';
import { workflowArchiver } from '../../workflow/WorkflowArchiver.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  outlook_reply_in_thread: async (args: any, name: string) => {
    return outlookSuperpowers.replyInThread(
      args.subject_search,
      args.sender_search || '',
      args.reply_text,
      args.attachments,
      args.reply_all,
    );
  },

  outlook_search_inbox: async (args: any, name: string) => {
    return outlookSuperpowers.searchInbox(args.subject_query, args.sender_query, args.limit);
  },

  odoo_search_read: async (args: any, name: string) => {
    return odooSuperpowers.searchRead(args.model, args.domain || [], args.fields || [], args.limit);
  },

  odoo_get_partner: async (args: any, name: string) => {
    return odooSuperpowers.getPartner(args.partner_id);
  },

  odoo_get_invoices: async (args: any, name: string) => {
    return odooSuperpowers.getInvoices(args.partner_id, args.state);
  },

  vault_save_asset: async (args: any, name: string) => {
    return assetVaultManager.saveAsset(args.source_path, args.category, undefined, args.tags);
  },

  vault_list_assets: async (args: any, name: string) => {
    return { assets: assetVaultManager.listAssets(args.category, args.tag) };
  },

  workflow_record_event: async (args: any, name: string) => {
    return workflowArchiver.recordEvent(args);
  },

  omni_sync_auth: async (args: any, name: string) => {
    // Routes to the real cross-surface implementation (polls Android for
    // an OTP AND auto-types it into the focused Chrome input) instead of
    // chiefMobileOfficer's fetch-only 'sniff_otp' directive, which never
    // typed anything into Chrome and silently dropped timeout_seconds —
    // this case matches before handlePhase4ToolCall's own (correct) one
    // is ever reached, so the weaker path was winning 100% of the time.
    return crossSurfacePipeline.syncAuthOtp(args?.timeout_seconds);
  },

  template_list: async (args: any, name: string) => {
    {
      const { emailTemplateEngine } = await import('../../workflow/EmailTemplateEngine.js');
      return emailTemplateEngine.listTemplates(args.domain);
    }
  },

  template_render: async (args: any, name: string) => {
    {
      const { emailTemplateEngine } = await import('../../workflow/EmailTemplateEngine.js');
      return emailTemplateEngine.renderTemplate(args.template_id, args.variables || {});
    }
  },

  template_save: async (args: any, name: string) => {
    {
      const { emailTemplateEngine } = await import('../../workflow/EmailTemplateEngine.js');
      return emailTemplateEngine.saveTemplate({
        id: args.id,
        domain: args.domain,
        name: args.name,
        description: args.description || '',
        subjectTemplate: args.subject || args.subjectTemplate || '',
        bodyTemplate: args.body || args.bodyTemplate || '',
        requiredVariables: args.variables || args.requiredVariables || [],
        tags: args.tags || [],
        dogmaticRuleRef: args.dogmatic_rule || args.dogmaticRuleRef,
        updatedAt: Date.now(),
      });
    }
  },
};
