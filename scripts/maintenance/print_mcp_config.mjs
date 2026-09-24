// Prints the MCP configuration for any IDE / AI client, with THIS install's absolute path filled in.
//   node scripts/maintenance/print_mcp_config.mjs <claude-code|claude-desktop|vscode|cursor|antigravity|opencode|codex|gemini>
import path from 'node:path';

const client = (process.argv[2] || '').toLowerCase();
const dir = path.resolve('.').split(path.sep).join('/');
const entry = `${dir}/dist/index.js`;
const server = { command: 'node', args: [entry, '--mcp'] };

const out = {
  'claude-code': `claude mcp add hyperion -- node "${entry}" --mcp`,
  'claude-desktop': JSON.stringify({ mcpServers: { hyperion: server } }, null, 2) + '\n# put it in %APPDATA%\Claude\claude_desktop_config.json',
  vscode: JSON.stringify({ servers: { hyperion: { type: 'stdio', ...server } } }, null, 2) + '\n# .vscode/mcp.json',
  cursor: JSON.stringify({ mcpServers: { hyperion: server } }, null, 2) + '\n# .cursor/mcp.json',
  antigravity: JSON.stringify({ mcpServers: { hyperion: server } }, null, 2) + '\n# the IDE\'s mcp_config.json',
  opencode: JSON.stringify({ $schema: 'https://opencode.ai/config.json', mcp: { hyperion: { type: 'local', command: ['node', entry, '--mcp'], enabled: true } } }, null, 2) + '\n# opencode.json',
  codex: `[mcp_servers.hyperion]\ncommand = "node"\nargs = ["${entry}", "--mcp"]\n# ~/.codex/config.toml`,
  gemini: JSON.stringify({ mcpServers: { hyperion: server } }, null, 2) + '\n# ~/.gemini/settings.json',
};

if (!out[client]) {
  console.log('usage: node scripts/maintenance/print_mcp_config.mjs <' + Object.keys(out).join('|') + '>');
  process.exit(1);
}
console.log(out[client]);
