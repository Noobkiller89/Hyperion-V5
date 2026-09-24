import * as desktop from './desktop.js';
import * as enterprise from './enterprise.js';
import * as mobile from './mobile.js';
import * as playbooks from './playbooks.js';
import * as system from './system.js';
import * as terminal from './terminal.js';
import * as web from './web.js';
import { loadPlugins } from '../../core/PluginLoader.js';

import type { Handler } from './system.js';

const builtIn = [desktop, enterprise, mobile, playbooks, system, terminal, web];
const builtInMcp: Record<string, Handler> = Object.assign({}, ...builtIn.map((m) => m.mcpHandlers));
const builtInData: Record<string, Handler> = Object.assign({}, ...builtIn.map((m) => m.dataHandlers));

// Plugins are resolved lazily (never at import time): a plugin may import core modules, and awaiting it
// during module initialisation would deadlock on the import cycle.
async function pluginHandlers(kind: 'mcpHandlers' | 'dataHandlers'): Promise<Record<string, Handler>> {
  return Object.assign({}, ...(await loadPlugins()).map((p) => p[kind] || {}));
}

/** Handler that already returns an MCP result, or undefined. Built-in tools win over plugin tools. */
export async function findMcpHandler(name: string): Promise<Handler | undefined> {
  return builtInMcp[name] ?? (await pluginHandlers('mcpHandlers'))[name];
}

/** Handler that returns plain data (the router wraps it), or undefined. */
export async function findDataHandler(name: string): Promise<Handler | undefined> {
  return builtInData[name] ?? (await pluginHandlers('dataHandlers'))[name];
}

/** Runs a plain-data tool (registry style). Returns null when no handler exists for the name. */
export async function callDataTool(name: string, args: any): Promise<any | null> {
  const h = await findDataHandler(name);
  return h ? h(args, name) : null;
}
