// One-shot refactor: moves every `case 'tool':` body of the three giant dispatch switches into
// domain modules under src/mcp/handlers/, using the TypeScript AST so nothing is guessed.
//   node scripts/refactor/split_handlers.mjs
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'src', 'mcp', 'handlers');
fs.mkdirSync(OUT, { recursive: true });

const ORIGINS = [
  { file: 'src/index.ts', kind: 'mcp', find: (sf) => firstSwitchIn(findCallToolArrow(sf)) },
  { file: 'src/mcp/McpToolRegistry.ts', kind: 'data', find: (sf) => firstSwitchIn(findFunction(sf, 'handlePhase4ToolCall')) },
  { file: 'src/mcp/McpMenuRegistry.ts', kind: 'data', find: (sf) => firstSwitchIn(findFunction(sf, 'handleMainMenuToolCall')) },
];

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

function findCallToolArrow(sf) {
  let found = null;
  const visit = (n) => {
    if (found) return;
    if (ts.isCallExpression(n) && n.expression.getText(sf).endsWith('setRequestHandler') && n.arguments[0]?.getText(sf) === 'CallToolRequestSchema') found = n.arguments[1];
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}
function findFunction(sf, name) {
  let found = null;
  ts.forEachChild(sf, (n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === name) found = n;
  });
  return found;
}
function firstSwitchIn(node) {
  let found = null;
  const visit = (n) => {
    if (found) return;
    if (ts.isSwitchStatement(n)) { found = n; return; }
    ts.forEachChild(n, visit);
  };
  if (node) visit(node);
  return found;
}

function dedent(text) {
  const lines = text.split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
  const min = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => (l.trim() ? '      ' + l.slice(min) : '')).join('\n');
}

// import specifier rewriting: origin dir -> handlers dir
function rewriteSpec(spec, originFile) {
  if (!spec.startsWith('.')) return spec;
  const abs = path.resolve(path.dirname(path.join(ROOT, originFile)), spec);
  let rel = path.relative(OUT, abs).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}
const rewriteDynamic = (text, originFile) => text.replace(/import\((['"])(\.[^'"]+)\1\)/g, (_m, q, spec) => `import(${q}${rewriteSpec(spec, originFile)}${q})`);

const modules = {}; // domain -> { mcp: [], data: [], imports: Map(line->true) }
const removed = []; // for report
const edits = []; // { file, start, end, replacement }

for (const origin of ORIGINS) {
  const text = fs.readFileSync(origin.file, 'utf8');
  const sf = ts.createSourceFile(origin.file, text, ts.ScriptTarget.ES2022, true);
  const sw = origin.find(sf);
  if (!sw) { console.log('SIN switch en', origin.file); continue; }

  // imports of the origin file (rewritten), used by the handler bodies
  const importLines = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st)) continue;
    const spec = st.moduleSpecifier.text;
    importLines.push(st.getText(sf).replace(spec, rewriteSpec(spec, origin.file)));
  }

  let pendingNames = [];
  let defaultText = null;
  for (const clause of sw.caseBlock.clauses) {
    if (ts.isDefaultClause(clause)) { defaultText = clause; continue; }
    const label = clause.expression;
    if (!ts.isStringLiteral(label)) { console.log('case no literal en', origin.file, label.getText(sf)); continue; }
    pendingNames.push(label.text);
    if (clause.statements.length === 0) continue; // fallthrough group
    const first = clause.statements[0];
    const last = clause.statements[clause.statements.length - 1];
    let body = text.slice(first.getFullStart(), last.getEnd());
    // a trailing top-level `break;` would fall out of the switch: not supported, report it
    if (ts.isBreakStatement(last)) console.log('AVISO break final en', pendingNames.join(','), origin.file);
    body = rewriteDynamic(body, origin.file);
    for (const n of pendingNames) {
      const dom = domainOf(n);
      modules[dom] ??= { mcp: [], data: [], imports: new Set() };
      modules[dom][origin.kind].push({ name: n, body });
      importLines.forEach((l) => modules[dom].imports.add(l));
    }
    pendingNames = [];
  }

  // splice: replace the switch statement by a dispatcher
  const start = sw.getStart(sf);
  const end = sw.getEnd();
  let replacement;
  if (origin.kind === 'mcp') {
    replacement = `const direct = mcpHandlers[name];
    if (direct) return await direct(args, name);
    const dataRes = await callDataTool(name, args);
    if (dataRes !== null) {
      return { content: [{ type: 'text', text: JSON.stringify(dataRes, null, 2) }] };
    }
    throw new Error(\`Unknown tool: \${name}\`);`;
  } else {
    const tbl = origin.file.includes('Menu') ? 'menuDataHandlers' : 'phase4DataHandlers';
    replacement = `const handler = ${tbl}[name];
  return handler ? handler(args, name) : null;`;
  }
  edits.push({ file: origin.file, start, end, replacement, kind: origin.kind });
}

// write domain modules
// Merge imports of the same module (default + named + namespace) so nothing is declared twice.
const header = (imports) => {
  const mods = new Map();
  for (const line of imports) {
    const sf = ts.createSourceFile('x.ts', line, ts.ScriptTarget.ES2022, true);
    const st = sf.statements[0];
    if (!st || !ts.isImportDeclaration(st)) continue;
    const spec = st.moduleSpecifier.text;
    const d = mods.get(spec) || { def: null, ns: null, named: new Set() };
    const c = st.importClause;
    if (c) {
      if (c.name) d.def = c.name.text;
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) d.ns = c.namedBindings.name.text;
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) c.namedBindings.elements.forEach((e) => d.named.add(e.getText(sf)));
    }
    mods.set(spec, d);
  }
  const out = [];
  for (const [spec, d] of [...mods].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (d.ns) { out.push(`import * as ${d.ns} from '${spec}';`); continue; }
    const parts = [];
    if (d.def) parts.push(d.def);
    if (d.named.size) parts.push('{ ' + [...d.named].sort().join(', ') + ' }');
    out.push(parts.length ? `import ${parts.join(', ')} from '${spec}';` : `import '${spec}';`);
  }
  return out.join('\n');
};
for (const [dom, m] of Object.entries(modules)) {
  const dedupe = (arr) => {
    const seen = new Map();
    for (const h of arr) seen.set(h.name, h); // later origin wins
    return [...seen.values()];
  };
  const emit = (arr) => dedupe(arr).map((h) => `  '${h.name}': async (args: any, name: string) => {${dedent(h.body)}\n  },`).join('\n\n');
  const src = `// Tool handlers: ${dom}. Generated from the former giant dispatch switches; edit freely.
${header(m.imports)}

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
${emit(m.mcp)}
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
${emit(m.data)}
};
`;
  fs.writeFileSync(path.join(OUT, `${dom}.ts`), src);
  console.log(dom.padEnd(11), 'mcp:', dedupe(m.mcp).length, 'data:', dedupe(m.data).length);
}

// router
const doms = Object.keys(modules).sort();
fs.writeFileSync(
  path.join(OUT, 'index.ts'),
  `${doms.map((d) => `import * as ${d} from './${d}.js';`).join('\n')}

import type { Handler } from './system.js';

const all = [${doms.join(', ')}];

export const mcpHandlers: Record<string, Handler> = Object.assign({}, ...all.map((m) => m.mcpHandlers));
const dataHandlers: Record<string, Handler> = Object.assign({}, ...all.map((m) => m.dataHandlers));

/** Runs a plain-data tool (registry style). Returns null when no handler exists for the name. */
export async function callDataTool(name: string, args: any): Promise<any | null> {
  const h = dataHandlers[name];
  return h ? h(args, name) : null;
}

export const phase4DataHandlers = dataHandlers;
export const menuDataHandlers = dataHandlers;
`
);

// apply edits back to front per file
const byFile = {};
for (const e of edits) (byFile[e.file] ??= []).push(e);
for (const [file, list] of Object.entries(byFile)) {
  let text = fs.readFileSync(file, 'utf8');
  for (const e of list.sort((a, b) => b.start - a.start)) text = text.slice(0, e.start) + e.replacement + text.slice(e.end);
  fs.writeFileSync(file, text);
}
console.log('listo. Ahora: agregar los imports del router en los 3 origenes y correr tsc.');
