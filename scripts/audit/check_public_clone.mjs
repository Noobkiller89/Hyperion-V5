// Simulates what a stranger gets from GitHub: copies every non-ignored file (no private pack, no local data)
// into a temp folder, then typechecks, builds and runs the test suite there.
//   node scripts/audit/check_public_clone.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawnSync } from 'node:child_process';

const dst = path.join(os.tmpdir(), 'hyperion-public-clone');
fs.rmSync(dst, { recursive: true, force: true });
const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean);
let n = 0;
for (const f of files) {
  if (f.startsWith('(Archive)') || !fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
  const t = path.join(dst, f);
  fs.mkdirSync(path.dirname(t), { recursive: true });
  fs.copyFileSync(f, t);
  n++;
}
fs.symlinkSync(path.resolve('node_modules'), path.join(dst, 'node_modules'), 'junction');
const leaked = ['src/personal', 'tests/personal', 'docs-personal', '.hyperion'].filter((p) => fs.existsSync(path.join(dst, p)));
console.log(`archivos publicos: ${n} | carpetas privadas presentes: ${leaked.length ? leaked.join(', ') : 'ninguna'}`);

const run = (args, opts = {}) => spawnSync('npx', args, { cwd: dst, shell: true, encoding: 'utf8', env: { ...process.env, HYPERION_NO_OPEN: '1' }, maxBuffer: 64 * 1024 * 1024, ...opts });
const tsc = run(['tsc', '--noEmit']);
console.log('tsc:', tsc.status === 0 ? 'OK (0 errores)' : 'ERRORES\n' + (tsc.stdout || '').split('\n').slice(0, 8).join('\n'));
const v = run(['vitest', 'run', '--reporter=json', '--outputFile=pub.json']);
try {
  const r = JSON.parse(fs.readFileSync(path.join(dst, 'pub.json'), 'utf8'));
  console.log(`vitest publico: pasan ${r.numPassedTests} | fallan ${r.numFailedTests} | total ${r.numTotalTests}`);
  for (const f of r.testResults) for (const t of f.assertionResults) if (t.status === 'failed') console.log('FALLA', path.basename(f.name), '|', t.title, '|', (t.failureMessages[0] || '').split('\n')[0].slice(0, 120));
} catch {
  console.log('vitest no produjo resultado:', (v.stderr || v.stdout || '').slice(0, 300));
}
