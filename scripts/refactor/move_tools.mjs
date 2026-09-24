// Moves the PERSONAL tools (schemas + handlers) out of the public domain modules into src/personal/mcp/.
//   node scripts/refactor/move_tools.mjs
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const HANDLERS = path.join(ROOT, 'src/mcp/handlers');
const DEFS = path.join(ROOT, 'src/mcp/definitions');
const OUT = path.join(ROOT, 'src/personal/mcp');
fs.mkdirSync(OUT, { recursive: true });

const PERSONAL = /^(games_|gta_|aera_|b2b_|omni_b2b|omni_star|omni_odoo_reconcile|outlook_cancel|omni_pull_voucher|mobile_pull_voucher|omni_banking|mobile_banking|workflow_sync_docs)/;

const importsOf = (sf, file) =>
  sf.statements.filter(ts.isImportDeclaration).map((st) => {
    const spec = st.moduleSpecifier.text;
    let rewritten = spec;
    if (spec.startsWith('.')) {
      let rel = path.relative(OUT, path.resolve(path.dirname(file), spec)).split(path.sep).join('/');
      if (!rel.startsWith('.')) rel = './' + rel;
      rewritten = rel;
    }
    return st.getText(sf).replace(/\s+/g, ' ').replace(spec, rewritten);
  });

const propName = (p, sf) => (p.name && (ts.isStringLiteral(p.name) ? p.name.text : p.name.getText(sf)));
const objName = (o, sf) => {
  for (const p of o.properties) if (ts.isPropertyAssignment(p) && p.name.getText(sf) === 'name' && ts.isStringLiteral(p.initializer)) return p.initializer.text;
  return null;
};

const movedHandlers = { mcpHandlers: [], dataHandlers: [] };
const movedDefs = { core: [], phase4: [], menu: [], tier1Only: [] };
const importSet = new Set();

function findVar(sf, name) {
  let found = null;
  sf.statements.forEach((s) => {
    if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => { if (d.name.getText(sf) === name) found = d; });
  });
  return found;
}

// handlers
for (const f of fs.readdirSync(HANDLERS).filter((x) => x.endsWith('.ts') && x !== 'index.ts')) {
  const file = path.join(HANDLERS, f);
  let text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const spans = [];
  for (const varName of ['mcpHandlers', 'dataHandlers']) {
    const decl = findVar(sf, varName);
    if (!decl) continue;
    for (const p of decl.initializer.properties) {
      const n = propName(p, sf);
      if (n && PERSONAL.test(n)) {
        movedHandlers[varName].push(text.slice(p.getStart(sf), p.getEnd()));
        spans.push([p.getFullStart(), p.getEnd()]);
      }
    }
  }
  if (spans.length) importsOf(sf, file).forEach((l) => importSet.add(l));
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) {
    // also swallow the trailing comma
    let end = b;
    if (text[end] === ',') end++;
    text = text.slice(0, a) + text.slice(end);
  }
  fs.writeFileSync(file, text);
}
// definitions
for (const f of fs.readdirSync(DEFS).filter((x) => x.endsWith('.ts') && x !== 'index.ts')) {
  const file = path.join(DEFS, f);
  let text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const spans = [];
  for (const varName of ['core', 'phase4', 'menu', 'tier1Only']) {
    const decl = findVar(sf, varName);
    if (!decl) continue;
    for (const el of decl.initializer.elements) {
      if (!ts.isObjectLiteralExpression(el)) continue;
      const n = objName(el, sf);
      if (n && PERSONAL.test(n)) {
        movedDefs[varName].push(text.slice(el.getStart(sf), el.getEnd()));
        spans.push([el.getFullStart(), el.getEnd()]);
      }
    }
  }
  if (spans.length) importsOf(sf, file).forEach((l) => importSet.add(l));
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) {
    let end = b;
    if (text[end] === ',') end++;
    text = text.slice(0, a) + text.slice(end);
  }
  fs.writeFileSync(file, text);
}

const imports = [...importSet].join('\n');
fs.writeFileSync(
  path.join(OUT, 'handlers.ts'),
  `// Personal tool handlers (not published). Loaded by the plugin loader when this folder exists.
${imports}

export type Handler = (args: any, name: string) => Promise<any>;

export const mcpHandlers: Record<string, Handler> = {
${movedHandlers.mcpHandlers.join(',\n')}
};

export const dataHandlers: Record<string, Handler> = {
${movedHandlers.dataHandlers.join(',\n')}
};
`
);
fs.writeFileSync(
  path.join(OUT, 'definitions.ts'),
  `// Personal tool schemas (not published).
${imports}

export const core: any[] = [
${movedDefs.core.join(',\n')}
];
export const phase4: any[] = [
${movedDefs.phase4.join(',\n')}
];
export const menu: any[] = [
${movedDefs.menu.join(',\n')}
];
export const tier1Only: any[] = [
${movedDefs.tier1Only.join(',\n')}
];
`
);
console.log('handlers movidos:', movedHandlers.mcpHandlers.length, '+', movedHandlers.dataHandlers.length, '| schemas movidos:', Object.values(movedDefs).flat().length);
