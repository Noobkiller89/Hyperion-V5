import fs from 'node:fs';
import path from 'node:path';
import { dynamicPortManager, PortSurface } from './DynamicPortManager.js';
import { stateRoot } from './StatePaths.js';
import { logger } from './Logger.js';

const ROLES: Record<PortSurface, { role: string; url?: (p: number) => string }> = {
  mission_control: { role: 'Mission Control dashboard (web UI)', url: (p) => `http://127.0.0.1:${p}/` },
  backend_core: { role: 'Backend core API', url: (p) => `http://127.0.0.1:${p}/` },
  master_orchestrator: { role: 'Master orchestrator / swarm health', url: (p) => `http://127.0.0.1:${p}/` },
  desktop_bridge: { role: 'Win32 desktop bridge (the real desktop the user sees)', url: (p) => `http://127.0.0.1:${p}/status` },
  desktop_bridge_virtual: { role: 'Win32 desktop bridge for the AI virtual desktop', url: (p) => `http://127.0.0.1:${p}/status` },
  chrome_cdp: { role: 'Reserved CDP slot (agent profiles use their own dynamic port, see omni_agent_profile)' },
  virtual_chrome: { role: 'Headless Chrome dedicated to the AI (CDP)', url: (p) => `http://127.0.0.1:${p}/json/version` },
  terminal_admin: { role: 'Elevated admin terminal worker (token-guarded)' },
  cli_bridge: { role: 'CLI bridge status server', url: (p) => `http://127.0.0.1:${p}/status` },
  android_adb: { role: "Hyperion's own ADB status proxy" },
  android_adb_daemon: { role: 'The real adb.exe server (ANDROID_ADB_SERVER_PORT)' },
  sse: { role: 'Server-sent events stream', url: (p) => `http://127.0.0.1:${p}/events` },
};

export function liveConnectionDocPath(): string {
  return path.join(stateRoot(), 'AI_LIVE_CONNECTION.md');
}

/**
 * Writes .hyperion/AI_LIVE_CONNECTION.md (gitignored) with the ports THIS run actually got, so any
 * AI opening the project can read where to connect instead of guessing or hardcoding. Ports move
 * whenever the cascade block is occupied, so this is regenerated at every boot (the .bat runs
 * dist/index.js) and on every ports_updated event.
 */
export function writeLiveConnectionDoc(): void {
  if (process.env.VITEST) return;
  try {
    const rows = dynamicPortManager.getAllAllocations();
    const lines = [
      '# Hyperion V5 — live connection (AUTO-GENERATED, do not edit)',
      '',
      `Updated: ${new Date().toISOString()} | Port mode: ${dynamicPortManager.getMode()} | Cascade base: ${dynamicPortManager.getCascadeBasePort()}`,
      '',
      'Ports change on every run when the block is busy. Read THIS file for the current ports; never hardcode a number.',
      '',
      '| Surface | Port | Check / URL | Role |',
      '|---|---|---|---|',
    ];
    for (const [surface, port] of Object.entries(rows) as [PortSurface, number][]) {
      const meta = ROLES[surface];
      lines.push(`| ${surface} | ${port} | ${meta?.url ? meta.url(port) : '-'} | ${meta?.role ?? ''} |`);
    }
    lines.push(
      '',
      '## How to connect',
      '- MCP tools: the "hyperion" server (stdio, `node dist/index.js`). First call `hyperion_status`, then `omni_tools_catalog` / `omni_suggest`.',
      '- Browser work: `omni_agent_profile` (each profile gets its OWN dynamic CDP port, returned by open/list) then `omni_web`. Use CDP for anything in a browser so the user can keep using their mouse.',
      '- Do not put machine-specific lines (absolute paths, usernames, emails, company names, fixed ports) in the public code. Keep them in your own environment: `src/personal/`, `docs-personal/`, `configs/*.local.json`, env vars or your IDE config (all gitignored). See AI_MASTER_PROMPT.md.',
      ''
    );
    const file = liveConnectionDocPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, lines.join('\n'), 'utf8');
  } catch (err: any) {
    logger.warn('LIVE_DOC', `Could not write AI_LIVE_CONNECTION.md: ${err.message}`);
  }
}

const PROMPT_START = '# >>> PUERTOS (auto) >>>';
const PROMPT_END = '# <<< PUERTOS (auto) <<<';

/**
 * Rewrites the block between the PUERTOS markers inside AI_MASTER_PROMPT.md with the ports this
 * run got, so the prompt the user copies to any AI already carries the real ports. No timestamp on
 * purpose: the file only changes when the ports actually change.
 */
export function updatePromptPorts(): void {
  if (process.env.VITEST) return;
  try {
    const file = path.resolve(process.cwd(), 'AI_MASTER_PROMPT.md');
    if (!fs.existsSync(file)) return;
    const original = fs.readFileSync(file, 'utf8');
    const start = original.indexOf(PROMPT_START);
    const end = original.indexOf(PROMPT_END);
    if (start === -1 || end === -1 || end < start) return;
    const rows = Object.entries(dynamicPortManager.getAllAllocations()) as [PortSurface, number][];
    const block = [
      PROMPT_START,
      `PUERTOS REALES de esta ejecucion (modo ${dynamicPortManager.getMode()}, base ${dynamicPortManager.getCascadeBasePort()}; se actualizan solos al arrancar el .bat):`,
      ...rows.map(([surface, port]) => `- ${surface}: ${port}${ROLES[surface]?.url ? '  ' + ROLES[surface].url!(port) : ''}`),
      'Los perfiles de Chrome (omni_agent_profile) usan cada uno su PROPIO puerto CDP: sale al abrirlos.',
      PROMPT_END,
    ].join('\n');
    const next = original.slice(0, start) + block + original.slice(end + PROMPT_END.length);
    if (next !== original) fs.writeFileSync(file, next, 'utf8');
  } catch (err: any) {
    logger.warn('LIVE_DOC', `Could not update AI_MASTER_PROMPT.md: ${err.message}`);
  }
}

let wired = false;
/** Writes now and again on every port change. Safe to call more than once. */
export function startLiveConnectionDoc(): void {
  const refresh = () => {
    writeLiveConnectionDoc();
    updatePromptPorts();
  };
  refresh();
  if (wired) return;
  wired = true;
  dynamicPortManager.on('ports_updated', refresh);
}
