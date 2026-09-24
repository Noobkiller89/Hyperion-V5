// Tool schemas: enterprise. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [];

export const phase4: any[] = [
  {
    name: 'outlook_reply_in_thread',
    description:
      'Responds to email in existing thread (.Reply/.ReplyAll), strictly respecting Rules 12 & 13 (no .Save before .Send, zero outbox retention).',
    inputSchema: {
      type: 'object',
      properties: {
        subject_search: { type: 'string' },
        sender_search: { type: 'string' },
        reply_text: { type: 'string' },
        attachments: { type: 'array', items: { type: 'string' } },
        reply_all: { type: 'boolean' },
      },
      required: ['subject_search', 'reply_text'],
    },
  },
  {
    name: 'outlook_search_inbox',
    description: 'Searches recent emails in Outlook Desktop Inbox via COM API.',
    inputSchema: {
      type: 'object',
      properties: {
        subject_query: { type: 'string' },
        sender_query: { type: 'string' },
        limit: { type: 'number' },
      },
    },
  },
  {
    name: 'odoo_search_read',
    description: 'Executes search_read on Odoo 18 ERP via authenticated JSON-RPC.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        domain: { type: 'array' },
        fields: { type: 'array', items: { type: 'string' } },
        limit: { type: 'number' },
      },
      required: ['model'],
    },
  },
  {
    name: 'odoo_get_partner',
    description: 'Gets partner details and balance from Odoo 18 ERP by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        partner_id: { type: 'number' },
      },
      required: ['partner_id'],
    },
  },
  {
    name: 'odoo_get_invoices',
    description: 'Retrieves invoices from Odoo 18 for a partner or state.',
    inputSchema: {
      type: 'object',
      properties: {
        partner_id: { type: 'number' },
        state: { type: 'string' },
      },
    },
  },
  {
    name: 'vault_save_asset',
    description: 'Saves file into .hyperion/vault/ (vouchers, images, templates, docs) with metadata tags.',
    inputSchema: {
      type: 'object',
      properties: {
        source_path: { type: 'string' },
        category: { type: 'string', enum: ['mails', 'images', 'vouchers', 'templates', 'docs', 'other'] },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['source_path', 'category'],
    },
  },
  {
    name: 'vault_list_assets',
    description: 'Lists stored assets in .hyperion/vault/ filtered by category or tag.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        tag: { type: 'string' },
      },
    },
  },
  {
    name: 'workflow_record_event',
    description: 'Logs user/agent workflow action into persistent journal (.hyperion/workflows/).',
    inputSchema: {
      type: 'object',
      properties: {
        area: { type: 'string', enum: ['MAILS', 'ERP_ODOO', 'GAMES_BRIDGE', 'TERMINAL', 'WEB', 'DESKTOP', 'SYSTEM'] },
        action: { type: 'string' },
        summary: { type: 'string' },
        outcome: { type: 'string', enum: ['SUCCESS', 'FAILED', 'MUTATED'] },
      },
      required: ['area', 'action', 'summary', 'outcome'],
    },
  },
  {
    name: 'omni_sync_auth',
    description: 'Cross-surface 2FA listener: extracts bank/SMS OTP code from Android notification and auto-types it into Chrome.',
    inputSchema: {
      type: 'object',
      properties: {
        timeout_seconds: { type: 'number', default: 25 },
      },
    },
  },
  {
    name: 'template_list',
    description: 'Lists email templates stored in vault for Outlook or Odoo with variable requirements.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', enum: ['outlook', 'odoo'], description: 'Filter by domain' },
      },
    },
  },
  {
    name: 'template_render',
    description: 'Renders an email template injecting dynamic variables with validation.',
    inputSchema: {
      type: 'object',
      properties: {
        template_id: { type: 'string', description: 'Template ID (e.g. "vendor_cancellation", "monthly_statement")' },
        variables: { type: 'object', description: 'Key-value dictionary of variables' },
      },
      required: ['template_id'],
    },
  },
  {
    name: 'template_save',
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

export const menu: any[] = [
  {
    name: 'omni_sync_auth',
    description: 'Cross-surface 2FA listener: extracts bank/SMS OTP code from Android notification and auto-types it into Chrome.',
    inputSchema: {
      type: 'object',
      properties: { timeout_seconds: { type: 'number', default: 25 } },
    },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
