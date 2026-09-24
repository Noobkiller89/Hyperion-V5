// Minimal CLI a fresh AI can use to talk to the REAL Hyperion MCP server (same protocol every IDE uses).
//   node scripts/audit/hy.mjs list                 -> tools the server exposes (name + short description)
//   node scripts/audit/hy.mjs call <tool> '<json>' -> call a tool (works for hidden tools too)
//   node scripts/audit/hy.mjs schema <tool>       -> full description + input schema of ANY tool (hidden ones too)
//   node scripts/audit/hy.mjs guide                -> the hyperion_guide prompt
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const [, , cmd, tool, json] = process.argv;
const c = new Client({ name: 'fresh-ai-client', version: '1.0.0' });
await c.connect(new StdioClientTransport({ command: 'node', args: ['dist/index.js'], stderr: 'ignore' }));
try {
  if (cmd === 'list') {
    const { tools } = await c.listTools();
    for (const t of tools) console.log(`${t.name} | ${(t.description || '').slice(0, 110)}`);
  } else if (cmd === 'guide') {
    const r = await c.getPrompt({ name: 'hyperion_guide' });
    console.log(r.messages.map((m) => m.content.text).join('\n').slice(0, 6000));
  } else if (cmd === 'call') {
    const r = await c.callTool({ name: tool, arguments: json ? JSON.parse(json) : {} }, undefined, { timeout: 120000 });
    const out = (r.content || []).map((x) => x.text || `[${x.type}]`).join('');
    console.log((r.isError ? 'ERROR: ' : '') + out.slice(0, 3000) + (out.length > 3000 ? `\n...[${out.length} chars total]` : ''));
  } else if (cmd === 'schema') {
    const all = JSON.parse((await import('node:fs')).readFileSync('.hyperion/audit/all_schemas.json', 'utf8'));
    const t = all.find((x) => x.name === tool);
    console.log(t ? JSON.stringify({ description: t.description, inputSchema: t.inputSchema }) : 'unknown tool');
  } else console.log('usage: list | guide | schema <tool> | call <tool> <json>');
} catch (e) { console.log('CLIENT ERROR: ' + e.message); }
await c.close(); process.exit(0);
