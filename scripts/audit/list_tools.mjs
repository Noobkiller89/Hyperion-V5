// Lists every tool the real MCP server exposes (through the real stdio protocol).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import fs from 'node:fs';

const transport = new StdioClientTransport({ command: 'node', args: ['dist/index.js'], env: { ...process.env, HYPERION_AUDIT: '1' }, stderr: 'ignore' });
const client = new Client({ name: 'hyperion-audit', version: '1.0.0' });
await client.connect(transport);
const { tools } = await client.listTools();
fs.mkdirSync('.hyperion/audit', { recursive: true });
fs.writeFileSync('.hyperion/audit/tools.json', JSON.stringify(tools.map(t => ({ name: t.name, required: t.inputSchema?.required || [], props: Object.keys(t.inputSchema?.properties || {}), description: (t.description || '').slice(0, 140) })), null, 1));
console.log('tools expuestas:', tools.length);
await client.close();
process.exit(0);
