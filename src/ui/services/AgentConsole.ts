import { logger, LogEntry } from '../../core/Logger.js';

export type AgentId = 'orchestrator' | 'web' | 'desktop' | 'mobile' | 'enterprise' | 'system';

export interface AgentLogEntry extends LogEntry {
  agent: AgentId;
}

const RULES: Array<[AgentId, RegExp]> = [
  ['enterprise', /^(ENTERPRISE|ODOO|OUTLOOK|VAULT|TEMPLATE|WORKFLOW|B2B_ENTERPRISE|CHIEF:ENTERPRISE|EXECUTOR:(ODOO|OUTLOOK|STAR|VAULT|TEMPLATE))/],
  ['mobile', /^(MOBILE|ARTEMIS|ADB|CHIEF:MOBILE|EXECUTOR:(BANKING|MEDIA|OTP))/],
  ['desktop', /^(DESKTOP|WIN32|PYAUTOGUI|GAMES|TERMINAL|ADMIN|REPL|CHIEF:DESKTOP|EXECUTOR:(VD|DIRECT_INPUT|JANITOR|VISION|MULTISCALE))/],
  ['web', /^(WEB|CDP|BROWSER|OVERLAY|GMAIL|WHATSAPP|SOCIAL|GEMINI|FILE_INTERCEPTOR|VISION|CHROME|VIRTUAL_CHROME|SEMANTIC_VISION|EMULATION|B2B|CHIEF:WEB|EXECUTOR:(MANUS|B2B_WEB|OVERLAY|VIRTUAL_CHROME))/],
  ['orchestrator', /^(MASTER_ORCHESTRATOR|EVENT_BUS|CORE|TRINITY|PLAYBOOK|ROUTER|CROSS_PIPELINE|SYNTHESIZER|DELTA_REPAIR|TOKEN)/],
];

export function classifyAgent(module: string): AgentId {
  const m = module.toUpperCase();
  for (const [agent, re] of RULES) if (re.test(m)) return agent;
  return 'system';
}

export function toAgentEntry(e: LogEntry): AgentLogEntry {
  return { ...e, agent: classifyAgent(e.module) };
}

/** Recent log lines, optionally for a single agent (newest last). */
export function getAgentLogs(agent?: string, limit = 200): AgentLogEntry[] {
  const all = logger.getRecent(2000).map(toAgentEntry);
  const filtered = agent && agent !== 'all' ? all.filter((e) => e.agent === agent) : all;
  return filtered.slice(-limit);
}

export function subscribeAgentLogs(fn: (e: AgentLogEntry) => void): () => void {
  return logger.subscribe((e) => fn(toAgentEntry(e)));
}
