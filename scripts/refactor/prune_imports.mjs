// Removes unused import specifiers from the given files (AST based).
//   node scripts/refactor/prune_imports.mjs src/mcp/handlers src/mcp/definitions
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const targets = process.argv.slice(2);
const files = targets.flatMap((t) => (fs.statSync(t).isDirectory() ? fs.readdirSync(t).filter((f) => f.endsWith('.ts')).map((f) => path.join(t, f)) : [t]));
let removedTotal = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const used = new Set();
  const visit = (n) => {
    if (ts.isImportDeclaration(n)) return;
    if (ts.isIdentifier(n)) used.add(n.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  let out = text;
  const edits = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue; // keep side-effect imports
    const c = st.importClause;
    const spec = st.moduleSpecifier.getText(sf);
    const keepDefault = c.name && used.has(c.name.text) ? c.name.text : null;
    let ns = null;
    let named = [];
    if (c.namedBindings && ts.isNamespaceImport(c.namedBindings) && used.has(c.namedBindings.name.text)) ns = c.namedBindings.name.text;
    if (c.namedBindings && ts.isNamedImports(c.namedBindings)) named = c.namedBindings.elements.filter((e) => used.has(e.name.text)).map((e) => e.getText(sf));
    const before = (c.name ? 1 : 0) + (c.namedBindings ? (ts.isNamespaceImport(c.namedBindings) ? 1 : c.namedBindings.elements.length) : 0);
    const after = (keepDefault ? 1 : 0) + (ns ? 1 : 0) + named.length;
    if (after === before) continue;
    removedTotal += before - after;
    let replacement = '';
    if (after > 0) {
      const parts = [];
      if (keepDefault) parts.push(keepDefault);
      if (ns) parts.push(`* as ${ns}`);
      if (named.length) parts.push(`{ ${named.join(', ')} }`);
      replacement = `import ${parts.join(', ')} from ${spec};`;
    }
    edits.push({ start: st.getStart(sf), end: st.getEnd(), replacement });
  }
  for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.replacement + out.slice(e.end);
  out = out.replace(/\n{3,}/g, '\n\n');
  if (out !== text) fs.writeFileSync(file, out);
}
console.log('imports sin uso eliminados:', removedTotal);
