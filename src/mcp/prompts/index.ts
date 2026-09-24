import fs from 'node:fs';
import path from 'node:path';
import { environmentPresetManager } from '../../core/EnvironmentPresetManager.js';
import { dynamicPortManager } from '../../core/DynamicPortManager.js';
import { loadPlugins } from '../../core/PluginLoader.js';
import { getToolsCatalog } from '../McpMenuRegistry.js';
import { coreRulesMarkdown } from './rules.js';
import { guideMarkdown } from './guide.js';

/** MCP resources (readable documents) and prompts (onboarding text) of the server. */

export function listResources() {
  return [
    {
      uri: 'hyperion://catalog/tools',
      name: 'Hyperion V5 Tools Catalog',
      description: 'Complete live JSON catalog of every native tool, subchief directive and playbook.',
      mimeType: 'application/json',
    },
    {
      uri: 'hyperion://cheatsheet/reference',
      name: 'AI Agent Cheatsheet & Reference Library',
      description: 'Operations manual, Turn-0 checklist and rescue recipes for AI models.',
      mimeType: 'text/markdown',
    },
    {
      uri: 'hyperion://profile/environment',
      name: 'Active Environment & Host Profile',
      description: 'Hardware profile, resolutions, DPI, virtual desktops and the live port grid.',
      mimeType: 'text/markdown',
    },
    {
      uri: 'hyperion://rules/dogmas',
      name: 'Core Rules',
      description: 'The inviolable rules every agent must follow (plus any rules a plugin adds).',
      mimeType: 'text/markdown',
    },
  ];
}

export async function readResource(uri: string) {
  switch (uri) {
    case 'hyperion://catalog/tools': {
      const catalog = await getToolsCatalog('all', undefined, true);
      return { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(catalog, null, 2) }] };
    }
    case 'hyperion://cheatsheet/reference': {
      const refPath = path.resolve(process.cwd(), '_docs', 'BIBLIOTECA_REFERENCIA_IA.md');
      const text = fs.existsSync(refPath) ? fs.readFileSync(refPath, 'utf-8') : '# Reference library\nNot found.';
      return { contents: [{ uri, mimeType: 'text/markdown', text }] };
    }
    case 'hyperion://profile/environment':
      return { contents: [{ uri, mimeType: 'text/markdown', text: await environmentPresetManager.getActiveProfileMarkdown() }] };
    case 'hyperion://rules/dogmas':
      return { contents: [{ uri, mimeType: 'text/markdown', text: await coreRulesMarkdown() }] };
    default:
      throw new Error(`Resource not found: ${uri}`);
  }
}

export function listPrompts() {
  return [
    {
      name: 'hyperion_guide',
      description: 'Master guidelines, live host profile, the live port grid and the superpowers of Hyperion V5.',
    },
    {
      name: 'hyperion_tools_catalog',
      description: 'Live catalog and discovery directory of every Hyperion V5 tool, subchief directive and playbook.',
    },
    {
      name: 'hyperion_dogmatic_rules',
      description: 'The inviolable rules every agent must follow.',
    },
  ];
}

const message = (description: string, text: string) => ({ description, messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }] });

export async function getPrompt(name: string) {
  if (name === 'hyperion_guide') {
    const profile = await environmentPresetManager.getActiveProfileMarkdown();
    const extra = (await loadPlugins()).map((p) => p.guide || '').filter(Boolean).join('\n\n');
    return message('Master guidelines and live host profile for Hyperion V5', await guideMarkdown(profile, extra, dynamicPortManager));
  }
  if (name === 'hyperion_tools_catalog') {
    const catalog = await getToolsCatalog('all', undefined, false);
    return message('Live catalog of all Hyperion V5 tools', `# Hyperion V5 tools (${catalog.total_hyperion_tools} active)\n\n${JSON.stringify(catalog, null, 2)}`);
  }
  if (name === 'hyperion_dogmatic_rules') return message('Core rules for Hyperion V5', await coreRulesMarkdown());
  throw new Error(`Unknown prompt: ${name}`);
}
