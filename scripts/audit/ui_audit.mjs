// Mission Control UI audit: enumerates every control on the page and presses the safe ones for real,
// recording console errors, failed requests and whether anything visibly changed.
// Usage: node scripts/audit/ui_audit.mjs <ui-port>
import fs from 'node:fs';
import { agentProfileManager as m } from '../../dist/browser/AgentProfiles.js';
import { chromeConnection as cc } from '../../dist/browser/ChromeConnection.js';

const uiPort = process.argv[2];
const URL = `http://127.0.0.1:${uiPort}/`;
const P = 'audit-ui';
// Controls with external or destructive effect are listed, never pressed.
const DANGER = /(enviar|send|publicar|post|matar|kill|borrar|delete|eliminar|remove|reset|apagar|shutdown|detener servidor|stop server|purge|limpiar boveda|wipe|pagar|conciliar|reconcile|subir|upload|whatsapp|gmail|outlook|correo|tiktok|instagram|facebook|shield|banking)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];

try { await m.closeProfile(P); await sleep(3000); await m.deleteProfile(P); } catch {}
m.create(P, 'chrome', 'auditoria de interfaz');
const prof = await m.openProfile(P);
const port = prof.port;
const errors = [];
const failed = [];
// Each entry carries when it actually happened, so a slow/late response from an earlier click
// (the overlay-inject endpoint can hang for seconds with no Chrome connected) never gets blamed
// on whatever unrelated button happens to be under test when it finally arrives.
cc.on('Runtime.exceptionThrown', (p) => errors.push({ t: Date.now(), msg: 'exception: ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '').slice(0, 140) }));
cc.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push({ t: Date.now(), msg: 'console.error: ' + (p.args || []).map((a) => a.value || a.description || '').join(' ').slice(0, 140) }); });
cc.on('Network.responseReceived', (p) => { if (p.response.status >= 400) failed.push({ t: Date.now(), msg: `${p.response.status} ${p.response.url.slice(0, 90)}` }); });
cc.on('Network.loadingFailed', (p) => failed.push({ t: Date.now(), msg: 'failed ' + (p.errorText || '') }));
await cc.send('Runtime.enable', {}, port);
await cc.send('Network.enable', {}, port);
await cc.send('Page.enable', {}, port);
await cc.send('Page.navigate', { url: URL }, port, 60000);
await sleep(4000);

const ev = async (expr) => (await cc.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, port)).result?.value;
const errAtLoad = [...errors];
const failedAtLoad = [...failed];

const ENUM = `(function(){
  var out=[]; var seen=new Set();
  document.querySelectorAll('button, [role=button], select, input[type=checkbox], input[type=range], summary').forEach(function(el){
    var r=el.getBoundingClientRect(); var txt=(el.innerText||el.value||el.getAttribute('aria-label')||el.title||el.id||'').replace(/\s+/g,' ').trim().slice(0,50);
    var key=(el.tagName+'|'+(el.id||'')+'|'+txt);
    if(seen.has(key)||el.classList.contains('pilot-nav__tab')) return; seen.add(key);
    if(!(r.width>0&&r.height>0)) return;
    el.setAttribute('data-audit-idx', String(out.length));
    out.push({idx:out.length, tag:el.tagName, id:el.id||'', text:txt, disabled:!!el.disabled});
  });
  return out;
})()`;

async function pressAll(section) {
  const controls = await ev(ENUM);
  for (const c of controls) {
    const label = `[${section}] ${c.tag.toLowerCase()}#${c.id || '-'} "${c.text}"`;
    if (c.disabled) { results.push({ label, result: 'SKIP', note: 'deshabilitado' }); continue; }
    if (DANGER.test(c.text + ' ' + c.id)) { results.push({ label, result: 'SKIP', note: 'efecto externo/destructivo: no se pulsa sin permiso' }); continue; }
    const clickStart = Date.now();
    const before = await ev('document.body.innerText.length + "|" + document.querySelectorAll("*").length + "|" + location.hash');
    let note = '';
    if (c.tag === 'SELECT') {
      note = await ev(`(function(){var s=document.querySelector('[data-audit-idx="${c.idx}"]'); return s? 'select con '+s.options.length+' opciones (no se cambia)':'desaparecio';})()`);
    } else {
      await ev(`(function(){var e=document.querySelector('[data-audit-idx="${c.idx}"]'); if(e) e.click();})()`);
      await sleep(1000);
      await ev(`document.querySelectorAll('dialog[open]').forEach(function(d){try{d.close()}catch(e){}});document.querySelectorAll('.modal.active,.modal--open,.modal-backdrop--open').forEach(function(m){m.classList.remove('active','modal--open','modal-backdrop--open')})`);
    }
    // Only what actually landed in the window from this click to now (plus a little slack for
    // in-flight requests) counts against it — not a slow response from an earlier click that
    // happens to resolve while this one is being tested.
    const clickEnd = Date.now();
    const after = await ev('document.body.innerText.length + "|" + document.querySelectorAll("*").length + "|" + location.hash');
    const inWindow = (x) => x.t >= clickStart && x.t <= clickEnd + 1200;
    const newErr = errors.filter(inWindow).map((x) => x.msg), newFail = failed.filter(inWindow).map((x) => x.msg);
    results.push({ label, result: newErr.length || newFail.length ? 'FAIL' : 'PASS', note: [note, before !== after ? 'cambio visible' : 'sin cambio visible', ...newErr, ...newFail].filter(Boolean).join(' | ').slice(0, 220) });
  }
}

// Every tab of the dashboard, one by one
const tabs = await ev(`Array.from(document.querySelectorAll('.pilot-nav__tab')).map(function(t){return t.getAttribute('data-tab')+'|'+t.innerText.replace(/\s+/g,' ').trim()})`);
for (const t of tabs) {
  const [id, name] = t.split('|');
  await ev(`document.querySelector('[data-tab="${id}"]').click()`);
  await sleep(900);
  await pressAll(name || id);
}
// The "create Hyperion profile" dialog: open it and inspect its fields (never submits)
await ev(`document.querySelector('[data-tab="tab-surfaces"]').click()`);
await sleep(500);
await ev(`(function(){var b=document.getElementById('btn-agent-new'); if(b) b.click();})()`);
await sleep(1200);
const dlg = await ev(`(function(){var d=document.getElementById('dlg-agent-profile'); if(!d) return null; d.querySelectorAll('details').forEach(function(x){x.open=true}); var f=d.querySelectorAll('input,select,textarea,button'); return {open:d.open, fields:f.length, hasName:!!d.querySelector('#ap-name'), copyItems:d.querySelectorAll('#ap-copy-items input').length, submitLabel:(d.querySelector('#ap-create')||{}).innerText};})()`);
results.push({ label: '[Crear perfil Hyperion] dialogo', result: dlg && dlg.open && dlg.hasName && dlg.copyItems === 8 ? 'PASS' : 'FAIL', note: JSON.stringify(dlg) });
await ev(`(function(){var d=document.getElementById('dlg-agent-profile'); if(d&&d.open) d.close();})()`);

fs.mkdirSync('.hyperion/audit', { recursive: true });
fs.writeFileSync('.hyperion/audit/ui_report.json', JSON.stringify({ url: URL, errAtLoad, failedAtLoad, controls: results }, null, 1));
const c = {}; results.forEach((r) => (c[r.result] = (c[r.result] || 0) + 1));
console.log('UI', URL, 'controles:', results.length, JSON.stringify(c));
console.log('errores al cargar:', errAtLoad.length, '| peticiones fallidas al cargar:', failedAtLoad.length);
errAtLoad.slice(0, 5).forEach((e) => console.log('  ', e.msg));
failedAtLoad.slice(0, 8).forEach((e) => console.log('  ', e.msg));
results.filter((r) => r.result === 'FAIL').forEach((r) => console.log('FALLA', r.label, '|', r.note));
await m.closeProfile(P);
await sleep(3000);
try { await m.deleteProfile(P); } catch (e) { console.log('no se pudo borrar el perfil de prueba:', e.message.slice(0, 80)); }
process.exit(0);
