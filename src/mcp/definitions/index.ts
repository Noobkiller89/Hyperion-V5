import * as desktop from './desktop.js';
import * as enterprise from './enterprise.js';
import * as mobile from './mobile.js';
import * as playbooks from './playbooks.js';
import * as system from './system.js';
import * as terminal from './terminal.js';
import * as web from './web.js';
import { loadPlugins } from '../../core/PluginLoader.js';

const all = [desktop, enterprise, mobile, playbooks, system, terminal, web];

/** Same content as the former PHASE4_TOOLS / MAIN_MENU_TOOLS constants. */
export const PHASE4_DEFINITIONS: any[] = all.flatMap((m) => m.phase4);
export const MAIN_MENU_DEFINITIONS: any[] = all.flatMap((m) => m.menu);

/** Every tool once, most complete schema first: core, then phase4, then menu, then tier-1-only. */
export const ALL_TOOL_DEFINITIONS: any[] = (() => {
  const byName = new Map<string, any>();
  for (const list of [all.flatMap((m) => m.core), PHASE4_DEFINITIONS, MAIN_MENU_DEFINITIONS, all.flatMap((m) => m.tier1Only)]) {
    for (const t of list) if (!byName.has(t.name)) byName.set(t.name, t);
  }
  return [...byName.values()];
})();

/** Built-in tools plus the schemas an optional plugin contributes (resolved lazily, never at import time). */
export async function getAllToolDefinitions(): Promise<any[]> {
  const byName = new Map<string, any>(ALL_TOOL_DEFINITIONS.map((t) => [t.name, t]));
  for (const p of await loadPlugins()) {
    const d = p.definitions || {};
    for (const t of [...(d.core || []), ...(d.phase4 || []), ...(d.menu || []), ...(d.tier1Only || [])]) if (!byName.has(t.name)) byName.set(t.name, t);
  }
  return [...byName.values()];
}

/** What a client sees by default: a short, curated menu. Everything else stays callable and discoverable. */
export const TIER1_TOOL_NAMES: string[] = [
  'hyperion_status',
  'hyperion_doctor',
  'omni_env_get',
  'omni_set_ports',
  'omni_terminal_exec',
  'omni_suggest',
  'omni_shot',
  'omni_web',
  'omni_flow',
  'omni_agent_profile',
  'omni_chrome_profile',
  'omni_orchestrate_goal',
  'omni_subchief_invoke',
  'omni_clean_layers',
  'omni_janitor_run',
  'omni_banking_shield',
  'omni_pull_voucher',
  'omni_sync_auth',
  'omni_desktop_switch',
  'omni_see',
  'omni_click',
  'omni_type',
  'omni_button_press',
  'omni_tools_catalog',
];
