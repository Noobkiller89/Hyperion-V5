// Static best-practice audit of the source tree: structure, honesty, hygiene, portability, personal data.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const SKIP = new Set(['node_modules', 'dist', '.git', '.venv', '(Archive) Hyperion v2', '.hyperion', '__pycache__']);
const walk = (dir, out = []) => {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(d.name)) continue;
    const p = path.join(dir, d.name);
    d.isDirectory() ? walk(p, out) : out.push(p.split(path.sep).join('/'));
  }
  return out;
};
const files = walk('.').map((f) => f.replace(/^\.\//, ''));
const read = (f) => fs.readFileSync(f, 'utf8');
const lines = (f) => read(f).split('\n').length;
const isComment = (l) => /^\s*(\/\/|\*|\/\*)/.test(l);
const grepLines = (list, re, skipComments = true) =>
  list.flatMap((f) =>
    read(f)
      .split('\n')
      .map((l, i) => [f, i + 1, l])
      .filter(([, , l]) => re.test(l) && !(skipComments && isComment(l)))
      .map(([f2, n, l]) => `${f2}:${n} ${l.trim().slice(0, 70)}`)
  );

const src = files.filter((f) => f.startsWith('src/') && /\.(ts|js|py)$/.test(f));
const ts = src.filter((f) => f.endsWith('.ts'));
const server = ts.filter((f) => !/^src\/(doctor|cli)/.test(f));
const out = {};

out.B1_console_log_en_servidor = grepLines(server, /console\.log\(/);
out.B2_puertos_literales = grepLines(server.filter((f) => !/Config|DynamicPortManager|doctor|Logger/.test(f)), /(?<![\w.])(99\d\d|9222|9001|3001|3000)(?![\w])/).length;
out.B2_posibles_secretos = grepLines(ts, /(api[_-]?key|token|password|secret)\s*[:=]\s*['"][A-Za-z0-9_-]{12,}['"]/i);
out.B5_kill_de_procesos = grepLines(ts, /taskkill|Stop-Process|process\.kill\(|\.kill\(/);
out.B6_catch_vacios = ts.reduce((n, f) => n + (read(f).match(/catch\s*(\([^)]*\))?\s*\{\s*\}/g) || []).length, 0);

const ignored = (p) => {
  try {
    execSync(`git check-ignore -q "${p}"`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
out.B8_sensibles_sin_ignorar = ['.hyperion/agent_profiles/x', '.hyperion/shots/x', '.hyperion/flows/x', '.hyperion/audit/x', 'configs/credentials.local.json', '.hyperion/vault/x', '.hyperion/browser_data/x', '.hyperion/profiles/x', '.hyperion/chrome_profile.txt'].filter((p) => !ignored(p));

out.B13_ts_mas_de_600_lineas = ts.map((f) => [f, lines(f)]).filter(([, n]) => n > 600).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${n} ${f}`);
out.B13_ui_js_mas_de_500 = files.filter((f) => /^src\/ui\/public\/js\/.*\.js$/.test(f)).map((f) => [f, lines(f)]).filter(([, n]) => n > 500).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${n} ${f}`);

const personal = /erick|\baera\b|ricaurte|netlife|marshall|guayaquil|pichincha|contabilidad|C:[\\/]+Users/gi;
const scan = files.filter((f) => /\.(ts|js|json|md|py|bat|ps1|html|css|yml|yaml)$/.test(f) && !/package-lock|^tests\/|_docs\/(AUDITORIA|PLAN_AUDITORIA)/.test(f));
const hits = scan.map((f) => [f, (read(f).match(personal) || []).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
out.PERSONAL_archivos_con_datos_tuyos = hits.length;
out.PERSONAL_top = hits.slice(0, 30).map(([f, n]) => `${n} ${f}`);

fs.writeFileSync('.hyperion/audit/practices.json', JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(40), Array.isArray(v) ? v.length : v, Array.isArray(v) && v.length && v.length <= 32 ? '\n   ' + v.join('\n   ') : '');
