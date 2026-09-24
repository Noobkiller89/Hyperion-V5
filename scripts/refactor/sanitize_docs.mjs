// Replaces personal names, companies, banks and addresses in the PUBLIC documentation with neutral wording.
//   node scripts/refactor/sanitize_docs.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['README.md', 'CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'INSTRUCTIONS_FOR_AI.md', 'SETUP_AND_DEPENDENCIES.md', '_docs', '.agents', 'scripts', 'configs'];
const SKIP = ['PLAN_AUDITORIA_FUNCIONAL_RESULTADOS', 'node_modules', '__pycache__'];

const RULES = [
  [/[A-Za-z0-9._-]+@aera\.ec/gi, 'user@example.com'],
  [/[A-Za-z0-9._-]+@netlife\.net\.ec/gi, 'vendor@example.com'],
  [/[A-Za-z0-9._-]+@state\.gov/gi, 'contact@example.com'],
  [/1791845986001/g, '<RUC>'],
  [/Erick Ricaurte/g, 'the maintainer'],
  [/Erick's/g, "the user's"],
  [/de Erick/g, 'del usuario'],
  [/Erick/g, 'the user'],
  [/AERA SYSTEM/gi, 'the company ERP'],
  [/AERA Mission Control/gi, 'the company dashboard'],
  [/\.aera-cut-feed/g, '.cut-feed'],
  [/\bAERA\b/g, 'the company'],
  [/\baera\b/g, 'company'],
  [/Netlife/g, 'a vendor'],
  [/netlife/g, 'vendor'],
  [/Banco Guayaquil/g, 'the bank'],
  [/Banco Pichincha/g, 'another bank'],
  [/Guayaquil/g, 'the bank'],
  [/Pichincha/g, 'another bank'],
  [/C:[\\/]+Users[\\/]+contabilidad/gi, 'C:/Users/<user>'],
  [/\bcontabilidad\b/g, 'accounting'],
];

const walk = (p, out = []) => {
  if (!fs.existsSync(p)) return out;
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    for (const e of fs.readdirSync(p)) if (!SKIP.includes(e)) walk(path.join(p, e), out);
  } else if (/\.(md|json|txt|yml|yaml|ps1|bat|py)$/.test(p) && !/credentials\.local|package-lock/.test(p)) out.push(p);
  return out;
};

let files = 0;
let edits = 0;
for (const f of ROOTS.flatMap((r) => walk(r))) {
  let text = fs.readFileSync(f, 'utf8');
  const before = text;
  for (const [re, rep] of RULES) text = text.replace(re, () => { edits++; return rep; });
  if (text !== before) {
    fs.writeFileSync(f, text);
    files++;
  }
}
console.log(`documentos saneados: ${files}, reemplazos: ${edits}`);
