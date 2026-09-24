/**
 * 📂 McpMenuRegistry.ts
 * ============================================================================
 * 2-Tier Hierarchical MCP Menu & Tool Router for Hyperion V5.
 * 
 * - Tier 1: Main Menu (12 clean macro omni_* directives for Supreme Orchestrator).
 *   Saves >80% tokens per turn.
 * - Tier 2: Domain Submenus (invoked under demand for Web, Desktop, Mobile, Enterprise).
 * ============================================================================
 */

import { MAIN_MENU_DEFINITIONS } from './definitions/index.js';
import { findDataHandler } from './handlers/index.js';






import { WEB_SUBMENU_TOOLS, handleWebSubmenu } from './domains/web.submenu.js';
import { DESKTOP_SUBMENU_TOOLS, handleDesktopSubmenu } from './domains/desktop.submenu.js';
import { MOBILE_SUBMENU_TOOLS, handleMobileSubmenu } from './domains/mobile.submenu.js';
import { ENTERPRISE_SUBMENU_TOOLS, handleEnterpriseSubmenu } from './domains/enterprise.submenu.js';

import { playbookEngine } from '../core/PlaybookEngine.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';


export const MAIN_MENU_TOOLS = MAIN_MENU_DEFINITIONS;

export async function handleMainMenuToolCall(name: string, args: any): Promise<any> {
  const handler = await findDataHandler(name);
  if (handler) return handler(args, name);

  // Domain submenus (tier 2) are reached by name too.
  const webRes = await handleWebSubmenu(name, args);
  if (webRes !== null) return webRes;
  const deskRes = await handleDesktopSubmenu(name, args);
  if (deskRes !== null) return deskRes;
  const mobRes = await handleMobileSubmenu(name, args);
  if (mobRes !== null) return mobRes;
  const entRes = await handleEnterpriseSubmenu(name, args);
  if (entRes !== null) return entRes;
  return null;
}

/**
 * 📖 Comprehensive Tools Catalog & Discovery Provider
 */
export async function getToolsCatalog(
  domainFilter: string = 'all',
  query?: string,
  includeSchemas: boolean = false
) {
  const { PHASE4_TOOLS } = await import('./McpToolRegistry.js');

  // Static list of Core / System tools registered in src/index.ts
  const SYSTEM_CORE_TOOLS = [
    { name: 'hyperion_status', domain: 'system', description: 'Get live connection health and status of Chrome CDP, Win32 Desktop Bridge, and Android Mobile (Trinity Engine).' },
    { name: 'hyperion_doctor', domain: 'system', description: 'Audits all system dependencies (Node packages, Python packages, ADB platform-tools, Playwright, live ports) and returns actionable fix instructions.' },
    { name: 'omni_env_get', domain: 'system', description: 'Retrieves the complete preconfigured host environment profile (OS, resolution, DPI, virtual desktops, active ports, Python venv).' },
    { name: 'omni_env_save', domain: 'system', description: 'Saves the active environment profile as a named preset for fast auto-recall.' },
    { name: 'omni_env_list', domain: 'system', description: 'Lists all available saved host environment presets.' },
    { name: 'omni_set_ports', domain: 'system', description: 'Dynamically configure and hot-reconnect ports for Chrome CDP, Win32 Bridge, Android ADB, or UI (dynamic cascade, default base 9900).' },
    { name: 'omni_terminal_exec', domain: 'terminal', description: 'Executes arbitrary command via node child_process asynchronously with timeout and encoding.' },
    { name: 'omni_terminal_spawn', domain: 'terminal', description: 'Spawns long-running interactive process in background terminal session.' },
    { name: 'omni_terminal_logs', domain: 'terminal', description: 'Retrieves stdout/stderr buffer logs from a spawned background terminal process.' },
    { name: 'omni_terminal_kill', domain: 'terminal', description: 'Terminates a spawned terminal process tree cleanly.' },
    { name: 'omni_terminal_list', domain: 'terminal', description: 'Lists all active background terminal sessions.' },
    { name: 'omni_terminal_write', domain: 'terminal', description: 'Sends stdin input characters to an active spawned terminal session.' },
    { name: 'omni_overlay_inject', domain: 'web', description: 'Injects persistent Manus V5 DOM overlay into active Chrome tab with 10 semantic colors.' },
    { name: 'omni_overlay_get', domain: 'web', description: 'Returns structured list of interactive elements tagged by Manus overlay with IDs and coordinates.' },
    { name: 'omni_overlay_clear', domain: 'web', description: 'Removes Manus DOM overlay from active tab.' },
    { name: 'omni_overlay_click', domain: 'web', description: 'Clicks an element identified by its numeric Manus badge ID [sid].' },
    { name: 'omni_overlay_highlight', domain: 'web', description: 'Visually flashes a neon green bounding border on specified element badge ID.' },
    { name: 'omni_verify_mutation', domain: 'web', description: 'Anti-Self-Deception pipeline: verifies real UI mutation with pHash visual diff and DOM checks.' },
    { name: 'omni_visual_diff', domain: 'web', description: 'Calculates perceptual hash difference between two base64 PNG images.' },
    { name: 'omni_compress_state', domain: 'web', description: 'Compresses DOM element state array eliminating inert nodes (>77% token savings).' },
    { name: 'omni_button_press', domain: 'playbooks', description: 'Executes a precompiled push-button automation playbook in sub-250ms with 0 tokens.' },
    { name: 'omni_button_list', domain: 'playbooks', description: 'Lists all available push-button playbooks loaded in PlaybookEngine.' },
    { name: 'omni_mobile_dump_ui', domain: 'mobile', description: 'Dumps live Android UI hierarchy XML and parsed interactive nodes.' },
    { name: 'omni_mobile_click', domain: 'mobile', description: 'Dynamic-first element locator and click fallback on Android.' },
    { name: 'omni_mobile_pull_file', domain: 'mobile', description: 'Extracts a file from Android device directly to local disk.' },
    { name: 'omni_mobile_get_otp', domain: 'mobile', description: 'Sniffs recent 2FA / bank SMS OTP codes from Android notifications.' },
  ];

  // Helper to categorize PHASE4_TOOLS
  const categorizePhase4Tool = (t: any) => {
    const name = t.name || '';
    if (name.startsWith('code_') || name.startsWith('git_') || name.startsWith('runtime_') || name.startsWith('repl_') || name.startsWith('terminal_') || name.startsWith('cli_')) {
      return 'terminal';
    }
    if (name.startsWith('browser_') || name.startsWith('cdp_')) {
      return 'web';
    }
    if (name.startsWith('desktop_') || name.startsWith('games_') || name.startsWith('win32_') || name.startsWith('pyautogui_')) {
      return 'desktop';
    }
    if (name.startsWith('mobile_') || name.startsWith('artemis_')) {
      return 'mobile';
    }
    if (name.startsWith('outlook_') || name.startsWith('odoo_') || name.startsWith('aera_') || name.startsWith('workflow_') || name.startsWith('asset_') || name.startsWith('doc_') || name.startsWith('vision_')) {
      return 'enterprise';
    }
    return 'tier1_macro';
  };

  const allTools: Array<{ name: string; domain: string; description: string; inputSchema?: any; params?: string[] }> = [];
  const seenNames = new Set<string>();

  const register = (tool: any, defaultDomain: string) => {
    if (!tool || !tool.name || seenNames.has(tool.name)) return;
    seenNames.add(tool.name);
    allTools.push({
      name: tool.name,
      domain: tool.domain || defaultDomain,
      description: tool.description || '',
      inputSchema: includeSchemas ? tool.inputSchema : undefined,
      params: Object.keys(tool.inputSchema?.properties || {}),
    });
  };

  // 1. Tier 1 Macro
  for (const t of MAIN_MENU_TOOLS) register(t, 'tier1_macro');

  // 2. System & Core
  for (const t of SYSTEM_CORE_TOOLS) register(t, t.domain);

  // 3. Submenus
  for (const t of WEB_SUBMENU_TOOLS) register(t, 'web');
  for (const t of DESKTOP_SUBMENU_TOOLS) register(t, 'desktop');
  for (const t of MOBILE_SUBMENU_TOOLS) register(t, 'mobile');
  for (const t of ENTERPRISE_SUBMENU_TOOLS) register(t, 'enterprise');

  // 4. Phase 4 Tools
  for (const t of PHASE4_TOOLS) register(t, categorizePhase4Tool(t));

  // Filter by domain if specified
  let filtered = allTools;
  if (domainFilter && domainFilter !== 'all') {
    filtered = filtered.filter((t) => t.domain === domainFilter);
  }

  // Filter by query if specified
  if (query && query.trim()) {
    const q = query.toLowerCase().trim();
    filtered = filtered.filter(
      (t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    );
  }

  return {
    status: 'success',
    total_hyperion_tools: allTools.length,
    matched_tools_count: filtered.length,
    domain_filter: domainFilter,
    query_filter: query || null,
    consecutive_ports_power_grid: (() => {
      const alloc = dynamicPortManager.getAllAllocations();
      return {
        [alloc.mission_control]: 'Mission Control Pilot UI / Dashboard',
        [alloc.backend_core]: 'Backend Core API',
        [alloc.master_orchestrator]: 'Master Orchestrator Swarm API & EventBus',
        [alloc.desktop_bridge]: 'Win32 Desktop Superbridge',
        [alloc.terminal_admin]: 'Terminal Admin Elevated Worker',
        [alloc.chrome_cdp]: 'Primary Chrome CDP (Visible / Capa Manus)',
        [alloc.android_adb]: 'Android ADB Proxy / Artemis',
        [alloc.virtual_chrome]: 'Virtual Chrome Headless (Dedicated AI Sandbox)',
        [alloc.sse]: 'Real-time SSE Agent Event Stream',
      };
    })(),
    subchief_directives_taxonomy: {
      web: [
        'ensure_overlay',
        'purge_layers',
        'click_badge {badge_id}',
        'whatsapp_send {recipient, message, voucher_path?}',
        'gmail_send {to, subject, body, attachment_path?}',
        'gemini_prompt {prompt}',
        'virtual_chrome_launch {port?, urls?}',
        'virtual_chrome_eval {script}',
        'virtual_chrome_status',
        'virtual_chrome_scrape {url, selector?}',
      ],
      desktop: [
        'switch_desktop {desktopId}',
        'partition_windows {layout:"split"|"quad"|"cascade"}',
        'press_key {key}',
        'type_text {text}',
        'clean_processes',
        'admin_terminal {command}',
        'uia_inspect {window_title?}',
      ],
      mobile: [
        'mask_shield {enableMask:boolean, targetDevice?}',
        'wake_unlock {targetDevice?}',
        'tap {x, y}',
        'swipe {startX, startY, endX, endY, durationMs?}',
        'pull_voucher {targetDevice?}',
        'sniff_otp {timeoutMs?}',
      ],
      enterprise: [
        'reconcile_odoo {partner_id, voucher_id?, invoice_ids?}',
        'query_invoices {partner_id?, state?}',
        'reply_outlook {conversation_id, body, reply_all?}',
        'save_asset {asset_type, file_path, metadata?}',
        'sync_docs {doc_id, content}',
        'calibrate_star_receipt {printer_ip_or_name?}',
        'validate_receipt_spec {html_content}',
      ],
    },
    precompiled_b2b_playbooks: playbookEngine.listButtons(),
    tools: filtered,
  };
}
