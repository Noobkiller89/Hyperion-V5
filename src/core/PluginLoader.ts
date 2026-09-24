import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export type PluginHandler = (args: any, name: string) => Promise<any>;

export interface HyperionPlugin {
  name: string;
  /** Tool schemas, grouped like the built-in ones (core / phase4 / menu / tier1Only). */
  definitions?: { core?: any[]; phase4?: any[]; menu?: any[]; tier1Only?: any[] };
  /** Handlers returning an MCP result ({ content: [...] }). */
  mcpHandlers?: Record<string, PluginHandler>;
  /** Handlers returning plain data (wrapped as JSON text by the router). */
  dataHandlers?: Record<string, PluginHandler>;
  /** Named services other parts of the core may use if present (see getPluginService). */
  services?: Record<string, any>;
  /** Markdown appended to the core rules (rules that belong to one installation). */
  rules?: string;
  /** Markdown appended to the onboarding guide. */
  guide?: string;
  /** Dashboard macro definitions (id, name, category, description, icon, command). */
  macroDefs?: any[];
  /** Extra dashboard macros, keyed by macro name. */
  macros?: Record<string, (params: any) => Promise<any>>;
}

/**
 * Optional plugins: a folder next to the core (`src/personal`, compiled to `dist/personal`) whose
 * index exports a HyperionPlugin. Nothing in the public code imports it statically, so a fresh clone
 * works without it and a private pack (your accounts, your games, your company flows) plugs in
 * without ever being published.
 */
let cached: Promise<HyperionPlugin[]> | null = null;

export function loadPlugins(): Promise<HyperionPlugin[]> {
  cached ??= doLoad();
  return cached;
}

async function doLoad(): Promise<HyperionPlugin[]> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dir = path.resolve(here, '..', 'personal');
  const entry = ['index.js', 'index.ts'].map((f) => path.join(dir, f)).find((p) => fs.existsSync(p));
  if (!entry) return [];
  try {
    // Node needs a file URL; the vitest module loader needs the plain path (it cannot resolve %20 in URLs).
    const spec = process.env.VITEST ? entry.split(path.sep).join('/') : pathToFileURL(entry).href;
    const mod = await import(/* @vite-ignore */ spec);
    const plugin: HyperionPlugin = mod.plugin || mod.default;
    return plugin?.name ? [plugin] : [];
  } catch (err: any) {
    // A broken private pack must never take the public server down.
    process.stderr.write(`[PLUGINS] Could not load ${entry}: ${err.message}\n`);
    return [];
  }
}

/** A service contributed by a plugin, or null when this build has no such plugin (never throws). */
export async function getPluginService<T = any>(name: string): Promise<T | null> {
  for (const p of await loadPlugins()) if (p.services && name in p.services) return p.services[name] as T;
  return null;
}

export async function getPluginMacro(name: string): Promise<((params: any) => Promise<any>) | null> {
  for (const p of await loadPlugins()) if (p.macros && p.macros[name]) return p.macros[name];
  return null;
}

export async function getPluginMacroDefs(): Promise<any[]> {
  return (await loadPlugins()).flatMap((p) => p.macroDefs || []);
}
