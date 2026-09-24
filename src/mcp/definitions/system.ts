// Tool schemas: system. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [
  {
    name: 'omni_suggest',
    description:
      'START HERE when unsure which tool to use. Give the task in plain words (Spanish or English) and get the 3 best tools with a ready-to-fill call and why. Deterministic, costs almost no tokens.',
    inputSchema: {
      type: 'object',
      properties: { task: { type: 'string', description: 'What you need to do, in a sentence.' } },
      required: ['task'],
    },
  },
  {
    name: 'hyperion_status',
    description: 'Get live connection health and status of Chrome CDP, Win32 Desktop Bridge, and Android Mobile (Trinity Engine).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'hyperion_doctor',
    description:
      'Audits all system dependencies (Node packages, Python packages, ADB platform-tools, Playwright, live ports) and returns actionable fix instructions.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_env_get',
    description:
      'Retrieves the complete preconfigured host environment profile (OS, resolution, DPI, virtual desktops, active ports, Python venv, and markdown representation).',
    inputSchema: {
      type: 'object',
      properties: {
        refresh: { type: 'boolean', description: 'Force a live hardware/network re-probe' },
      },
    },
  },
  {
    name: 'omni_env_save',
    description: 'Saves the active environment profile as a named preset (e.g., "office_pc") for fast auto-recall.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name identifier for the preset' },
      },
      required: ['name'],
    },
  },
  {
    name: 'omni_env_list',
    description: 'Lists all available saved host environment presets in .hyperion/learned_skills/environments/.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_history_discover',
    description:
      'Checks which AI coding tools have real conversation history on this machine (Claude Code, Codex CLI, Cursor CLI, opencode CLI, Antigravity IDE) and where.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_history_list',
    description: "Lists recent conversation/session files for one AI tool's real history on disk, newest first.",
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', enum: ['claude_code', 'codex_cli', 'cursor_cli', 'opencode_cli', 'antigravity'] },
        limit: { type: 'number', description: 'Max sessions to list (default 20)' },
      },
      required: [],
    },
  },
  {
    name: 'omni_history_read',
    description: 'Reads and extracts messages from one specific past conversation session file (from omni_history_list).',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', enum: ['claude_code', 'codex_cli', 'cursor_cli', 'opencode_cli', 'antigravity'] },
        file_path: { type: 'string', description: 'Exact filePath from omni_history_list' },
      },
      required: ['source', 'file_path'],
    },
  },
  {
    name: 'omni_set_ports',
    description:
      'Dynamically configure and hot-reconnect ports for Chrome CDP, Win32 Desktop Bridge, Android ADB, or Mission Control UI without restarting, syncing live to host profile.',
    inputSchema: {
      type: 'object',
      properties: {
        chrome_port: { type: 'number', description: 'Port for Chrome CDP (see hyperion_status for the live value)' },
        bridge_port: { type: 'number', description: 'Port for Win32 Desktop Bridge (see hyperion_status for the live value)' },
        android_target: { type: 'string', description: 'ADB port or wireless target (e.g., "192.168.137.175:41443")' },
        ui_port: { type: 'number', description: 'Port for Mission Control Web UI' },
        ports: {
          type: 'object',
          description:
            'Any surface -> port, e.g. {"virtual_chrome":9950,"terminal_admin":9951}. Valid surfaces: mission_control, backend_core, master_orchestrator, desktop_bridge, desktop_bridge_virtual, chrome_cdp, virtual_chrome, terminal_admin, cli_bridge, android_adb, android_adb_daemon, sse.',
        },
      },
    },
  },
  {
    name: 'omni_compress_state',
    description: 'Compresses bloated DOM element arrays down to a semantic, minimal representation saving 90%+ of LLM context tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        elements: { type: 'array', items: { type: 'object' } },
      },
      required: ['elements'],
    },
  },
];

export const phase4: any[] = [
  {
    name: 'omni_pilot_start',
    description:
      'Launches the Trinity Mission Control Pilot Web UI (dynamic frontend port, see hyperion_status) with 3 live surface monitors, per-agent token meters and per-agent consoles.',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Custom port override (default: the allocated mission_control port)' },
      },
    },
  },
  {
    name: 'omni_pilot_status',
    description: 'Returns the status, URL, and active port of the Trinity Mission Control Pilot UI.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_pilot_stop',
    description: 'Cleanly stops the Trinity Mission Control Pilot Web UI.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_transfer_file',
    description: 'Bidirectional file bridge between Android (/sdcard/...) and Windows host PC.',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['mobile_to_pc', 'pc_to_mobile'] },
        source_path: { type: 'string' },
        dest_path: { type: 'string' },
      },
      required: ['direction', 'source_path', 'dest_path'],
    },
  },
  {
    name: 'omni_compress_state',
    description: 'Token Economizer: compresses bloated DOM/screen element trees by 90%+ into compact semantic representations.',
    inputSchema: {
      type: 'object',
      properties: {
        elements: { type: 'array' },
      },
      required: ['elements'],
    },
  },
  {
    name: 'omni_credential_set',
    description:
      'Sets or dynamically rotates credentials in memory and encrypted vault (Odoo, WhatsApp, Gemini, etc.) with hot propagation.',
    inputSchema: {
      type: 'object',
      properties: {
        service: { type: 'string', description: 'Target service (e.g. odoo, gemini, whatsapp, outlook)' },
        key: { type: 'string', description: 'Credential key (e.g. password, apikey, db, token, url)' },
        value: { type: 'string', description: 'Secret credential value' },
        persist: { type: 'boolean', description: 'Persist into encrypted AES-256-GCM vault (default: true)' },
        description: { type: 'string', description: 'Human-readable description/note' },
      },
      required: ['service', 'key', 'value'],
    },
  },
  {
    name: 'omni_credential_get',
    description: 'Retrieves a dynamic credential (masked by default to preserve stdio purity, or raw for internal execution).',
    inputSchema: {
      type: 'object',
      properties: {
        service: { type: 'string' },
        key: { type: 'string' },
        raw: { type: 'boolean', description: 'Set true to return raw value, false for masked (default: false)' },
      },
      required: ['service', 'key'],
    },
  },
  {
    name: 'omni_credential_list',
    description: 'Lists all available dynamic credentials across services with values safely masked.',
    inputSchema: { type: 'object', properties: {} },
  },
];

export const menu: any[] = [
  {
    name: 'omni_orchestrate_goal',
    description:
      'Supreme Orchestrator: Dispatches complex macro goals across Web, Desktop, Mobile, and Enterprise subchiefs in <250 tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: 'Macro goal statement (e.g. "Reconcile WhatsApp voucher with Odoo invoice")' },
        context: { type: 'object' },
      },
      required: ['goal'],
    },
  },
  {
    name: 'omni_subchief_invoke',
    description: 'Invokes a specific Domain Subchief (web, desktop, mobile, enterprise) with an autonomous action directive.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: {
          type: 'string',
          enum: ['web', 'desktop', 'mobile', 'enterprise'],
          description:
            'Target subchief domain: "web" (ChiefWebOfficer), "desktop" (ChiefDesktopOfficer), "mobile" (ChiefMobileOfficer), "enterprise" (ChiefEnterpriseOfficer).',
        },
        directive: {
          type: 'object',
          description:
            'Domain action directive. Directives by domain:\n' +
            '• web: "ensure_overlay", "purge_layers", "click_badge" {badge_id}, "whatsapp_send" {recipient, message, voucher_path?}, "gmail_send" {to, subject, body, attachment_path?}, "gemini_prompt" {prompt}, "virtual_chrome_launch" {port?, urls?}, "virtual_chrome_eval" {script}, "virtual_chrome_status", "virtual_chrome_scrape" {url, selector?}\n' +
            '• desktop: "switch_desktop" {desktopId}, "partition_windows" {layout:"split"|"quad"|"cascade"}, "press_key" {key}, "type_text" {text}, "clean_processes", "admin_terminal" {command}, "uia_inspect" {window_title?}\n' +
            '• mobile: "mask_shield" {enableMask:boolean, targetDevice?}, "wake_unlock" {targetDevice?}, "tap" {x, y}, "swipe" {startX, startY, endX, endY, durationMs?}, "pull_voucher" {targetDevice?}, "sniff_otp" {timeoutMs?}\n' +
            '• enterprise: "reconcile_odoo" {partner_id, voucher_id?, invoice_ids?}, "query_invoices" {partner_id?, state?}, "reply_outlook" {conversation_id, body, reply_all?}, "save_asset" {asset_type, file_path, metadata?}, "sync_docs" {doc_id, content}, "calibrate_star_receipt" {printer_ip_or_name?}, "validate_receipt_spec" {html_content}',
          properties: {
            action: { type: 'string', description: 'Action name supported by the target subchief' },
          },
          required: ['action'],
        },
      },
      required: ['domain', 'directive'],
    },
  },
  {
    name: 'omni_tools_catalog',
    description:
      'Instant Discovery & Catalog: Lists and searches all 140+ Hyperion V5 tools, subchief directives, playbooks, and domains. Use this whenever you want to discover available tools and capabilities.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: {
          type: 'string',
          enum: ['all', 'tier1_macro', 'web', 'desktop', 'mobile', 'enterprise', 'terminal', 'playbooks', 'system'],
          default: 'all',
          description: 'Filter tools by functional domain. Default is "all".',
        },
        query: {
          type: 'string',
          description:
            'Optional search keyword or regex to filter tool names and descriptions (e.g. "odoo", "whatsapp", "star", "overlay", "desktop", "terminal").',
        },
        include_schemas: {
          type: 'boolean',
          default: false,
          description: 'If true, includes full JSON input schemas. Default false provides compact parameter list to save tokens.',
        },
      },
    },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
