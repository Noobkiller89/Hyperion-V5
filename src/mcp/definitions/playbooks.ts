// Tool schemas: playbooks. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [
  {
    name: 'omni_button_press',
    description:
      'Push-Button Automation ("Como aplastar botones"). Executes a pre-compiled, deterministic macro with zero exploratory tokens and sub-250ms latency.',
    inputSchema: {
      type: 'object',
      properties: {
        button: { type: 'string', description: 'Name of the tactical button' },
        params: { type: 'object', description: 'Optional parameters' },
      },
      required: ['button'],
    },
  },
  {
    name: 'omni_button_list',
    description: 'Lists all available tactical buttons in the Playbook Engine palette.',
    inputSchema: { type: 'object', properties: {} },
  },
];

export const phase4: any[] = [
  {
    name: 'omni_button_press',
    description: 'Push-Button 0-Token execution: executes a precompiled deterministic macro with zero exploratory tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        button: { type: 'string', description: 'Name of the tactical button / macro' },
        params: { type: 'object' },
      },
      required: ['button'],
    },
  },
  {
    name: 'omni_playbook_compile',
    description:
      'Autonomous Playbook Synthesizer: compiles an action trace into a permanent TypeScript macro in .hyperion/learned_skills/playbooks/.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile', 'trinity'] },
        steps: { type: 'array', items: { type: 'object' } },
      },
      required: ['name', 'description', 'surface', 'steps'],
    },
  },
  {
    name: 'omni_playbook_list',
    description: 'Lists all available tactical playbooks and buttons with metadata and execution counts.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_playbook_run',
    description:
      'Executes an autonomous tactical playbook with parameter injection, 0 exploratory tokens, and self-healing Delta Repair fallback.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the playbook (e.g. odoo_monthly_statement, whatsapp_dispatch_receipt)' },
        params: { type: 'object', description: 'Dynamic parameters to inject into the playbook' },
        autoRepair: { type: 'boolean', description: 'Enable automated self-healing hot-patching on error (default: true)' },
        timeoutMs: { type: 'number', description: 'Max execution time in ms (default: 15000)' },
      },
      required: ['name'],
    },
  },
  {
    name: 'omni_playbook_repair',
    description: 'Diagnoses execution failure on a playbook and applies a surgical hot-patch (<500 tokens) with atomic backup.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the playbook to repair' },
        error: { type: 'string', description: 'Error message or stack trace' },
        context: { type: 'object', description: 'Repair context (expectedTarget, actualTarget, surface)' },
      },
      required: ['name', 'error'],
    },
  },
  {
    name: 'omni_playbook_metrics',
    description: 'Retrieves runtime metrics including aggregate token savings, execution counts, and repair history.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_playbook_rollback',
    description: 'Rolls back a playbook to its previous backup version (.bak).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the playbook to rollback' },
      },
      required: ['name'],
    },
  },
];

export const menu: any[] = [
  {
    name: 'omni_button_press',
    description: 'Push-Button 0-Token execution: executes a precompiled deterministic macro with zero exploratory tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        button: { type: 'string' },
        params: { type: 'object' },
      },
      required: ['button'],
    },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
