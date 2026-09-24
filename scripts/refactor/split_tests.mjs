// Splits tests that mix public behaviour with the private pack:
//   tests/<name>.test.ts            keeps the public tests
//   tests/personal/<name>.test.ts   gets the personal ones (imports pointed at src/personal), gitignored
//   node scripts/refactor/split_tests.mjs tests/phase6_mcp_mobile.test.ts ...
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const PERSONAL_TEST = /banking|voucher|star_?receipt|workflowdocsync|workflow_sync|gamessuperbridge|games_|gta_|b2b|aera|netlife|omni_star|reconcile|mask_shield/i;
const MOVED = {
  'games/GamesSuperbridge': 'personal/games/GamesSuperbridge',
  'enterprise/AeraSystemBridge': 'personal/enterprise/AeraSystemBridge',
  'enterprise/B2bEnterpriseEngine': 'personal/enterprise/B2bEnterpriseEngine',
  'agents/executors/enterprise/StarReceiptExecutor': 'personal/agents/StarReceiptExecutor',
  'mobile/BankingShieldEngine': 'personal/mobile/BankingShieldEngine',
  'agents/executors/mobile/BankingShieldExecutor': 'personal/agents/BankingShieldExecutor',
  'workflow/WorkflowDocSync': 'personal/workflow/WorkflowDocSync',
};

const isTestCall = (n) => ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ['it', 'test'].includes(n.expression.text);
const isDescribeCall = (n) => ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'describe';

function splitFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const personalRanges = []; // statements (ExpressionStatement) of personal tests
  const publicRanges = [];
  const visit = (n) => {
    if (ts.isExpressionStatement(n) && isTestCall(n.expression)) {
      const body = n.getText(sf);
      (PERSONAL_TEST.test(body) ? personalRanges : publicRanges).push([n.getFullStart(), n.getEnd()]);
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);

  const remove = (src, ranges) => {
    let out = src;
    for (const [a, b] of [...ranges].sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + out.slice(b);
    return out;
  };
  // drop empty describe blocks (vitest fails on a suite without tests)
  const dropEmptyDescribes = (src) => {
    for (let pass = 0; pass < 6; pass++) {
      const s2 = ts.createSourceFile('x.ts', src, ts.ScriptTarget.ES2022, true);
      let cut = null;
      const v = (n) => {
        if (cut) return;
        if (ts.isExpressionStatement(n) && isDescribeCall(n.expression)) {
          const cb = n.expression.arguments[1];
          const hasTests = cb && cb.getText(s2).match(/\b(it|test|describe)\s*\(/);
          if (!hasTests) { cut = [n.getFullStart(), n.getEnd()]; return; }
        }
        ts.forEachChild(n, v);
      };
      v(s2);
      if (!cut) break;
      src = src.slice(0, cut[0]) + src.slice(cut[1]);
    }
    return src;
  };

  const base = path.basename(file);
  const dir = path.dirname(file);
  if (!personalRanges.length) { console.log('sin tests personales:', file); return; }

  // personal copy: everything except the PUBLIC tests, with imports pointed at src/personal
  const depth = path.relative('tests', dir).split(path.sep).filter(Boolean).length; // 0 for tests/, 1 for tests/e2e
  let personal = dropEmptyDescribes(remove(text, publicRanges));
  const upFromPersonal = '../'.repeat(depth + 1); // tests/personal/<sub>/x.test.ts -> project root sibling of src
  personal = personal.replace(/(['"])((?:\.\.\/)+)src\/([^'"]+?)(\.js)?(?=['"])/g, (m, q, ups, rel, ext) => {
    const key = Object.keys(MOVED).find((k) => rel === k);
    return `${q}../${ups}src/${key ? MOVED[key] : rel}${ext || ''}`;
  });
  const outDir = path.join('tests', 'personal', path.relative('tests', dir));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, base), personal);

  // public file: only public tests, no imports of moved modules
  let pub = dropEmptyDescribes(remove(text, personalRanges));
  pub = pub.split('\n').filter((l) => !(/^\s*import .*from ['"].*src\//.test(l) && Object.keys(MOVED).some((k) => l.includes(k)))).join('\n');
  if (!publicRanges.length) {
    fs.unlinkSync(file);
    console.log('movido completo:', file, '-> tests/personal/');
  } else {
    fs.writeFileSync(file, pub);
    console.log('dividido:', file, `(publicos ${publicRanges.length} / personales ${personalRanges.length})`);
  }
}
for (const f of process.argv.slice(2)) splitFile(f);
