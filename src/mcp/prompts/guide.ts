import type { DynamicPortManager } from '../../core/DynamicPortManager.js';
import { coreRulesMarkdown } from './rules.js';

/** Onboarding text for an AI client. Generic; a plugin's own notes arrive through `extra`. */
export async function guideMarkdown(liveProfileMd: string, extra: string, ports: DynamicPortManager): Promise<string> {
  return `${liveProfileMd}

---

# Hyperion V5: rules, catalog and superpowers

You have well over a hundred native tools here, but only a short menu is listed by default.
- Not sure which tool to use? \`omni_suggest({ task: "what you need, in one sentence" })\` returns the 3 best tools with a ready call.
- Want to browse? \`omni_tools_catalog({ domain: 'all' | 'web' | 'desktop' | 'mobile' | 'enterprise' | 'terminal' | 'playbooks' | 'system', query: '...' })\`.

**Browsing the web:** \`omni_agent_profile\` (create/open a dedicated profile) -> \`omni_web\` (snapshot / click / type by visible text; cheap text results) -> \`omni_shot\` only if text is not enough. Record repeatable work with \`omni_flow\` and save it as a playbook.

---

## 1. Live port grid (dynamic cascade from base ${ports.getCascadeBasePort()}; it relocates itself when the block is busy)
- +0 Mission Control dashboard, +1 backend core, +2 master orchestrator, +3 desktop bridge, +4 virtual-desktop bridge, +5 primary Chrome CDP, +6 virtual Chrome (headless, the AI's own), +7 admin terminal, +8 CLI bridge, +9 Android ADB proxy, +10 SSE event stream.
- Current allocation: ${JSON.stringify(ports.getAllAllocations())}

## 2. Multi-agent hierarchy
- \`omni_orchestrate_goal\` splits a macro goal into sub-tasks across surfaces.
- \`omni_subchief_invoke({ domain, directive })\` talks to a domain chief: web, desktop, mobile or enterprise.

## 3. Push-button philosophy: zero re-exploration tokens
- If a playbook exists, run it: \`omni_playbook_run\` / \`omni_button_press\`. List them with \`omni_playbook_list\`.
- Playbooks grow with use: \`omni_flow\` records a flow and \`to_playbook\` files it under its surface.

## 4. Rules
${await coreRulesMarkdown()}
${extra ? `\n## 5. Notes from installed plugins\n${extra}\n` : ''}
## Discovery
- \`omni_tools_catalog\`, \`omni_suggest\`, and \`omni_env_get\` (full host profile) are always available.`;
}
