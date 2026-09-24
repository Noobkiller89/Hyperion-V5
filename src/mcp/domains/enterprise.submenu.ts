/**
 * 💼 enterprise.submenu.ts
 * ============================================================================
 * Submenu of tools managed by ChiefEnterpriseOfficer (Nivel 2).
 * ============================================================================
 */

import { chiefEnterpriseOfficer } from '../../agents/subchiefs/ChiefEnterpriseOfficer.js';

export const ENTERPRISE_SUBMENU_TOOLS = [
  {
    name: 'enterprise_reconcile_odoo',
    description: 'Strict 1:1 invoice reconciliation on Odoo 18 (Rule 9).',
    inputSchema: {
      type: 'object',
      properties: {
        invoice_id: { type: 'number' },
        partner_id: { type: 'number' },
      },
      required: ['invoice_id', 'partner_id'],
    },
  },
  {
    name: 'enterprise_outlook_reply',
    description: 'Replies in email thread without .Save() (Rule 12).',
    inputSchema: {
      type: 'object',
      properties: {
        subject_search: { type: 'string' },
        sender_search: { type: 'string' },
        reply_text: { type: 'string' },
      },
      required: ['subject_search', 'sender_search', 'reply_text'],
    },
  },
  {
    name: 'enterprise_sync_docs',
    description: 'Synchronizes workflow journal into Master Prompt.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'enterprise_template_list',
    description: 'Lists stored email templates for Outlook or Odoo with variable requirements.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', enum: ['outlook', 'odoo'], description: 'Filter by domain (optional)' },
      },
    },
  },
  {
    name: 'enterprise_template_render',
    description: 'Renders an email template with injected variables, subject, and dogmatic metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        template_id: { type: 'string', description: 'Unique template ID (e.g. "vendor_cancellation", "monthly_statement")' },
        variables: { type: 'object', description: 'Key-value dictionary of variables to inject' },
      },
      required: ['template_id'],
    },
  },
  {
    name: 'enterprise_template_save',
    description: 'Creates or updates an email template in the vault.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        domain: { type: 'string', enum: ['outlook', 'odoo'] },
        name: { type: 'string' },
        description: { type: 'string' },
        subject: { type: 'string' },
        body: { type: 'string' },
        variables: { type: 'array', items: { type: 'string' } },
        dogmatic_rule: { type: 'string' },
      },
      required: ['id', 'domain', 'name', 'subject', 'body'],
    },
  },
];

export async function handleEnterpriseSubmenu(name: string, args: any): Promise<any> {
  switch (name) {
    case 'enterprise_reconcile_odoo':
      return chiefEnterpriseOfficer.executeDirective({
        action: 'reconcile_odoo',
        invoiceId: args.invoice_id,
        partnerId: args.partner_id,
      });
    case 'enterprise_outlook_reply':
      return chiefEnterpriseOfficer.executeDirective({
        action: 'reply_outlook',
        subjectSearch: args.subject_search,
        senderSearch: args.sender_search,
        replyText: args.reply_text,
      });
    case 'enterprise_sync_docs':
      return chiefEnterpriseOfficer.executeDirective({ action: 'sync_docs' });
    case 'enterprise_template_list':
      return chiefEnterpriseOfficer.executeDirective({
        action: 'list_templates',
        templateDomain: args.domain,
      });
    case 'enterprise_template_render':
      return chiefEnterpriseOfficer.executeDirective({
        action: 'render_template',
        templateId: args.template_id,
        variables: args.variables,
      });
    case 'enterprise_template_save':
      return chiefEnterpriseOfficer.executeDirective({
        action: 'save_template',
        templateData: {
          id: args.id,
          domain: args.domain,
          name: args.name,
          description: args.description,
          subject: args.subject,
          body: args.body,
          variables: args.variables,
          dogmaticRule: args.dogmatic_rule,
        },
      });
    default:
      return null;
  }
}
