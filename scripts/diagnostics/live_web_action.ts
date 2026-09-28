// Run one omni_web action against a Chrome already listening on a CDP port (no MCP server needed).
// Usage: npx tsx scripts/diagnostics/live_web_action.ts <port> '<json args>'
import { agentProfileManager } from '../../src/browser/AgentProfiles.js';
import { webAction } from '../../src/browser/tools/WebActions.js';

const port = Number(process.argv[2]);
const args = JSON.parse(process.argv[3] || '{"action":"snapshot"}');
(agentProfileManager as any).resolveTarget = async () => ({ profile: `port-${port}`, port });
webAction(args)
  .then((r) => {
    console.log(JSON.stringify(r, null, 1));
    process.exit(0);
  })
  .catch((e) => {
    console.error('ERROR', e?.message || e);
    process.exit(1);
  });
