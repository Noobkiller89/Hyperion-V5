import { codeFileSystem } from '../code/CodeFileSystem.js';
import { gitSuperpowers } from '../code/GitSuperpowers.js';
import { runtimeToolchain } from '../code/RuntimeToolchain.js';
import { interactiveTerminalSession } from '../terminal/InteractiveTerminalSession.js';
import { persistentReplEngine } from '../terminal/PersistentReplEngine.js';
import { cliAgentRunner } from '../terminal/CliAgentRunner.js';
import { pyAutoGuiEngine } from '../desktop/PyAutoGuiEngine.js';
import { gamesSuperbridge } from '../games/GamesSuperbridge.js';
import { cdpNativeTools } from '../browser/CdpNativeTools.js';
import { outlookSuperpowers } from '../enterprise/OutlookSuperpowers.js';
import { odooSuperpowers } from '../enterprise/OdooSuperpowers.js';
import { aeraSystemBridge } from '../enterprise/AeraSystemBridge.js';
import { assetVaultManager } from '../workflow/AssetVaultManager.js';
import { workflowArchiver } from '../workflow/WorkflowArchiver.js';
import { workflowDocSync } from '../workflow/WorkflowDocSync.js';
import { semanticVectorVisionEngine } from '../vision/SemanticVectorVisionEngine.js';

export const PHASE4_TOOLS: any[] = [
  // --- PILAR 1: CÓDIGO Y GIT ---
  {
    name: 'code_view_file',
    description: 'Reads local file with 1-indexed line numbering, line range [startLine..endLine], and byte offsets.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        start_line: { type: 'number' },
        end_line: { type: 'number' },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'code_write_file',
    description: 'Writes content to a file, creating parent directories automatically.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        content: { type: 'string' },
        overwrite: { type: 'boolean' },
      },
      required: ['file_path', 'content'],
    },
  },
  {
    name: 'code_edit_file',
    description: 'Surgical search-and-replace edit on file content with target block matching.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        target_content: { type: 'string' },
        replacement_content: { type: 'string' },
        allow_multiple: { type: 'boolean' },
      },
      required: ['file_path', 'target_content', 'replacement_content'],
    },
  },
  {
    name: 'code_grep_search',
    description: 'Fast regex or literal search across files in a directory or file.',
    inputSchema: {
      type: 'object',
      properties: {
        search_path: { type: 'string' },
        query: { type: 'string' },
        is_regex: { type: 'boolean' },
        case_insensitive: { type: 'boolean' },
      },
      required: ['search_path', 'query'],
    },
  },
  {
    name: 'code_list_dir',
    description: 'Lists directory contents with file sizes and child directory counts.',
    inputSchema: {
      type: 'object',
      properties: {
        dir_path: { type: 'string' },
      },
      required: ['dir_path'],
    },
  },
  {
    name: 'git_ops',
    description: 'Executes atomic Git operations (status, diff, log, commit).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'diff', 'log', 'commit'] },
        message: { type: 'string', description: 'Commit message (for commit)' },
        staged: { type: 'boolean', description: 'Diff staged files (for diff)' },
        count: { type: 'number', description: 'Number of commits (for log)' },
        cwd: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'toolchain_run',
    description: 'Executes package manager / toolchain commands (uv, npm, pip, cargo, python, node, docker).',
    inputSchema: {
      type: 'object',
      properties: {
        tool: { type: 'string' },
        args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' },
      },
      required: ['tool', 'args'],
    },
  },

  // --- PILAR 2: TERMINAL PTY & AGENTES CLI ---
  {
    name: 'terminal_interactive_start',
    description: 'Spawns a persistent interactive TTY session (for OpenCode, Aider, REPLs, shells).',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string' },
        cwd: { type: 'string' },
      },
      required: ['command'],
    },
  },
  {
    name: 'terminal_interactive_send',
    description: 'Sends command to an interactive session and waits for a prompt regex match.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: { type: 'string' },
        input: { type: 'string' },
        prompt_regex: { type: 'string' },
        timeout_ms: { type: 'number' },
      },
      required: ['session_id', 'input'],
    },
  },
  {
    name: 'terminal_interactive_signal',
    description: 'Sends control signals to an interactive session: CTRL_C, EOF, ESCAPE, ENTER.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: { type: 'string' },
        signal: { type: 'string', enum: ['CTRL_C', 'EOF', 'ESCAPE', 'ENTER'] },
      },
      required: ['session_id', 'signal'],
    },
  },
  {
    name: 'terminal_repl_eval',
    description: 'Evaluates stateful code in persistent Python, Node.js, or PowerShell REPL keeping variables across turns.',
    inputSchema: {
      type: 'object',
      properties: {
        language: { type: 'string', enum: ['python', 'node', 'powershell'] },
        code: { type: 'string' },
      },
      required: ['language', 'code'],
    },
  },
  {
    name: 'terminal_cli_run',
    description: 'Runs specialized CLI coding agents (OpenCode, Aider, Claude Code, GH CLI) with injected API keys.',
    inputSchema: {
      type: 'object',
      properties: {
        agent: { type: 'string', enum: ['opencode', 'aider', 'claude', 'gh'] },
        args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' },
      },
      required: ['agent', 'args'],
    },
  },

  // --- PILAR 3: WINDOWS PYAUTOGUI & GAMES SUPERBRIDGE ---
  {
    name: 'desktop_mouse_move',
    description: 'Smooth human-like Bezier mouse movement to (X, Y) physical coordinates with customizable duration.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        duration: { type: 'number', description: 'Duration in seconds (e.g. 0.25)' },
        smooth: { type: 'boolean' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'desktop_mouse_click',
    description: 'Simulates physical mouse clicks (left, right, middle, double, triple) with realistic intervals.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
        clicks: { type: 'number' },
      },
    },
  },
  {
    name: 'desktop_mouse_drag',
    description: 'Smoothly drags mouse from (fromX, fromY) to (toX, toY).',
    inputSchema: {
      type: 'object',
      properties: {
        from_x: { type: 'number' },
        from_y: { type: 'number' },
        to_x: { type: 'number' },
        to_y: { type: 'number' },
        duration: { type: 'number' },
      },
      required: ['to_x', 'to_y'],
    },
  },
  {
    name: 'desktop_mouse_scroll',
    description: 'Scrolls mouse wheel by N clicks at optional coordinates.',
    inputSchema: {
      type: 'object',
      properties: {
        clicks: { type: 'number' },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['clicks'],
    },
  },
  {
    name: 'desktop_mouse_pos',
    description: 'Gets current cursor position on Windows desktop.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'desktop_keyboard_type',
    description: 'Types text into active Windows window with stochastic human delay.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        interval: { type: 'number' },
      },
      required: ['text'],
    },
  },
  {
    name: 'desktop_keyboard_hotkey',
    description: 'Sends keyboard hotkey combination (e.g. ["ctrl", "c"], ["alt", "tab"]).',
    inputSchema: {
      type: 'object',
      properties: {
        keys: { type: 'array', items: { type: 'string' } },
      },
      required: ['keys'],
    },
  },
  {
    name: 'desktop_locate_image',
    description: 'OpenCV Template Matching (PyAutoGUI style): finds an image/button template on screen.',
    inputSchema: {
      type: 'object',
      properties: {
        template_path: { type: 'string' },
        confidence: { type: 'number', description: 'Matching threshold (0.0 to 1.0, default 0.8)' },
      },
      required: ['template_path'],
    },
  },
  {
    name: 'desktop_pixel_color',
    description: 'Gets RGB and HEX color of a screen pixel at (x, y).',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'desktop_screenshot_fast',
    description: 'Fast MSS framebuffer desktop capture in sub-15ms returning base64 PNG.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'desktop_window_control',
    description: 'Controls native Windows windows: minimize, maximize, restore, close, focus by HWND.',
    inputSchema: {
      type: 'object',
      properties: {
        hwnd: { type: 'number' },
        subaction: { type: 'string', enum: ['minimize', 'maximize', 'restore', 'close', 'focus'] },
      },
      required: ['hwnd', 'subaction'],
    },
  },
  {
    name: 'games_bridge_action',
    description: 'Interacts with Port 9000 Desktop Bridge for live games control: status, windows, press, click, screenshot, launch, kill.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'windows', 'press', 'click', 'screenshot', 'launch', 'kill', 'focus', 'switch_desktop'] },
        params: { type: 'object' },
      },
      required: ['action'],
    },
  },
  {
    name: 'games_catalog',
    description: 'Lists all games in Erick Games Vault with their paths and status.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'games_launch',
    description: 'Launches a game from Erick Games Vault via JUGAR.bat with single-instance mutex.',
    inputSchema: {
      type: 'object',
      properties: {
        game_folder: { type: 'string' },
      },
      required: ['game_folder'],
    },
  },
  {
    name: 'gta_mixed_audit',
    description: 'Diagnostic of GTA Mixed: LAA flag, Fastman92 limits, WindowedMode.ini, gta_sa.set, and bridge status.',
    inputSchema: {
      type: 'object',
      properties: {
        folder_name: { type: 'string' },
      },
    },
  },
  {
    name: 'gta_mixed_apply_fixes',
    description: 'Applies verified calibration fixes to GTA Mixed (Memory=1024MB, error_reporting=0, WindowedMode 1024x768).',
    inputSchema: {
      type: 'object',
      properties: {
        folder_name: { type: 'string' },
        memory_available: { type: 'number' },
      },
    },
  },
  {
    name: 'gta_mixed_patch_binary',
    description: 'Applies byte-level micro-patches to gta_sa.exe (vinewood_menu_nop, directshow_null_check, add_damage_atomic_nop).',
    inputSchema: {
      type: 'object',
      properties: {
        patch_name: { type: 'string', enum: ['vinewood_menu_nop', 'directshow_null_check', 'add_damage_atomic_nop', 'all'] },
        folder_name: { type: 'string' },
      },
      required: ['patch_name'],
    },
  },

  // --- PILAR 4: CHROME CORE V2 + HYPERION LEGACY CDP ---
  {
    name: 'browser_navigate',
    description: 'Navigates Chrome to a URL with beforeunload neutralization.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string' },
        timeout_ms: { type: 'number' },
      },
      required: ['url'],
    },
  },
  {
    name: 'browser_get_url',
    description: 'Gets current URL and document title from active Chrome tab.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'browser_reload',
    description: 'Reloads current browser tab.',
    inputSchema: {
      type: 'object',
      properties: {
        ignore_cache: { type: 'boolean' },
      },
    },
  },
  {
    name: 'browser_click',
    description: 'Biomechanical 3-phase physical click (mouseMoved -> mousePressed -> mouseReleased).',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'browser_type',
    description: 'Human-like stochastic typing in browser input elements.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        selector: { type: 'string' },
        clear_first: { type: 'boolean' },
      },
      required: ['text'],
    },
  },
  {
    name: 'browser_screenshot',
    description: 'Captures base64 screenshot from browser (viewport or fullPage).',
    inputSchema: {
      type: 'object',
      properties: {
        full_page: { type: 'boolean' },
        format: { type: 'string', enum: ['png', 'jpeg', 'webp'] },
      },
    },
  },
  {
    name: 'browser_get_text',
    description: 'Extracts innerText from a selector or the entire page body.',
    inputSchema: {
      type: 'object',
      properties: {
        selector: { type: 'string' },
      },
    },
  },
  {
    name: 'browser_evaluate',
    description: 'Evaluates arbitrary JavaScript in the browser context.',
    inputSchema: {
      type: 'object',
      properties: {
        expression: { type: 'string' },
      },
      required: ['expression'],
    },
  },
  {
    name: 'browser_pdf_export',
    description: 'Exports active page as PDF base64 via CDP.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'browser_extract',
    description: 'Hyperion Legacy extract: structured extraction of tables or forms from DOM.',
    inputSchema: {
      type: 'object',
      properties: {
        target_type: { type: 'string', enum: ['tables', 'forms', 'text'] },
      },
    },
  },
  {
    name: 'browser_upload_file',
    description: 'Zero-Popup file upload: injects file path without triggering Windows Explorer dialog.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        selector: { type: 'string' },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'browser_emulate_device',
    description: 'Emulates mobile/tablet screen dimensions, device scale factor, and user-agent.',
    inputSchema: {
      type: 'object',
      properties: {
        width: { type: 'number' },
        height: { type: 'number' },
        mobile: { type: 'boolean' },
        user_agent: { type: 'string' },
      },
      required: ['width', 'height'],
    },
  },
  {
    name: 'browser_vision_start',
    description: 'Hyperion Legacy vision-start: begins live Screencast frame streaming via CDP.',
    inputSchema: {
      type: 'object',
      properties: {
        format: { type: 'string', enum: ['jpeg', 'png'] },
        quality: { type: 'number' },
      },
    },
  },
  {
    name: 'browser_vision_stop',
    description: 'Hyperion Legacy vision-stop: stops live Screencast streaming.',
    inputSchema: { type: 'object', properties: {} },
  },

  // --- PILAR 5: B2B WEB AUTOMATION ---
  {
    name: 'b2b_whatsapp_send',
    description: 'Sends WhatsApp Web message with typing cadence, optional attachment, and double-check (✓✓) verification.',
    inputSchema: {
      type: 'object',
      properties: {
        recipient: { type: 'string' },
        message: { type: 'string' },
        attachment_path: { type: 'string' },
      },
      required: ['recipient', 'message'],
    },
  },
  {
    name: 'b2b_gemini_prompt',
    description: 'Injects prompt into Google Gemini Web UI and scrapes clean response markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'b2b_social_post',
    description: 'Automates social media publishing for Facebook, Instagram, or TikTok Studio.',
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['facebook', 'instagram', 'tiktok'] },
        caption: { type: 'string' },
        media_path: { type: 'string' },
      },
      required: ['platform', 'caption'],
    },
  },
  {
    name: 'b2b_gmail_send',
    description: 'Dispatches email via Gmail Web in foreground with zero queue retention (Rule 15 fallback).',
    inputSchema: {
      type: 'object',
      properties: {
        recipient: { type: 'string' },
        subject: { type: 'string' },
        body: { type: 'string' },
        attachment_path: { type: 'string' },
      },
      required: ['recipient', 'subject', 'body'],
    },
  },
  {
    name: 'desktop_vision_locate_all',
    description: 'OpenCV Template Matching: locates all occurrences of a UI template or icon across the desktop.',
    inputSchema: {
      type: 'object',
      properties: {
        template_path: { type: 'string' },
        confidence: { type: 'number' },
      },
      required: ['template_path'],
    },
  },
  {
    name: 'desktop_bridge_call',
    description: 'REST call to Port 9000 Desktop Bridge (status, click, move, type, switch_desktop) with automated PyAutoGUI fallback.',
    inputSchema: {
      type: 'object',
      properties: {
        method: { type: 'string', enum: ['status', 'click', 'move', 'type', 'switch_desktop'] },
        x: { type: 'number' },
        y: { type: 'number' },
        text: { type: 'string' },
        desktop_id: { type: 'number' },
      },
      required: ['method'],
    },
  },

  // --- PILAR 6: ENTERPRISE WORKFLOW, OUTLOOK, ODOO & ASSET VAULT ---
  {
    name: 'outlook_reply_in_thread',
    description: 'Responds to email in existing thread (.Reply/.ReplyAll), strictly respecting Rules 12 & 13 (no .Save before .Send, zero outbox retention).',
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
    name: 'outlook_cancel_netlife',
    description: 'Dispatches official Netlife cancellation email formatted to evbravo@netlife.net.ec with mandatory CCs (Rule 11).',
    inputSchema: {
      type: 'object',
      properties: {
        login: { type: 'string' },
        titular_name: { type: 'string' },
      },
      required: ['login', 'titular_name'],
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
    name: 'aera_system_status',
    description: 'Checks status of AERA SYSTEM backend on port 3001.',
    inputSchema: { type: 'object', properties: {} },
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
    name: 'workflow_sync_docs',
    description: 'Autonomous synchronizer: updates WORKFLOW_USER_JOURNAL.md and synchronizes live section in user Master Prompt.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_pilot_start',
    description: 'Launches the Trinity Mission Control Pilot Web UI (port 9100+) with live 3-surface streaming, interactive badge clicks, and tactical button palette.',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Custom port override (default 9100)' },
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

  // --- PILAR 8: META-HERRAMIENTAS UNIVERSALES OMNI_* & CROSS-SURFACE ---
  {
    name: 'omni_see',
    description: 'Unified visual perception across Web, Desktop, Mobile, or composite split-view All.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile', 'all'], default: 'all' },
      },
    },
  },
  {
    name: 'omni_click',
    description: 'Unified clicking with intelligent heuristic routing (Manus badges [1..N], CSS selectors, Android IDs, or physical coordinates x,y).',
    inputSchema: {
      type: 'object',
      properties: {
        target: { description: 'Numeric badge ID (1..N), CSS selector, Android resource ID, or coordinate tuple "x,y"' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'] },
      },
      required: ['target'],
    },
  },
  {
    name: 'omni_type',
    description: 'Unified text typing across Web, Desktop, and Mobile with biomechanical stochastic intervals.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        selector: { type: 'string' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'], default: 'web' },
      },
      required: ['text'],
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
    description: 'Autonomous Playbook Synthesizer: compiles an action trace into a permanent TypeScript macro in .hyperion/learned_skills/playbooks/.',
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
    description: 'Lists all available tactical buttons in the PlaybookEngine palette.',
    inputSchema: { type: 'object', properties: {} },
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
    name: 'omni_b2b_whatsapp_voucher',
    description: 'Enterprise B2B: sends WhatsApp message and voucher PDF/image with double check (✓✓) verification.',
    inputSchema: {
      type: 'object',
      properties: {
        recipient: { type: 'string' },
        message: { type: 'string' },
        voucher_path: { type: 'string' },
      },
      required: ['recipient', 'message'],
    },
  },
  {
    name: 'omni_odoo_reconcile_invoice',
    description: 'Enterprise B2B: audits and executes strict 1:1 invoice reconciliation on Odoo 18 (Rule 9).',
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
    name: 'omni_star_receipt_audit',
    description: 'Audits thermal printer layout parameters for Star TSP100III FuturePRNT (Rule 17: 72mm x Receipt, feed 12mm, RUC 1791845986001).',
    inputSchema: {
      type: 'object',
      properties: {
        paper_size: { type: 'string' },
        cut_feed: { type: 'string' },
        ruc: { type: 'string' },
        is_single_job: { type: 'boolean' },
      },
    },
  },
  {
    name: 'omni_credential_set',
    description: 'Sets or dynamically rotates credentials in memory and encrypted vault (Odoo, WhatsApp, Gemini, Netlife, etc.) with hot propagation.',
    inputSchema: {
      type: 'object',
      properties: {
        service: { type: 'string', description: 'Target service (e.g. odoo, gemini, whatsapp, netlife, outlook)' },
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
  {
    name: 'vision_capture_vectorized',
    description: 'Captures a set-of-mark semantic vector snapshot (SOM-V) across Chrome, Win32 Desktop, or Android, converting controls to structured VectorElements with token economy calculation.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
        includeFoveatedThumbnail: { type: 'boolean', default: true },
      },
    },
  },
  {
    name: 'vision_capture_svg',
    description: 'Generates and exports an ultra-lightweight (<18KB) crisp SVG wireframe where texts are preserved as native <text> nodes and elements carry Manus badges, readable at any resolution.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
      },
    },
  },
  {
    name: 'vision_capture_roi',
    description: 'Dual-channel foveated vision capture: generates macro-overview thumbnail (512px) plus a 1:1 pixel-perfect lossless micro-crop of the specified Region of Interest (RoI).',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
        roi: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number' },
            height: { type: 'number' },
          },
          required: ['x', 'y', 'width', 'height'],
        },
      },
      required: ['roi'],
    },
  },
];

export async function handlePhase4ToolCall(name: string, args: any): Promise<any> {
  switch (name) {
    // --- PILAR 1: CÓDIGO Y GIT ---
    case 'code_view_file':
      return codeFileSystem.viewFile(args.file_path, args.start_line, args.end_line);
    case 'code_write_file':
      return codeFileSystem.writeFile(args.file_path, args.content, args.overwrite ?? true);
    case 'code_edit_file':
      return codeFileSystem.editFile(args.file_path, args.target_content, args.replacement_content, args.allow_multiple);
    case 'code_grep_search':
      return codeFileSystem.grepSearch(args.search_path, args.query, args.is_regex, args.case_insensitive);
    case 'code_list_dir':
      return codeFileSystem.listDir(args.dir_path);
    case 'git_ops': {
      if (args.action === 'status') return gitSuperpowers.getStatus(args.cwd);
      if (args.action === 'diff') return gitSuperpowers.getDiff(args.cwd, args.staged);
      if (args.action === 'log') return gitSuperpowers.getLog(args.count ?? 5, args.cwd);
      if (args.action === 'commit') return gitSuperpowers.commit(args.message || 'Auto commit', true, args.cwd);
      throw new Error(`Unknown git action: ${args.action}`);
    }
    case 'toolchain_run':
      return runtimeToolchain.runToolchain(args.tool, args.args || [], args.cwd);

    // --- PILAR 2: TERMINAL PTY & AGENTES CLI ---
    case 'terminal_interactive_start':
      return { session_id: interactiveTerminalSession.startSession(args.command, { cwd: args.cwd }) };
    case 'terminal_interactive_send':
      return interactiveTerminalSession.sendAndWaitForPrompt(args.session_id, args.input, args.prompt_regex, args.timeout_ms);
    case 'terminal_interactive_signal':
      return { success: interactiveTerminalSession.sendSignal(args.session_id, args.signal) };
    case 'terminal_repl_eval':
      return persistentReplEngine.evaluate(args.language, args.code);
    case 'terminal_cli_run': {
      if (args.agent === 'opencode') return cliAgentRunner.runOpenCode(args.args || [], { cwd: args.cwd });
      if (args.agent === 'aider') return cliAgentRunner.runAider(args.args || [], { cwd: args.cwd });
      if (args.agent === 'claude') return cliAgentRunner.runClaudeCode(args.args || [], { cwd: args.cwd });
      if (args.agent === 'gh') return cliAgentRunner.runGhCli(args.args || [], { cwd: args.cwd });
      throw new Error(`Unknown CLI agent: ${args.agent}`);
    }

    // --- PILAR 3: WINDOWS PYAUTOGUI & GAMES SUPERBRIDGE ---
    case 'desktop_mouse_move':
      return pyAutoGuiEngine.mouseMove(args.x, args.y, args.duration, args.smooth);
    case 'desktop_mouse_click':
      return { success: await pyAutoGuiEngine.mouseClick(args.x, args.y, args.button, args.clicks) };
    case 'desktop_mouse_drag':
      return { success: await pyAutoGuiEngine.mouseDrag(args.from_x, args.from_y, args.to_x, args.to_y, args.duration) };
    case 'desktop_mouse_scroll':
      return { success: await pyAutoGuiEngine.mouseScroll(args.clicks, args.x, args.y) };
    case 'desktop_mouse_pos':
      return pyAutoGuiEngine.getMousePosition();
    case 'desktop_keyboard_type':
      return { success: await pyAutoGuiEngine.keyboardType(args.text, args.interval) };
    case 'desktop_keyboard_hotkey':
      return { success: await pyAutoGuiEngine.keyboardHotkey(args.keys) };
    case 'desktop_locate_image':
      return pyAutoGuiEngine.locateImage(args.template_path, args.confidence);
    case 'desktop_pixel_color':
      return pyAutoGuiEngine.getPixelColor(args.x, args.y);
    case 'desktop_screenshot_fast':
      return pyAutoGuiEngine.screenshotFast();
    case 'desktop_window_control':
      return { success: await pyAutoGuiEngine.windowControl(args.hwnd, args.subaction) };
    case 'games_bridge_action':
      return gamesSuperbridge.executeBridgeAction(args.action, args.params);
    case 'games_catalog':
      return { games: gamesSuperbridge.listCatalog() };
    case 'games_launch':
      return gamesSuperbridge.launchGame(args.game_folder);
    case 'gta_mixed_audit':
      return gamesSuperbridge.auditGtaMixed(args.folder_name);
    case 'gta_mixed_apply_fixes':
      return gamesSuperbridge.applyGtaMixedFixes(args.folder_name, args.memory_available);
    case 'gta_mixed_patch_binary':
      return gamesSuperbridge.patchBinary(args.patch_name, args.folder_name);

    // --- PILAR 4: CHROME CORE V2 + HYPERION LEGACY CDP ---
    case 'browser_navigate':
      return cdpNativeTools.navigate(args.url, args.timeout_ms);
    case 'browser_get_url':
      return cdpNativeTools.getUrl();
    case 'browser_reload':
      return { success: await cdpNativeTools.reload(args.ignore_cache) };
    case 'browser_click':
      return { success: await cdpNativeTools.click(args.x, args.y, args.button) };
    case 'browser_type':
      return { success: await cdpNativeTools.type(args.text, args.selector, args.clear_first) };
    case 'browser_screenshot':
      return { base64: await cdpNativeTools.screenshot(args) };
    case 'browser_get_text':
      return { text: await cdpNativeTools.getText(args.selector) };
    case 'browser_evaluate':
      return { result: await cdpNativeTools.evaluate(args.expression) };
    case 'browser_pdf_export':
      return { pdf_base64: await cdpNativeTools.printToPdf() };
    case 'browser_extract':
      return cdpNativeTools.extract(args.target_type);
    case 'browser_upload_file':
      return { success: await cdpNativeTools.uploadFile(args.file_path, args.selector) };
    case 'browser_emulate_device':
      return { success: await cdpNativeTools.emulateDevice(args) };
    case 'browser_vision_start':
      return { success: await cdpNativeTools.visionStart(args.format, args.quality) };
    case 'browser_vision_stop':
      return { success: await cdpNativeTools.visionStop() };

    // --- PILAR 5: B2B WEB AUTOMATION ---
    case 'b2b_whatsapp_send':
      return cdpNativeTools.b2bWhatsApp(args.recipient, args.message, args.attachment_path);
    case 'b2b_gmail_send':
      return cdpNativeTools.b2bGmail(args.recipient, args.subject, args.body, args.attachment_path);
    case 'b2b_gemini_prompt':
      return cdpNativeTools.b2bGemini(args.prompt);
    case 'b2b_social_post':
      return cdpNativeTools.b2bSocial(args.platform, args.caption, args.media_path);
    case 'desktop_vision_locate_all': {
      const { desktopVisionEngine } = await import('../desktop/DesktopVisionEngine.js');
      return desktopVisionEngine.locateAllOnScreen(args.template_path, args.confidence);
    }
    case 'desktop_bridge_call': {
      const { desktopBridgeClient } = await import('../desktop/DesktopBridgeClient.js');
      if (args.method === 'status') return desktopBridgeClient.getStatus();
      if (args.method === 'click') return desktopBridgeClient.click(args.x, args.y);
      if (args.method === 'move') return desktopBridgeClient.moveTo(args.x, args.y);
      if (args.method === 'type') return desktopBridgeClient.typeText(args.text);
      if (args.method === 'switch_desktop') return desktopBridgeClient.switchDesktop(args.desktop_id);
      throw new Error(`Unknown bridge method: ${args.method}`);
    }

    // --- PILAR 6: ENTERPRISE WORKFLOW & VAULT ---
    case 'outlook_reply_in_thread':
      return outlookSuperpowers.replyInThread(args.subject_search, args.sender_search || '', args.reply_text, args.attachments, args.reply_all);
    case 'outlook_search_inbox':
      return outlookSuperpowers.searchInbox(args.subject_query, args.sender_query, args.limit);
    case 'outlook_cancel_netlife':
      return outlookSuperpowers.cancelNetlifeService(args.login, args.titular_name);
    case 'odoo_search_read':
      return odooSuperpowers.searchRead(args.model, args.domain || [], args.fields || [], args.limit);
    case 'odoo_get_partner':
      return odooSuperpowers.getPartner(args.partner_id);
    case 'odoo_get_invoices':
      return odooSuperpowers.getInvoices(args.partner_id, args.state);
    case 'aera_system_status':
      return aeraSystemBridge.getStatus();
    case 'vault_save_asset':
      return assetVaultManager.saveAsset(args.source_path, args.category, undefined, args.tags);
    case 'vault_list_assets':
      return { assets: assetVaultManager.listAssets(args.category, args.tag) };
    case 'workflow_record_event':
      return workflowArchiver.recordEvent(args);
    case 'workflow_sync_docs':
      return workflowDocSync.syncWorkflowDocumentation();

    // --- PILAR 7: TRINITY MISSION CONTROL PILOT UI ---
    case 'omni_pilot_start': {
      const { missionControlServer } = await import('../ui/MissionControlServer.js');
      const port = await missionControlServer.start(args.port);
      return { success: true, url: `http://localhost:${port}`, port };
    }
    case 'omni_pilot_status': {
      const { missionControlServer } = await import('../ui/MissionControlServer.js');
      return {
        running: missionControlServer.isServerRunning(),
        port: missionControlServer.getActivePort(),
        url: missionControlServer.isServerRunning() ? `http://localhost:${missionControlServer.getActivePort()}` : null,
      };
    }
    case 'omni_pilot_stop': {
      const { missionControlServer } = await import('../ui/MissionControlServer.js');
      await missionControlServer.stop();
      return { success: true, stopped: true };
    }

    // --- PILAR 8: META-HERRAMIENTAS UNIVERSALES OMNI_* & CROSS-SURFACE ---
    case 'omni_see': {
      const { surfaceRouter } = await import('../core/SurfaceRouter.js');
      return surfaceRouter.routeSee(args.surface);
    }
    case 'omni_click': {
      const { surfaceRouter } = await import('../core/SurfaceRouter.js');
      return surfaceRouter.routeClick(args.target, args.surface);
    }
    case 'omni_type': {
      const { surfaceRouter } = await import('../core/SurfaceRouter.js');
      return { success: await surfaceRouter.routeType(args.text, args.selector, args.surface) };
    }
    case 'omni_sync_auth': {
      const { crossSurfacePipeline } = await import('../core/CrossSurfacePipeline.js');
      return crossSurfacePipeline.syncAuthOtp(args.timeout_seconds);
    }
    case 'omni_transfer_file': {
      const { crossSurfacePipeline } = await import('../core/CrossSurfacePipeline.js');
      return crossSurfacePipeline.transferFile(args.direction, args.source_path, args.dest_path);
    }
    case 'omni_button_press': {
      const { playbookEngine } = await import('../core/PlaybookEngine.js');
      return playbookEngine.pressButton(args.button, args.params);
    }
    case 'omni_playbook_compile': {
      const { playbookSynthesizer } = await import('../core/PlaybookSynthesizer.js');
      return playbookSynthesizer.compilePlaybook(args);
    }
    case 'omni_playbook_list': {
      const { playbookEngine } = await import('../core/PlaybookEngine.js');
      return { buttons: playbookEngine.listButtons() };
    }
    case 'omni_compress_state': {
      const { TokenEconomizer } = await import('../core/TokenEconomizer.js');
      return TokenEconomizer.compressElements(args.elements);
    }
    case 'omni_b2b_whatsapp_voucher': {
      const { b2bEnterpriseEngine } = await import('../enterprise/B2bEnterpriseEngine.js');
      return b2bEnterpriseEngine.sendWhatsAppVoucher(args.recipient, args.message, args.voucher_path);
    }
    case 'omni_odoo_reconcile_invoice': {
      const { b2bEnterpriseEngine } = await import('../enterprise/B2bEnterpriseEngine.js');
      return b2bEnterpriseEngine.reconcileOdooSupplierInvoice(args.invoice_id, args.partner_id);
    }
    case 'omni_star_receipt_audit': {
      const { b2bEnterpriseEngine } = await import('../enterprise/B2bEnterpriseEngine.js');
      return b2bEnterpriseEngine.auditThermalReceiptSpecs(args);
    }
    case 'omni_credential_set': {
      const { dynamicCredentialManager } = await import('../core/DynamicCredentialManager.js');
      dynamicCredentialManager.setCredential(args.service, args.key, args.value, args.persist !== false, args.description);
      return { success: true, service: args.service, key: args.key, masked: dynamicCredentialManager.maskValue(args.value) };
    }
    case 'omni_credential_get': {
      const { dynamicCredentialManager } = await import('../core/DynamicCredentialManager.js');
      const val = dynamicCredentialManager.getCredential(args.service, args.key);
      if (args.raw === true) {
        return { success: Boolean(val), value: val };
      }
      return { success: Boolean(val), masked: val ? dynamicCredentialManager.maskValue(val) : null };
    }
    case 'omni_credential_list': {
      const { dynamicCredentialManager } = await import('../core/DynamicCredentialManager.js');
      return { credentials: dynamicCredentialManager.listMaskedCredentials() };
    }

    // --- PILAR 6: VECTORIZACIÓN SEMÁNTICA Y VISIÓN FOVEADA (SOM-V) ---
    case 'vision_capture_vectorized': {
      const { semanticVectorVisionEngine } = await import('../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.captureVectorized(args.surface || 'chrome', args.includeFoveatedThumbnail ?? true);
    }
    case 'vision_capture_svg': {
      const { semanticVectorVisionEngine } = await import('../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.exportSvg(args.surface || 'chrome');
    }
    case 'vision_capture_roi': {
      const { semanticVectorVisionEngine } = await import('../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.captureFoveated(args.surface || 'chrome', args.roi);
    }

    default:
      return null;
  }
}
