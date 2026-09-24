// Static inventory: which tool names are DEFINED (schema) vs HANDLED (case) in the source.
import fs from 'node:fs';
const files = ['src/index.ts', 'src/mcp/McpToolRegistry.ts', 'src/mcp/McpMenuRegistry.ts'].filter(f => fs.existsSync(f));
const defs = new Set(), cases = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/name:\s*'([a-z][a-z0-9_]+)'/g)) defs.add(m[1]);
  for (const m of src.matchAll(/case\s+'([a-z][a-z0-9_]+)'\s*:/g)) cases.add(m[1]);
}
const toolish = n => /^(omni_|hyperion_|browser_|desktop_|mobile_|odoo_|outlook_|b2b_|vault_|template_|workflow_|games_|gta_|code_|git_|terminal_|toolchain_|vision_|aera_)/.test(n);
const D = [...defs].filter(toolish), C = [...cases].filter(toolish);
const noHandler = D.filter(n => !cases.has(n));
const noDef = C.filter(n => !defs.has(n));
fs.mkdirSync('.hyperion/audit', { recursive: true });
fs.writeFileSync('.hyperion/audit/inventory.json', JSON.stringify({ defined: D.sort(), handled: C.sort(), noHandler, noDef }, null, 1));
console.log('definidas:', D.length, '| con handler:', C.length, '| definidas SIN handler:', noHandler.length, '| handler SIN definicion:', noDef.length);
console.log('SIN handler:', noHandler.join(', '));
console.log('SIN definicion:', noDef.join(', '));
