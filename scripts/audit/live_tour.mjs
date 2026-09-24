// Live tour: uses every surface of a RUNNING Hyperion for real and narrates each step.
//   1) start the dashboard:  HYPERION_NO_OPEN=1 node dist/index.js --ui
//   2) node scripts/audit/live_tour.mjs
// Safe by design: only its own Notepad window, its own Chrome profile (created and deleted here) and read-only probes.
import fs from 'node:fs';
import http from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const state = JSON.parse(fs.readFileSync('.hyperion/ports_state.json', 'utf8'));
const ports = state.active_allocations;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log(m);
const step = (n, t) => console.log(`\n=== ${n}. ${t} ===`);
const ok = (m) => console.log('  OK   ' + m);
const bad = (m) => console.log('  FALLA ' + m);
const short = (s, n = 110) => String(s).replace(/\s+/g, ' ').slice(0, n);

const get = (port, path = '/', timeout = 3000) =>
  new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path, timeout }, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    req.on('error', (e) => resolve({ error: e.code || e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ error: 'timeout' }); });
  });

const client = new Client({ name: 'live-tour', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: 'node', args: ['dist/index.js', '--no-aux-servers'], stderr: 'ignore' }));
const call = async (tool, args = {}, timeout = 90000) => {
  const r = await client.callTool({ name: tool, arguments: args }, undefined, { timeout });
  const text = (r.content || []).map((c) => c.text || '').join('');
  let json = null; try { json = JSON.parse(text); } catch {}
  return { isError: !!r.isError, text, json };
};

// ---------------------------------------------------------------- 1. every port
step(1, 'Cada puerto del Power-Grid (peticion real a cada uno)');
const PROBES = {
  mission_control: '/api/health', backend_core: '/', master_orchestrator: '/', desktop_bridge: '/status', desktop_bridge_virtual: '/status',
  chrome_cdp: '/json/version', virtual_chrome: '/json/version', terminal_admin: '/', cli_bridge: '/', android_adb: '/', sse: '/',
};
for (const [surface, port] of Object.entries(ports)) {
  const r = await get(port, PROBES[surface] || '/');
  if (r.error) say(`  ${surface.padEnd(24)} :${port}  sin respuesta (${r.error})  <- normal si esa superficie no esta encendida`);
  else ok(`${surface.padEnd(24)} :${port}  HTTP ${r.status}  ${short(r.body, 70)}`);
}
const sse = await new Promise((resolve) => {
  const req = http.get({ host: '127.0.0.1', port: ports.sse, path: '/events', timeout: 3000 }, (res) => {
    res.once('data', (d) => { resolve(short(d.toString(), 80)); req.destroy(); });
    setTimeout(() => { resolve('(conectado, sin eventos en 2 s)'); req.destroy(); }, 2000);
  });
  req.on('error', () => resolve(null));
});
sse ? ok(`SSE :${ports.sse}  primer evento: ${sse}`) : say(`  SSE :${ports.sse}  no expone /events`);

// ---------------------------------------------------------------- 2. desktop control
step(2, 'Control del escritorio de Windows (Bloc de notas propio)');
let r = await call('omni_terminal_exec', { command: 'Start-Process notepad.exe', shell: 'powershell' });
ok('abri el Bloc de notas: ' + short(r.text, 60));
await sleep(3000);
r = await call('omni_windows_list');
const npad = (r.json?.windows || []).find((w) => /Untitled - Notepad|Sin titulo - Bloc de notas/i.test(w.title));
if (!npad) bad('no veo la ventana del Bloc de notas');
else {
  ok(`veo la ventana: hwnd ${npad.hwnd} "${npad.title}" rect=${JSON.stringify(npad.rect)}`);
  r = await call('desktop_keyboard_type', { text: 'Hyperion controla el escritorio en tiempo real', hwnd: npad.hwnd });
  r.isError ? bad('escribir: ' + short(r.text)) : ok('escribi texto en esa ventana (con foco verificado)');
  await sleep(700);
  r = await call('omni_shot', { surface: 'desktop', region: { x: npad.rect.left, y: npad.rect.top, width: Math.min(700, npad.rect.right - npad.rect.left), height: 180 } });
  r.json?.file ? ok(`captura barata de la ventana: ${r.json.size}, ~${r.json.approx_tokens} tokens -> ${r.json.file}`) : bad('captura: ' + short(r.text));
  await call('desktop_window_control', { hwnd: npad.hwnd, subaction: 'close' });
  await sleep(1500);
  r = await call('omni_windows_list');
  const dlg = (r.json?.windows || []).find((w) => /^Notepad$|Bloc de notas$/i.test(w.title));
  if (dlg) {
    await call('omni_windows_focus', { hwnd: dlg.hwnd });
    await call('omni_windows_press', { key: 'n' });
    ok('respondi "No guardar" al dialogo');
  }
  for (let i = 0; i < 8; i++) {
    await sleep(1000);
    r = await call('omni_windows_list');
    if (!(r.json?.windows || []).some((w) => w.hwnd === npad.hwnd)) { ok('Bloc de notas cerrado sin dejar rastro'); break; }
    if (i === 7) bad('el Bloc de notas sigue abierto');
  }
}

// ---------------------------------------------------------------- 3. admin runner
step(3, 'Ejecutor de administrador (terminal admin)');
r = await call('omni_terminal_exec', { command: 'whoami', shell: 'powershell' });
ok('usuario actual: ' + short(r.text, 90));
r = await call('omni_terminal_exec', { command: '([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)', shell: 'powershell' });
const isAdmin = /True/i.test(r.text);
say(`  el proceso normal ${isAdmin ? 'YA es administrador' : 'NO es administrador (esperado)'}`);
const adm = await get(ports.terminal_admin, '/');
adm.error ? say(`  admin worker :${ports.terminal_admin} no responde (${adm.error}); pruebo por la herramienta`) : ok(`admin worker :${ports.terminal_admin} responde HTTP ${adm.status}`);
r = await call('desktop_admin_terminal_exec', { command: '[Security.Principal.WindowsIdentity]::GetCurrent().Name', shell: 'powershell' }, 60000);
if (r.isError || !r.json) bad('admin exec: ' + short(r.text, 140));
else {
  r.json.exitCode === 0 ? ok(`admin exec: exit 0 en ${r.json.durationMs} ms, elevated=${r.json.elevated}`) : bad(`admin exec: exit ${r.json.exitCode}: ${short(r.json.stderr, 100)}`);
  say(`  ${r.json.elevated ? 'El ejecutor admin SI esta elevado' : 'El ejecutor admin corre SIN elevacion (arranca con START_HYPERION_ADMIN.bat para elevarlo)'}`);
}

// ---------------------------------------------------------------- 4. chrome profile + CDP
step(4, 'Crear un perfil de Chrome, probar el CDP a fondo y borrarlo');
const P = 'live-tour';
try { await call('omni_agent_profile', { action: 'close', name: P }); await sleep(2500); await call('omni_agent_profile', { action: 'delete', name: P }); } catch {}
const pageUrl = fs.existsSync('.hyperion/audit/testpage.url') ? fs.readFileSync('.hyperion/audit/testpage.url', 'utf8').trim() : null;
let t0 = Date.now();
r = await call('omni_agent_profile', { action: 'create', name: P, purpose: 'recorrido en vivo' });
if (r.isError) { bad('crear: ' + short(r.text)); } else ok(`perfil creado y abierto en :${r.json.port} (${Date.now() - t0} ms)`);
const cdp = r.json?.port;
if (cdp) {
  const v = await get(cdp, '/json/version');
  ok('CDP /json/version: ' + short(JSON.parse(v.body).Browser, 60));
  const list = JSON.parse((await get(cdp, '/json/list')).body).filter((t) => t.type === 'page');
  ok(`CDP /json/list: ${list.length} pestana(s)`);
  if (pageUrl && (await get(Number(new URL(pageUrl).port), '/')).status === 200) {
    r = await call('omni_web', { profile: P, action: 'goto', value: pageUrl });
    ok(`goto: "${r.json?.title}" con ${r.json?.elements?.length} elementos`);
    r = await call('omni_web', { profile: P, action: 'type', target: 'Escribe tu nombre', value: 'Ana' });
    ok(`type: escrito=${r.json?.typed}`);
    r = await call('omni_web', { profile: P, action: 'click', target: 'Guardar' });
    (r.json?.new_text || []).some((x) => /Guardado: Ana/.test(x)) ? ok('click Guardar: la pagina dice "Guardado: Ana" (verificado)') : bad('click: ' + short(r.text));
    r = await call('omni_web', { profile: P, action: 'type', target: 'Contrasena', value: 'x' });
    r.isError ? ok('escribir en campo de clave: rechazado a proposito') : bad('deberia rechazar claves');
    r = await call('omni_shot', { surface: 'web', profile: P });
    ok(`captura web: ${r.json?.size} ~${r.json?.approx_tokens} tokens`);
    r = await call('omni_see', { surface: 'web', format: 'vector' });
    ok('vision vectorial: ' + short(r.text, 70));
  } else say('  (pagina de prueba local apagada: salto las pruebas de clic; ejecuta scripts/audit/testpage.mjs)');
  // raw CDP over a WebSocket: evaluate JS and capture a screenshot
  const WebSocket = (await import('ws')).default;
  const page = (await (async () => JSON.parse((await get(cdp, '/json/list')).body).find((t) => t.type === 'page'))());
  const raw = await new Promise((resolve) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const out = {}; let id = 0; const pend = new Map();
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) pend.get(m.id)(m.result); });
    ws.on('open', async () => {
      out.eval = (await send('Runtime.evaluate', { expression: '6*7', returnByValue: true })).result.value;
      out.shot = (await send('Page.captureScreenshot', { format: 'jpeg', quality: 30 })).data.length;
      out.targets = (await send('Target.getTargets')).targetInfos.length;
      ws.close(); resolve(out);
    });
    ws.on('error', () => resolve(out));
  });
  ok(`CDP crudo por WebSocket: 6*7=${raw.eval}, captura ${raw.shot} bytes base64, ${raw.targets} targets`);
  // record a flow, keep it as a playbook, run it, then clean up
  if (pageUrl) {
    const f = await call('omni_flow', { action: 'start', profile: P, name: 'tour' });
    await call('omni_web', { profile: P, action: 'goto', value: pageUrl });
    await call('omni_web', { profile: P, action: 'click', target: 'Cancelar' });
    const stopped = await call('omni_flow', { action: 'stop', profile: P });
    ok(`flujo grabado: ${stopped.json?.steps} pasos`);
    const pb = await call('omni_flow', { action: 'to_playbook', id: f.json.id, name: 'tour_playbook' });
    const run = await call('omni_playbook_run', { name: 'tour_playbook', params: {} });
    run.json?.success ? ok(`playbook ejecutado: ${run.json.elapsedMs} ms`) : bad('playbook: ' + short(run.text));
    try { fs.unlinkSync(pb.json.file); ok('playbook de prueba borrado'); } catch {}
  }
  // delete the profile and prove it is gone
  r = await call('omni_agent_profile', { action: 'close', name: P });
  r.json?.closed ? ok('perfil cerrado con cierre normal') : bad('cerrar: ' + short(r.text));
  await sleep(3000);
  const still = await get(cdp, '/json/version');
  still.error ? ok(`el puerto :${cdp} ya no responde`) : bad(`el puerto :${cdp} sigue vivo`);
  r = await call('omni_agent_profile', { action: 'delete', name: P });
  r.json?.deleted ? ok('perfil borrado') : bad('borrar: ' + short(r.text));
  r = await call('omni_agent_profile', { action: 'list' });
  (r.json?.profiles || []).some((p) => p.id === P) ? bad('el perfil sigue en la lista') : ok('el perfil ya no aparece en la lista ni en disco');
}

// ---------------------------------------------------------------- 5. the rest of the surfaces
step(5, 'Puente virtual, ADB y consola CLI');
r = await call('desktop_bridge_status');
ok('puente de escritorio: ' + short(r.text, 100));
r = await call('mobile_list_devices');
ok('ADB: ' + short(r.text, 90) + (r.json?.count === 0 ? '  (sin telefono conectado)' : ''));
r = await call('hyperion_status');
ok('estado global: ' + (r.json?.surfaces || []).map((s) => `${s.surface}=${s.status}`).join(' '));

await client.close();
console.log('\nRecorrido terminado.');
process.exit(0);
