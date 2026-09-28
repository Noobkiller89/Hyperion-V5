import { dynamicPortManager } from '../../core/DynamicPortManager.js';
import { loadPlugins } from '../../core/PluginLoader.js';

/**
 * The inviolable rules every agent must follow. Generic on purpose: rules that belong to one person's
 * accounts or company come from an optional plugin (its `rules` markdown) and are appended.
 */
export async function coreRulesMarkdown(): Promise<string> {
  const core = `# Core rules (Hyperion V5)

1. **Zero-Taskkill** — never kill the user's browser or apps (\`taskkill /f /im chrome.exe\` is forbidden). Their sessions are sacred. Use Hyperion's own profiles (\`omni_agent_profile\`) or ask the user; close things gracefully.
2. **Stdio purity** — in the MCP server, stdout carries only JSON-RPC. Logs go to stderr through the logger, never \`console.log\`.
3. **Dynamic ports and secrets** — never hardcode ports, passwords or tokens. Ports come from the live grid (\`hyperion_status\`); secrets from the credential vault.
4. **Verify, never assume** — after every action check that the UI really changed (\`omni_web\` reports what changed and warns when nothing did). Do not declare success without evidence.
5. **Multiple virtual desktops** — windows on another desktop are alive even when their position is (-32000, -32000). Switch with \`omni_desktop_switch\`; never assume a window is closed because a screenshot is empty (desktop bridge port: ${dynamicPortManager.getAllocatedPort('desktop_bridge')}).
6. **Cheap by default** — prefer text results (\`omni_web snapshot\`, UI dumps) over images; when you need a picture use \`omni_shot\` (about 150-250 tokens) and crop instead of enlarging.
7. **Click matrix, never click code** — to click something you SEE (web, desktop or mobile), read the grid drawn on your \`omni_shot\` and call \`omni_click { surface, at: "C7" }\` ("C7.1".."C7.9" for a ninth of the cell, "x,y" for a pixel of that image). It is converted to real screen coordinates for you. Never compute scale factors yourself and never write scripts (pyautogui, xdotool, adb input) for a click; for small targets shoot a region to zoom, then click on the new grid.`;
  const extra = (await loadPlugins()).map((p) => p.rules || '').filter(Boolean).join('\n\n');
  return extra ? `${core}\n\n${extra}` : core;
}
