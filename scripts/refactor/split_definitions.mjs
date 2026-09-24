// One-shot refactor: moves the inline tool SCHEMAS out of index.ts / McpToolRegistry.ts / McpMenuRegistry.ts
// into domain modules under src/mcp/definitions/ (AST based). Provenance is kept (core / phase4 / menu) so the
// PHASE4_TOOLS and MAIN_MENU_TOOLS exports (used by tests and the catalog) stay identical.
//   node scripts/refactor/split_definitions.mjs
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'src', 'mcp', 'definitions');
fs.mkdirSync(OUT, { recursive: true });

const TIER1 = ['hyperion_status', 'hyperion_doctor', 'omni_env_get', 'omni_set_ports', 'omni_terminal_exec', 'omni_suggest', 'omni_shot', 'omni_web', 'omni_flow', 'omni_agent_profile', 'omni_chrome_profile', 'omni_orchestrate_goal', 'omni_subchief_invoke', 'omni_clean_layers', 'omni_janitor_run', 'omni_banking_shield', 'omni_pull_voucher', 'omni_sync_auth', 'omni_desktop_switch', 'omni_see', 'omni_click', 'omni_type', 'omni_button_press', 'omni_tools_catalog'];

function domainOf(name) {
  if (/^(games_|gta_)/.test(name)) return 'games';
  if (/^(odoo_|outlook_|b2b_|aera_|omni_star|omni_b2b|omni_odoo|template_|vault_|workflow_|omni_pull_voucher|omni_sync_auth)/.test(name)) return 'enterprise';
  if (/^(omni_playbook_|omni_button_)/.test(name)) return 'playbooks';
  if (/^(mobile_|omni_mobile_|omni_banking)/.test(name)) return 'mobile';
  if (/^(desktop_|omni_windows_|omni_switch_desktop|omni_desktop_switch)/.test(name)) return 'desktop';
  if (/^(omni_terminal_|terminal_|toolchain_|code_|git_ops|omni_janitor)/.test(name)) return 'terminal';
  if (/^(omni_web|omni_shot|omni_flow|omni_agent_profile|omni_chrome|omni_overlay|omni_verify|omni_visual|omni_see|omni_click|omni_type|omni_clean|browser_|vision_)/.test(name)) return 'web';
  return 'system';
}

function rewriteSpec(spec, originFile) {
  if (!spec.startsWith('.')) return spec;
  const abs = path.resolve(path.dirname(path.join(ROOT, originFile)), spec);
  let rel = path.relative(OUT, abs).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

const read = (f) => fs.readFileSync(f, 'utf8');
const parse = (f) => ts.createSourceFile(f, read(f), ts.ScriptTarget.ES2022, true);

function arrayNamed(sf, varName) {
  let found = null;
  const visit = (n) => {
    if (found) return;
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === varName && n.initializer && ts.isArrayLiteralExpression(n.initializer)) found = n;
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}
function nameOf(obj, sf) {
  for (const p of obj.properties) if (ts.isPropertyAssignment(p) && p.name.getText(sf) === 'name' && ts.isStringLiteral(p.initializer)) return p.initializer.text;
  return null;
}

// entries: { name, text, origin: 'core'|'phase4'|'menu'|'tier1', imports }
const entries = [];
const importsOf = (sf, file) =>
  sf.statements.filter(ts.isImportDeclaration).map((st) => st.getText(sf).replace(/\s+/g, ' ').replace(st.moduleSpecifier.text, rewriteSpec(st.moduleSpecifier.text, file)));

function collect(file, arrays, origin) {
  const sf = parse(file);
  const imports = importsOf(sf, file);
  const text = read(file);
  const spans = [];
  for (const arr of arrays(sf)) {
    for (const el of arr.elements) {
      if (!ts.isObjectLiteralExpression(el)) continue;
      const name = nameOf(el, sf);
      if (!name) continue;
      entries.push({ name, text: text.slice(el.getStart(sf), el.getEnd()), origin: typeof origin === 'function' ? origin(arr) : origin, imports });
    }
    spans.push(arr);
  }
  return { sf, spans };
}

// index.ts: AGENT_TOOLS (core) + inline objects of buildToolList (flat branch = core, tier-1 branch = tier1)
const indexSf = parse('src/index.ts');
const indexText = read('src/index.ts');
const indexImports = importsOf(indexSf, 'src/index.ts');
const agentDecl = arrayNamed(indexSf, 'AGENT_TOOLS');
for (const el of agentDecl.initializer.elements) if (ts.isObjectLiteralExpression(el)) entries.push({ name: nameOf(el, indexSf), text: indexText.slice(el.getStart(indexSf), el.getEnd()), origin: 'core', imports: indexImports });

let buildFn = null;
ts.forEachChild(indexSf, (n) => { if (ts.isFunctionDeclaration(n) && n.name?.text === 'buildToolList') buildFn = n; });
const returns = [];
const findReturns = (n) => { if (ts.isReturnStatement(n) && n.expression && ts.isObjectLiteralExpression(n.expression)) returns.push(n); ts.forEachChild(n, findReturns); };
findReturns(buildFn.body);
// the first return (inside `if (!isFlatTools)`) is tier-1, the last is the flat list
returns.forEach((r, i) => {
  const toolsProp = r.expression.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(indexSf) === 'tools');
  for (const el of toolsProp.initializer.elements) {
    if (!ts.isObjectLiteralExpression(el)) continue;
    const name = nameOf(el, indexSf);
    if (name) entries.push({ name, text: indexText.slice(el.getStart(indexSf), el.getEnd()), origin: i === 0 ? 'tier1' : 'core', imports: indexImports });
  }
});

collect('src/mcp/McpToolRegistry.ts', (sf) => [arrayNamed(sf, 'PHASE4_TOOLS').initializer], 'phase4');
collect('src/mcp/McpMenuRegistry.ts', (sf) => [arrayNamed(sf, 'MAIN_MENU_TOOLS').initializer], 'menu');

// group by domain, keep provenance arrays
const mods = {};
for (const e of entries) {
  const d = domainOf(e.name);
  const m = (mods[d] ??= { core: new Map(), phase4: new Map(), menu: new Map(), tier1: new Map(), imports: new Set() });
  m[e.origin].set(e.name, e.text);
  e.imports.forEach((l) => m.imports.add(l));
}
// a tier-1 duplicate of a core tool is dropped (the flat/core schema is the full one)
for (const m of Object.values(mods)) for (const n of [...m.tier1.keys()]) if (m.core.has(n)) m.tier1.delete(n);

function mergeImports(lines) {
  const map = new Map();
  for (const line of lines) {
    const sf = ts.createSourceFile('x.ts', line, ts.ScriptTarget.ES2022, true);
    const st = sf.statements[0];
    if (!st || !ts.isImportDeclaration(st)) continue;
    const spec = st.moduleSpecifier.text;
    const d = map.get(spec) || { def: null, ns: null, named: new Set() };
    const c = st.importClause;
    if (c) {
      if (c.name) d.def = c.name.text;
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) d.ns = c.namedBindings.name.text;
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) c.namedBindings.elements.forEach((e) => d.named.add(e.getText(sf)));
    }
    map.set(spec, d);
  }
  const out = [];
  for (const [spec, d] of [...map].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (d.ns) out.push(`import * as ${d.ns} from '${spec}';`);
    else {
      const parts = [];
      if (d.def) parts.push(d.def);
      if (d.named.size) parts.push('{ ' + [...d.named].sort().join(', ') + ' }');
      out.push(parts.length ? `import ${parts.join(', ')} from '${spec}';` : `import '${spec}';`);
    }
  }
  return out.join('\n');
}

const indent = (t) => t.split('\n').map((l, i) => (i === 0 ? '  ' + l : l.replace(/^ {0,8}/, '  '))).join('\n');
for (const [dom, m] of Object.entries(mods)) {
  const arr = (map) => [...map.values()].map(indent).join(',\n');
  const src = `// Tool schemas: ${dom}. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.
${mergeImports(m.imports)}

export const core: any[] = [
${arr(m.core)}
];

export const phase4: any[] = [
${arr(m.phase4)}
];

export const menu: any[] = [
${arr(m.menu)}
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [
${arr(m.tier1)}
];
`;
  fs.writeFileSync(path.join(OUT, `${dom}.ts`), src);
  console.log(dom.padEnd(11), 'core', m.core.size, 'phase4', m.phase4.size, 'menu', m.menu.size, 'tier1Only', m.tier1.size);
}

const doms = Object.keys(mods).sort();
fs.writeFileSync(
  path.join(OUT, 'index.ts'),
  `${doms.map((d) => `import * as ${d} from './${d}.js';`).join('\n')}

const all = [${doms.join(', ')}];

/** Same content as the former PHASE4_TOOLS / MAIN_MENU_TOOLS constants. */
export const PHASE4_DEFINITIONS: any[] = all.flatMap((m) => m.phase4);
export const MAIN_MENU_DEFINITIONS: any[] = all.flatMap((m) => m.menu);

/** Every tool once, most complete schema first: core, then phase4, then menu, then tier-1-only. */
export const ALL_TOOL_DEFINITIONS: any[] = (() => {
  const byName = new Map<string, any>();
  for (const list of [all.flatMap((m) => m.core), PHASE4_DEFINITIONS, MAIN_MENU_DEFINITIONS, all.flatMap((m) => m.tier1Only)]) {
    for (const t of list) if (!byName.has(t.name)) byName.set(t.name, t);
  }
  return [...byName.values()];
})();

/** What a client sees by default: a short, curated menu. Everything else stays callable and discoverable. */
export const TIER1_TOOL_NAMES: string[] = ${JSON.stringify(TIER1)};
`
);

// apply source edits: replace the arrays / function bodies
const edit = (file, fn) => fs.writeFileSync(file, fn(read(file)));
// index.ts: drop AGENT_TOOLS const, replace buildToolList
{
  const sf = parse('src/index.ts');
  let text = read('src/index.ts');
  const decl = sf.statements.find((s) => ts.isVariableStatement(s) && s.declarationList.declarations.some((d) => d.name.getText(sf) === 'AGENT_TOOLS'));
  const fn = sf.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === 'buildToolList');
  const repl = `async function buildToolList(isFlatTools: boolean): Promise<{ tools: any[] }> {
  if (isFlatTools) return { tools: ALL_TOOL_DEFINITIONS };
  const byName = new Map(ALL_TOOL_DEFINITIONS.map((t) => [t.name, t]));
  return { tools: TIER1_TOOL_NAMES.map((n) => byName.get(n)).filter(Boolean) };
}`;
  // replace later span first
  text = text.slice(0, fn.getFullStart()) + '\n' + repl + text.slice(fn.getEnd());
  // the doc comment above AGENT_TOOLS goes with it
  const jsdocStart = decl.getFullStart();
  text = text.slice(0, jsdocStart) + text.slice(decl.getEnd());
  text = text.replace("import { mcpHandlers, callDataTool } from './mcp/handlers/index.js';", "import { mcpHandlers, callDataTool } from './mcp/handlers/index.js';\nimport { ALL_TOOL_DEFINITIONS, TIER1_TOOL_NAMES } from './mcp/definitions/index.js';");
  fs.writeFileSync('src/index.ts', text);
}
// registries: export the derived arrays
for (const [file, varName, exp, imp] of [
  ['src/mcp/McpToolRegistry.ts', 'PHASE4_TOOLS', 'PHASE4_DEFINITIONS', "import { PHASE4_DEFINITIONS } from './definitions/index.js';"],
  ['src/mcp/McpMenuRegistry.ts', 'MAIN_MENU_TOOLS', 'MAIN_MENU_DEFINITIONS', "import { MAIN_MENU_DEFINITIONS } from './definitions/index.js';"],
]) {
  const sf = parse(file);
  let text = read(file);
  const decl = arrayNamed(sf, varName);
  const stmt = decl.parent.parent; // VariableStatement
  const isAny = /: any\[\]/.test(text.slice(decl.getStart(sf), decl.initializer.getStart(sf)));
  text = text.slice(0, stmt.getStart(sf)) + `export const ${varName}${isAny ? ': any[]' : ''} = ${exp};` + text.slice(stmt.getEnd());
  const i = text.indexOf('import ');
  text = text.slice(0, i) + imp + '\n' + text.slice(i);
  fs.writeFileSync(file, text);
}
console.log('listo');
