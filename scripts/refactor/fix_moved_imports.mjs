// Re-relativizes the imports of files that were moved (and of files that import moved files).
// usage: node scripts/refactor/fix_moved_imports.mjs
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve('src');
const moves = {
  'games/GamesSuperbridge.ts': 'personal/games/GamesSuperbridge.ts',
  'enterprise/AeraSystemBridge.ts': 'personal/enterprise/AeraSystemBridge.ts',
  'enterprise/B2bEnterpriseEngine.ts': 'personal/enterprise/B2bEnterpriseEngine.ts',
  'agents/executors/enterprise/StarReceiptExecutor.ts': 'personal/agents/StarReceiptExecutor.ts',
  'mobile/BankingShieldEngine.ts': 'personal/mobile/BankingShieldEngine.ts',
  'agents/executors/mobile/BankingShieldExecutor.ts': 'personal/agents/BankingShieldExecutor.ts',
  'workflow/WorkflowDocSync.ts': 'personal/workflow/WorkflowDocSync.ts',
};
const abs = (rel) => path.join(SRC, rel);
const newOfOld = new Map(Object.entries(moves).map(([o, n]) => [abs(o), abs(n)]));

const rewrite = (file, oldDir) => {
  const text = fs.readFileSync(file, 'utf8');
  const newDir = path.dirname(file);
  const out = text.replace(/(['"])(\.\.?\/[^'"]+)\1/g, (m, q, spec) => {
    let target = path.resolve(oldDir, spec); // as the file resolved it BEFORE the move
    const asTs = target.replace(/\.js$/, '.ts');
    if (newOfOld.has(asTs)) target = newOfOld.get(asTs).replace(/\.ts$/, '.js'); // target moved too
    let rel = path.relative(newDir, target).split(path.sep).join('/');
    if (!rel.startsWith('.')) rel = './' + rel;
    return q + rel + q;
  });
  if (out !== text) fs.writeFileSync(file, out);
};

// 1) moved files: their own imports were written for the old location
for (const [o, n] of Object.entries(moves)) rewrite(abs(n), path.dirname(abs(o)));

// 2) every other file that imports a moved module by its old path
const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    e.isDirectory() ? walk(p, o) : p.endsWith('.ts') && o.push(p);
  }
  return o;
};
const movedNew = new Set([...newOfOld.values()]);
for (const f of walk(SRC)) {
  if (movedNew.has(f)) continue;
  rewrite(f, path.dirname(f));
}
console.log('imports re-relativizados');
