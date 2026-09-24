import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const read = (f: string) => fs.readFileSync(f, 'utf8');
const readDir = (dir: string) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.ts'))
        .map((f) => read(`${dir}/${f}`))
        .join('\n')
    : '';

describe('tool catalog honesty', () => {
  it('every tool the catalog advertises really has a handler', () => {
    const catalog = read('src/mcp/McpMenuRegistry.ts');
    const advertised = [...catalog.matchAll(/\{\s*name:\s*'([a-z][a-z0-9_]+)',\s*domain:/g)].map((m) => m[1]);
    expect(advertised.length).toBeGreaterThan(20);
    // A handler is an entry of a handlers table: `tool_name: async (...)` (optionally quoted), in the core or a plugin.
    const sources = readDir('src/mcp/handlers') + '\n' + readDir('src/personal/mcp') + '\n' + catalog;
    const missing = advertised.filter((n) => !new RegExp(`(^|\\s)['"]?${n}['"]?\\s*:\\s*async`).test(sources) && !sources.includes(`case '${n}':`));
    expect(missing).toEqual([]);
  });
});
