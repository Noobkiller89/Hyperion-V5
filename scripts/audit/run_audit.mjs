// Real-world audit harness: drives the REAL MCP server over stdio like any AI client would.
// Usage: node scripts/audit/run_audit.mjs A        (phase A: safe read-only tools)
// Every result is appended to .hyperion/audit/report.json (PASS / FAIL / SKIP + evidence).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import fs from 'node:fs';

const phase = (process.argv[2] || 'A').toUpperCase();
const REPORT = '.hyperion/audit/report.json';
fs.mkdirSync('.hyperion/audit', { recursive: true });
const report = fs.existsSync(REPORT) ? JSON.parse(fs.readFileSync(REPORT, 'utf8')) : [];

const transport = new StdioClientTransport({ command: 'node', args: ['dist/index.js'], env: { ...process.env, HYPERION_AUDIT: '1' }, stderr: 'ignore' });
const client = new Client({ name: 'hyperion-audit', version: '1.0.0' });
await client.connect(transport);

const text = (r) => (r?.content || []).map((c) => c.text || '').join('');
const short = (s, n = 140) => String(s).replace(/\s+/g, ' ').slice(0, n);

function record(entry) {
  const i = report.findIndex((e) => e.id === entry.id);
  if (i >= 0) report[i] = entry; else report.push(entry);
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
  const mark = entry.result === 'PASS' ? 'OK  ' : entry.result === 'FAIL' ? 'FALLA' : 'omit';
  console.log(`${mark} ${entry.id}  ${entry.ms ?? ''}ms  ${entry.evidence || entry.reason || ''}`);
}

/** Calls a tool for real. `check(json,text)` returns a string of evidence or throws. */
async function t(tool, args, check, opts = {}) {
  const id = opts.id || tool;
  const t0 = Date.now();
  try {
    const res = await client.callTool({ name: tool, arguments: args || {} }, undefined, { timeout: opts.timeout || 60000 });
    const ms = Date.now() - t0;
    const body = text(res);
    if (res.isError && !opts.expectError) throw new Error('isError: ' + short(body));
    let json = null;
    try { json = JSON.parse(body); } catch {}
    const evidence = check ? await check(json, body, res) : short(body);
    record({ id, phase, class: opts.cls || 'A', result: 'PASS', ms, evidence: short(evidence, 160) });
    return { json, body, ms };
  } catch (e) {
    record({ id, phase, class: opts.cls || 'A', result: 'FAIL', ms: Date.now() - t0, evidence: short(e.message, 200) });
    return null;
  }
}
const skip = (id, reason, cls = 'C') => record({ id, phase, class: cls, result: 'SKIP', reason });
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

if (phase === 'A') {
  await t('hyperion_status', {}, (j) => { must(j && j.ports, 'sin ports'); return `ports: ${Object.keys(j.ports).length}, perfil controlado: ${JSON.stringify(j.controlled_browser_profile ?? null)}`; });
  await t('hyperion_doctor', {}, (j, b) => { must(b.length > 20, 'salida vacia'); return short(b, 120); }, { timeout: 120000 });
  await t('omni_env_get', {}, (j, b) => { must(b.length > 10, 'vacio'); return short(b, 100); });
  await t('omni_tools_catalog', { domain: 'all' }, (j, b) => { must(b.length > 200, 'catalogo muy corto'); return `${b.length} chars`; });
  await t('omni_tools_catalog', { domain: 'web' }, (j, b) => { must(/omni_web|browser_/.test(b), 'dominio web sin herramientas web'); return `${b.length} chars`; }, { id: 'omni_tools_catalog[web]' });
  await t('omni_suggest', { task: 'abrir el estado de cuenta de un cliente en Odoo' }, (j) => { must(['omni_web', 'omni_playbook_run'].includes(j.suggestions[0].tool), 'primera sugerencia: ' + j.suggestions[0].tool); return j.suggestions.map((s) => s.tool).join(', '); });
  await t('omni_history_discover', {}, (j, b) => { must(Array.isArray(j) || j?.sources || b.length > 2, 'sin fuentes'); return short(b, 140); });
  await t('omni_history_list', { limit: 3 }, (j, b) => short(b, 140));
  await t('omni_playbook_list', {}, (j, b) => short(b, 100));
  await t('omni_playbook_metrics', {}, (j, b) => short(b, 100));
  await t('omni_credential_list', {}, (j, b) => { must(!/password"\s*:\s*"[^*]/i.test(b), 'posible secreto en claro'); return short(b, 100); });
  await t('omni_windows_list', {}, (j, b) => { must(b.length > 5, 'vacio'); return short(b, 100); });
  await t('desktop_list_windows_by_desktop', {}, (j, b) => short(b, 100));
  await t('desktop_mouse_pos', {}, (j, b) => short(b, 80));
  await t('desktop_pixel_color', { x: 10, y: 10 }, (j, b) => short(b, 80));
  await t('desktop_screenshot_fast', {}, (j, b) => `${b.length} chars`);
  await t('desktop_bridge_status', {}, (j, b) => short(b, 100));
  await t('omni_shot', { surface: 'desktop' }, (j) => { must(j.approx_tokens < 400 && fs.existsSync(j.file), 'shot desktop invalido'); return `${j.size} ~${j.approx_tokens} tokens`; }, { id: 'omni_shot[desktop]' });
  await t('omni_shot', { surface: 'desktop', region: { x: 0, y: 0, width: 300, height: 200 } }, (j) => { must(j.size === '300x200', 'recorte: ' + j.size); return `${j.size} ~${j.approx_tokens} tokens`; }, { id: 'omni_shot[desktop,region]' });
  await t('vault_list_assets', {}, (j, b) => short(b, 100));
  await t('template_list', {}, (j, b) => short(b, 100));
  await t('code_list_dir', { dir_path: 'src/browser' }, (j, b) => { must(/AgentProfiles/.test(b), 'no lista AgentProfiles'); return short(b, 80); });
  await t('code_view_file', { file_path: 'package.json', start_line: 1, end_line: 5 }, (j, b) => { must(/name/.test(b), 'sin contenido'); return short(b, 80); });
  await t('code_grep_search', { search_path: 'src/mcp', query: 'suggestTools' }, (j, b) => { must(/ToolSuggester|suggestTools/.test(b), 'no encuentra suggestTools'); return short(b, 80); });
  await t('games_catalog', {}, (j, b) => short(b, 100));
  await t('aera_system_status', {}, (j, b) => short(b, 100));
  await t('omni_pilot_status', {}, (j, b) => short(b, 100));
  await t('mobile_list_devices', {}, (j, b) => short(b, 100));
  await t('omni_agent_profile', { action: 'list' }, (j) => { must(Array.isArray(j.profiles), 'sin profiles'); return `${j.profiles.length} perfiles: ${j.profiles.map((p) => p.id).join(', ')}`; });
  await t('omni_flow', { action: 'list' }, (j) => { must(Array.isArray(j.flows), 'sin flows'); return `${j.flows.length} flujos`; });
  await t('omni_chrome_profile', {}, (j) => { must(Array.isArray(j.browsers), 'sin browsers'); return j.browsers.map((b) => `${b.id}:${b.profiles.length}`).join(' '); });
  await t('omni_button_list', {}, (j, b) => short(b, 100));
  const prompts = await client.listPrompts().catch(() => ({ prompts: [] }));
  record({ id: 'prompt hyperion_guide', phase, class: 'A', ...(prompts.prompts.some((p) => p.name === 'hyperion_guide') ? { result: 'PASS', evidence: 'expuesto como prompt MCP (no como herramienta)' } : { result: 'FAIL', evidence: 'no aparece en listPrompts' }) });
}

if (phase === 'B') {
  const URL = fs.readFileSync('.hyperion/audit/testpage.url', 'utf8').trim();
  const P = 'audit-test';
  const web = (a, o) => t('omni_web', { profile: P, ...a }, o?.check, { cls: 'B', id: o?.id || `omni_web[${a.action}${a.target ? ':' + a.target : ''}]`, expectError: o?.expectError });
  await t('omni_agent_profile', { action: 'delete', name: P }, null, { cls: 'B', id: 'cleanup previo', expectError: true });
  await t('omni_agent_profile', { action: 'create', name: P, purpose: 'auditoria' }, (j) => { must(j.port > 0, 'sin puerto'); return `creado y abierto en :${j.port}`; }, { cls: 'B', id: 'omni_agent_profile[create+open]', timeout: 90000 });
  await t('omni_agent_profile', { action: 'create', name: P }, (j, b) => { must(/already exists/.test(b), 'no rechaza duplicado'); return 'rechaza duplicado'; }, { cls: 'B', id: 'omni_agent_profile[create duplicado]', expectError: true });
  await t('omni_flow', { action: 'start', profile: P, name: 'auditoria' }, (j) => { must(j.id, 'sin id'); globalThis.FLOW = j.id; return j.id; }, { cls: 'B', id: 'omni_flow[start]' });
  await web({ action: 'goto', value: URL }, { check: (j) => { must(/Hyperion Test/.test(j.title || ''), 'titulo: ' + j.title); return `${j.title}, ${j.elements.length} elementos`; } });
  await web({ action: 'snapshot' }, { check: (j) => { must(j.elements.some((e) => /Guardar/.test(e)), 'sin boton Guardar'); return `${j.elements.length} elementos: ${j.elements.slice(0, 4).join(' ; ')}`; } });
  await web({ action: 'click', target: 'Menu' }, { check: (j) => { must(j.changed, 'sin cambio'); return `changed, +${j.added.length}`; } });
  await web({ action: 'click', target: 'Opcion A' }, { check: (j) => { must(j.changed, 'sin cambio tras Opcion A'); return 'changed'; } });
  await web({ action: 'type', target: 'Escribe tu nombre', value: 'Ana' }, { check: (j) => { must(j.typed === true, 'no se escribio: ' + JSON.stringify(j).slice(0, 120)); return `escrito, campo=${j.field_length} chars`; } });
  await web({ action: 'click', target: 'Guardar' }, { check: (j) => { must((j.new_text || []).some((a) => /Guardado: Ana/.test(a)), 'no muestra "Guardado: Ana": ' + JSON.stringify(j).slice(0, 160)); return 'Guardado: Ana visible'; } });
  await web({ action: 'click', target: 'Guardar' }, { id: 'omni_web[click repetido sin cambio]', check: (j) => { must(j.changed === false && j.warning, 'no avisa "sin cambios"'); return 'avisa que nada cambio'; } });
  await web({ action: 'click', target: 'Aceptar' }, { id: 'omni_web[ambiguo Aceptar]', expectError: true, check: (j, b) => { must(/matches 2/.test(b), 'no pide desambiguar: ' + short(b)); return 'pide index'; } });
  await web({ action: 'click', target: 'Aceptar', index: 2 }, { id: 'omni_web[Aceptar index 2]', check: (j) => { must((j.new_text || []).some((a) => /Duplicado 2/.test(a)), 'no fue el segundo: ' + JSON.stringify(j.new_text)); return 'Duplicado 2'; } });
  await web({ action: 'type', target: 'Contrasena', value: 'x' }, { id: 'omni_web[type en password rechazado]', expectError: true, check: (j, b) => { must(/password/i.test(b), 'no rechaza: ' + short(b)); return 'rechazado'; } });
  await web({ action: 'press', value: 'Tab' }, { check: (j) => `changed=${j.changed}` });
  await t('omni_shot', { surface: 'web', profile: P }, (j) => { must(fs.existsSync(j.file) && j.approx_tokens < 400, 'shot'); return `${j.size} ~${j.approx_tokens} tokens`; }, { cls: 'B', id: 'omni_shot[web]' });
  await t('omni_shot', { surface: 'web', profile: P, target: 'Guardar' }, (j) => `${j.size} ~${j.approx_tokens} tokens`, { cls: 'B', id: 'omni_shot[web,target]' });
  await web({ action: 'click', target: 'Ir a otra pagina' }, { check: (j) => { must(/otra/.test(j.url), 'url ' + j.url); return j.url; } });
  await web({ action: 'goto', value: 'no-es-url' }, { id: 'omni_web[goto invalido]', expectError: true, check: (j, b) => { must(/http/.test(b), 'sin mensaje claro'); return 'rechaza'; } });
  await web({ action: 'click', target: 'zzz-no-existe' }, { id: 'omni_web[target inexistente]', expectError: true, check: (j, b) => { must(/Nothing on screen/.test(b), short(b)); return 'mensaje claro'; } });
  await t('omni_flow', { action: 'stop', profile: P }, (j) => { must(j.steps >= 8, 'pasos: ' + j.steps); return `${j.steps} pasos`; }, { cls: 'B', id: 'omni_flow[stop]' });
  await t('omni_flow', { action: 'read', id: globalThis.FLOW }, (j, b) => `${j.steps.length} pasos, ${b.length} chars`, { cls: 'B', id: 'omni_flow[read]' });
  await t('omni_flow', { action: 'read', id: globalThis.FLOW, detail: true }, (j) => { must(j.steps[0].grid?.length === 16, 'sin grid'); return 'grid 16 filas'; }, { cls: 'B', id: 'omni_flow[read detail]' });
  await t('omni_flow', { action: 'shot', id: globalThis.FLOW, step: 1 }, (j) => { must(fs.existsSync(j.file), 'sin miniatura'); return 'miniatura existe'; }, { cls: 'B', id: 'omni_flow[shot]' });
  // legacy tools must follow the active profile
  await t('browser_get_url', {}, (j, b) => { must(/127\.0\.0\.1/.test(b), 'no sigue al perfil activo: ' + short(b)); return short(b, 90); }, { cls: 'B' });
  await t('browser_get_text', {}, (j, b) => { must(/Otra pagina/.test(b), short(b)); return short(b, 60); }, { cls: 'B' });
  await t('omni_overlay_inject', {}, (j, b) => short(b, 80), { cls: 'B' });
  await t('omni_overlay_get', {}, (j, b) => short(b, 80), { cls: 'B' });
  await t('omni_see', { surface: 'web', format: 'vector' }, (j, b) => { must(b.length > 50, 'vacio'); return `${b.length} chars`; }, { cls: 'B', id: 'omni_see[web,vector]' });
  await t('omni_overlay_clear', {}, (j, b) => short(b, 60), { cls: 'B' });
  await t('omni_agent_profile', { action: 'close', name: P }, (j) => { must(j.closed, JSON.stringify(j)); return j.note; }, { cls: 'B', id: 'omni_agent_profile[close]', timeout: 60000 });
  await t('omni_agent_profile', { action: 'delete', name: P }, (j) => { must(j.deleted, 'no borro'); return 'borrado'; }, { cls: 'B', id: 'omni_agent_profile[delete]' });
}

if (phase === 'D') {
  // D1: schema compatibility with strict MCP clients (Gemini/Antigravity, Cursor, VS Code, opencode, Codex...)
  // Full list = what a client sees with --flat-tools (every tool), after the portability layer.
  const flat = new Client({ name: 'hyperion-audit-flat', version: '1.0.0' });
  await flat.connect(new StdioClientTransport({ command: 'node', args: ['dist/index.js', '--flat-tools'], stderr: 'ignore' }));
  const all = (await flat.listTools()).tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
  fs.writeFileSync('.hyperion/audit/all_schemas.json', JSON.stringify(all, null, 1));
  await flat.close();
  const { tools: exposed } = await client.listTools();
  const bad = [];
  const walk = (n, sch) => {
    if (!sch || typeof sch !== 'object') return;
    if (Array.isArray(sch.type)) bad.push(`${n}: type en arreglo`);
    if (sch.oneOf || sch.anyOf || sch.allOf) bad.push(`${n}: oneOf/anyOf/allOf`);
    if (sch.type === 'object' && sch.properties === undefined && !sch.additionalProperties) bad.push(`${n}: objeto sin properties`);
    for (const v of Object.values(sch.properties || {})) walk(n, v);
    if (sch.items) walk(n, sch.items);
  };
  for (const t of all) { if (!/^[a-z0-9_]{1,64}$/.test(t.name)) bad.push(`${t.name}: nombre invalido`); walk(t.name, t.inputSchema); if ((t.description || '').length > 600) bad.push(`${t.name}: descripcion larga`); }
  record({ id: 'compat: esquemas para clientes estrictos', phase, class: 'A', result: bad.length ? 'FAIL' : 'PASS', evidence: bad.length ? `${bad.length} problemas: ${[...new Set(bad)].slice(0, 6).join(' | ')}` : `${all.length} esquemas limpios` });
  record({ id: 'compat: herramientas expuestas por defecto', phase, class: 'A', result: exposed.length <= 40 ? 'PASS' : 'FAIL', evidence: `${exposed.length} expuestas (limite tipico de clientes: 40-128)` });

  // D2: every tool with empty arguments must answer (result or clear error) without hanging or killing the server.
  // Tools with side effects are NEVER called here.
  const NEVER = /^(b2b_|outlook_reply|outlook_cancel|omni_b2b|omni_odoo_reconcile|omni_star|git_ops|desktop_admin|omni_terminal_kill|omni_terminal_spawn|omni_terminal_exec|terminal_|toolchain_run|desktop_window_control|desktop_mouse|desktop_keyboard|desktop_send|desktop_switch|desktop_focus|desktop_clipboard|omni_desktop_switch|omni_switch_desktop|omni_windows_(click|press|focus|clipboard)|gta_|games_(launch|bridge)|omni_banking|mobile_|omni_mobile|omni_sync_auth|omni_pull_voucher|omni_janitor|omni_credential_set|omni_env_save|omni_set_ports|omni_playbook_(run|compile|repair|rollback)|omni_button_press|omni_pilot_(start|stop)|omni_orchestrate|omni_subchief|omni_agent_profile|omni_chrome_profile|omni_web|omni_flow|browser_(click|type|navigate|reload|upload|evaluate|emulate|pdf|vision)|omni_click|omni_type|omni_overlay_click|code_(write|edit)|vault_save|template_save|workflow_record|workflow_sync|omni_chrome_storage_set|omni_terminal_(input|write)|omni_transfer|vision_|omni_clean_layers|omni_see|omni_shot)/;
  const targets = all.filter((t) => !NEVER.test(t.name));
  const skipped = all.filter((t) => NEVER.test(t.name));
  for (const t of skipped) skip(`sweep ${t.name}`, 'efecto externo/estado: no se llama con {} (cubierta por su prueba dirigida o pendiente de permiso)');
  for (const tool of targets) {
    const t0 = Date.now();
    try {
      const r = await client.callTool({ name: tool.name, arguments: {} }, undefined, { timeout: 30000 });
      const body = text(r);
      const req = tool.inputSchema?.required || [];
      if (req.length && !r.isError) record({ id: `sweep ${tool.name}`, phase, class: 'A', result: 'FAIL', ms: Date.now() - t0, evidence: `requiere [${req}] pero acepto {} sin error: ${short(body, 80)}` });
      else record({ id: `sweep ${tool.name}`, phase, class: 'A', result: 'PASS', ms: Date.now() - t0, evidence: (r.isError ? 'error claro: ' : 'ok: ') + short(body, 90) });
    } catch (e) {
      record({ id: `sweep ${tool.name}`, phase, class: 'A', result: 'FAIL', ms: Date.now() - t0, evidence: 'colgo o cayo: ' + short(e.message, 120) });
    }
  }
}

if (phase === 'C') {
  const URL = fs.readFileSync('.hyperion/audit/testpage.url', 'utf8').trim();
  const P = 'audit-pb';
  const PB = 'audit_registrar_nombre';
  const cls = 'B';
  await t('omni_agent_profile', { action: 'delete', name: P }, null, { cls, id: 'cleanup previo', expectError: true });
  await t('omni_agent_profile', { action: 'create', name: P }, (j) => `abierto :${j.port}`, { cls, id: 'omni_agent_profile[create]', timeout: 90000 });
  await t('omni_flow', { action: 'start', profile: P, name: 'registrar nombre' }, (j) => { globalThis.FLOW = j.id; return j.id; }, { cls, id: 'omni_flow[start]' });
  await t('omni_web', { profile: P, action: 'goto', value: URL }, null, { cls, id: 'flow: goto' });
  await t('omni_web', { profile: P, action: 'type', target: 'Escribe tu nombre', value: 'Ana' }, null, { cls, id: 'flow: type' });
  await t('omni_web', { profile: P, action: 'click', target: 'Guardar' }, (j) => { must((j.new_text || []).some((x) => /Guardado: Ana/.test(x)), 'sin Guardado: Ana'); return 'Guardado: Ana'; }, { cls, id: 'flow: click' });
  await t('omni_flow', { action: 'stop', profile: P }, (j) => { must(/to_playbook/.test(j.hint || ''), 'sin sugerencia de guardar como playbook'); return `${j.steps} pasos + sugiere guardarlo`; }, { cls, id: 'omni_flow[stop]' });
  await t('omni_flow', { action: 'to_playbook', id: globalThis.FLOW, name: PB }, (j) => { must(j.parameters && Object.keys(j.parameters).length === 1, 'parametros: ' + JSON.stringify(j.parameters)); return `${j.steps} pasos, parametro: ${Object.keys(j.parameters)}`; }, { cls, id: 'omni_flow[to_playbook]' });
  await t('omni_playbook_list', {}, (j) => { must(j.playbooks.some((p) => p.name === PB && /playbooks[\\/]web[\\/]/.test(p.filePath)), 'no aparece o no esta en la carpeta web'); return 'aparece, en carpeta web'; }, { cls, id: 'omni_playbook_list[nuevo, por superficie]' });
  await t('omni_suggest', { task: 'necesito registrar un nombre en la pagina' }, (j) => { must(j.suggestions[0].tool === 'omni_playbook_run' && j.suggestions[0].call.name === PB, 'no sugiere el playbook aprendido: ' + j.suggestions[0].tool); return 'sugiere el playbook aprendido primero'; }, { cls, id: 'omni_suggest[playbook aprendido]' });
  await t('omni_playbook_run', { name: PB, params: { nombre_o_placeholder: 'x' } }, (j, b) => { must(j.success === false && /Missing playbook parameter/.test(b), 'no exige el parametro: ' + short(b)); return 'exige el parametro'; }, { cls, id: 'omni_playbook_run[sin parametro]' });
  const key = Object.keys(JSON.parse(fs.readFileSync(`.hyperion/learned_skills/playbooks/web/${PB}.json`, 'utf8')).parameters)[0];
  await t('omni_web', { profile: P, action: 'goto', value: URL }, null, { cls, id: 'reset pagina' });
  await t('omni_playbook_run', { name: PB, params: { [key]: 'Luis' } }, (j) => { must(j.success === true, short(JSON.stringify(j))); return `ok en ${j.elapsedMs}ms, ~${j.tokensSaved} tokens estimados`; }, { cls, id: 'omni_playbook_run[con parametro]' });
  await t('omni_web', { profile: P, action: 'snapshot', query: 'Guardado' }, null, { cls, id: 'verificar resultado' });
  await t('browser_get_text', {}, (j, b) => { must(/Guardado: Luis/.test(b), 'el playbook no dejo "Guardado: Luis": ' + short(b, 100)); return 'la pagina dice Guardado: Luis (verificado)'; }, { cls, id: 'playbook: resultado real en la pagina' });
  await t('omni_playbook_metrics', {}, (j) => { must(j.totalExecutions >= 1, 'no cuenta la ejecucion'); return `ejecuciones=${j.totalExecutions}`; }, { cls, id: 'omni_playbook_metrics[tras ejecutar]' });
  await t('omni_playbook_run', { name: 'no_existe_xyz' }, (j) => { must(j.success === false && /not found/.test(j.error), short(JSON.stringify(j))); return 'error claro'; }, { cls, id: 'omni_playbook_run[inexistente]' });
  await t('omni_button_press', { button: 'system:ping' }, (j, b) => short(b, 90), { cls, id: 'omni_button_press[system:ping]' });
  await t('omni_playbook_run', { name: 'system:ping' }, (j) => { must(j.success, short(JSON.stringify(j))); return 'ok'; }, { cls, id: 'omni_playbook_run[system:ping]' });
  await t('omni_playbook_rollback', { name: 'no_existe_xyz' }, (j, b) => short(b, 90), { cls, id: 'omni_playbook_rollback[inexistente]', expectError: true });
  // compile: source injection safety
  await t('omni_playbook_compile', { name: 'audit_inyeccion', description: 'con "comillas" y \ barra', surface: 'web', steps: [{ type: 'navigate', value: 'https://example.com/?q="x"' }] }, (j) => { const src = fs.readFileSync(j.filePath, 'utf8'); must(src.includes('\\"comillas\\"'), 'descripcion sin escapar'); return 'codigo generado con escape correcto'; }, { cls, id: 'omni_playbook_compile[escape]' });
  await t('omni_agent_profile', { action: 'close', name: P }, null, { cls, id: 'close' });
  await new Promise((r) => setTimeout(r, 3000));
  await t('omni_agent_profile', { action: 'delete', name: P }, null, { cls, id: 'delete' });
  for (const f of [`web/${PB}.json`, 'audit_inyeccion.ts']) { try { fs.unlinkSync(`.hyperion/learned_skills/playbooks/${f}`); } catch {} }
}

if (phase === 'E') {
  const cls = 'B';
  const TMP = 'C:/Hyperion V5/.hyperion/audit/tmp_e';
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  // --- terminal
  await t('omni_terminal_exec', { command: 'echo hola-auditoria' }, (j, b) => { must(/hola-auditoria/.test(b), short(b)); return 'echo ok'; }, { cls });
  await t('omni_terminal_exec', { command: 'Write-Output (1+2)', shell: 'powershell' }, (j, b) => { must(/3/.test(b), short(b)); return 'powershell ok'; }, { cls, id: 'omni_terminal_exec[powershell]' });
  await t('omni_terminal_exec', { command: 'exit 7', shell: 'powershell' }, (j, b) => { must(/7/.test(b), 'no informa el codigo de salida: ' + short(b)); return 'informa codigo 7'; }, { cls, id: 'omni_terminal_exec[codigo de salida]', expectError: true });
  await t('omni_terminal_exec', { command: 'Start-Sleep 8', shell: 'powershell', timeout_ms: 2000 }, (j, b) => { must(/timed out|timeout|"timedOut":\s*true/i.test(b), 'no dice timeout: ' + short(b)); return 'timeout claro'; }, { cls, id: 'omni_terminal_exec[timeout]', expectError: true });
  const sp = await t('omni_terminal_spawn', { command: 'ping -n 4 127.0.0.1' }, (j) => { must(j.task_id || j.taskId, 'sin task_id'); return `task ${j.task_id || j.taskId}`; }, { cls });
  const tid = sp?.json?.task_id || sp?.json?.taskId;
  if (tid) {
    await t('omni_terminal_list', {}, (j, b) => { must(b.includes(tid), 'no lista la tarea'); return 'lista la tarea'; }, { cls });
    const rd = await t('omni_terminal_spawn', { command: '$l = Read-Host; Write-Output ("got:" + $l)' }, (j) => `task ${j.task_id}`, { cls, id: 'omni_terminal_spawn[lee stdin]' });
    const rid = rd?.json?.task_id;
    if (rid) {
      await new Promise((r) => setTimeout(r, 1500));
      await t('omni_terminal_write', { task_id: rid, text: 'hola', newline: true }, (j) => { must(j.success, 'no escribio'); return 'escrito'; }, { cls });
      await new Promise((r) => setTimeout(r, 1500));
      await t('omni_terminal_logs', { task_id: rid }, (j, b) => { must(/got:hola/.test(b), 'el proceso no recibio el texto: ' + short(b)); return 'el proceso recibio "hola"'; }, { cls, id: 'omni_terminal_write[verificado en logs]' });
    }
    await t('omni_terminal_status', { task_id: tid }, (j, b) => short(b, 90), { cls });
    await new Promise((r) => setTimeout(r, 4500));
    await t('omni_terminal_logs', { task_id: tid }, (j, b) => { must(/Reply from|127\.0\.0\.1/i.test(b), 'sin salida: ' + short(b)); return 'salida capturada'; }, { cls });
  }
  await t('omni_terminal_status', { task_id: 'no-existe' }, (j, b) => short(b, 90), { cls, id: 'omni_terminal_status[inexistente]', expectError: true });
  // --- visual diff: same screenshot vs a different one
  const sh1 = await t('desktop_screenshot_fast', { raw: true }, (j) => { must(j.base64, 'sin imagen'); return 'captura raw'; }, { cls, id: 'captura raw (para visual_diff)' });
  if (sh1?.json?.base64) {
    await t('omni_visual_diff', { image_a: sh1.json.base64, image_b: sh1.json.base64 }, (j) => { must(j.distance === 0 && j.changed === false, JSON.stringify(j)); return 'misma imagen: distancia 0'; }, { cls, id: 'omni_visual_diff[igual]' });
    const bl = (await import('sharp')).default;
    const other = (await bl({ create: { width: 640, height: 360, channels: 3, background: '#000' } }).png().toBuffer()).toString('base64');
    await t('omni_visual_diff', { image_a: sh1.json.base64, image_b: other }, (j) => { must(j.changed === true, 'no detecta diferencia: ' + JSON.stringify(j)); return `distinta: distancia ${j.distance}, similitud ${j.similarityPercent}%`; }, { cls, id: 'omni_visual_diff[distinta]' });
  }
  // --- code tools (only inside the audit temp folder)
  await t('code_write_file', { file_path: `${TMP}/nota.txt`, content: ['linea1', 'linea2', 'linea3', ''].join(String.fromCharCode(10)) }, (j, b) => { must(fs.existsSync(`${TMP}/nota.txt`), 'no creo el archivo'); return 'creado'; }, { cls });
  await t('code_write_file', { file_path: `${TMP}/nota.txt`, content: 'x' }, (j, b) => { must(/exist|overwrite/i.test(b), 'sobrescribio sin overwrite: ' + short(b)); return 'protege contra sobrescritura'; }, { cls, id: 'code_write_file[sin overwrite]', expectError: true });
  await t('code_edit_file', { file_path: `${TMP}/nota.txt`, target_content: 'linea2', replacement_content: 'LINEA-DOS' }, (j, b) => { must(fs.readFileSync(`${TMP}/nota.txt`, 'utf8').includes('LINEA-DOS'), 'no edito'); return 'editado'; }, { cls });
  await t('code_edit_file', { file_path: `${TMP}/nota.txt`, target_content: 'no-esta-esto', replacement_content: 'x' }, (j, b) => { must(/not found|no encontr|not match/i.test(b) || j?.success === false, 'no avisa: ' + short(b)); return 'avisa que no encontro'; }, { cls, id: 'code_edit_file[objetivo inexistente]', expectError: true });
  await t('code_view_file', { file_path: '../../etc/passwd-inexistente' }, (j, b) => short(b, 90), { cls, id: 'code_view_file[ruta inexistente]', expectError: true });
  // --- templates / vault / workflow with throw-away data
  await t('template_save', { id: 'audit:prueba', domain: 'audit', name: 'Prueba auditoria', subject: 'Hola {{nombre}}', body: 'Cuerpo para {{nombre}}' }, (j, b) => short(b, 80), { cls });
  await t('template_render', { template_id: 'audit:prueba', variables: { nombre: 'Ana' } }, (j, b) => { must(/Hola Ana/.test(b), short(b)); return 'render con variables'; }, { cls });
  fs.writeFileSync(`${TMP}/asset_prueba.txt`, 'prueba');
  const va = await t('vault_save_asset', { source_path: `${TMP}/asset_prueba.txt`, category: 'audit', tags: ['audit'] }, (j, b) => short(b, 90), { cls });
  // --- clipboard round trip
  await t('desktop_clipboard_atomic', { action: 'set', text: 'portapapeles-auditoria' }, (j, b) => short(b, 80), { cls });
  await t('desktop_clipboard_atomic', { action: 'get' }, (j, b) => { must(/portapapeles-auditoria/.test(b), short(b)); return 'lee lo que escribio'; }, { cls, id: 'desktop_clipboard_atomic[get]' });
  // --- desktop actions on our own Notepad window
  await t('omni_terminal_exec', { command: 'Start-Process notepad.exe', shell: 'powershell' }, null, { cls, id: 'abrir Bloc de notas (preparacion)' });
  await new Promise((r) => setTimeout(r, 2500));
  let hwnd = null;
  await t('omni_windows_list', {}, (j) => { const w = j.windows.find((x) => /Untitled - Notepad|Sin titulo - Bloc de notas/i.test(x.title)); must(w, 'no aparece el Bloc de notas en la lista'); hwnd = w.hwnd; return `hwnd ${hwnd}: ${w.title}`; }, { cls, id: 'omni_windows_list[ve el Bloc de notas]' });
  if (hwnd) {
    await t('desktop_keyboard_type', { text: 'hola auditoria', hwnd }, (j, b) => short(b, 60), { cls, id: 'desktop_keyboard_type[con hwnd, seguro]' });
    await new Promise((r) => setTimeout(r, 500));
    await t('omni_shot', { surface: 'desktop', region: { x: 0, y: 0, width: 800, height: 400 } }, (j) => `${j.size} ~${j.approx_tokens} tokens`, { cls, id: 'omni_shot[desktop,ventana]' });
    await t('desktop_window_control', { hwnd, subaction: 'close' }, (j, b) => short(b, 60), { cls, id: 'cerrar Bloc de notas (cierre normal)' });
    await new Promise((r) => setTimeout(r, 1200));
    // an unsaved-changes dialog may appear: answer "No guardar" with the keyboard (N)
    const dlgW = await t('omni_windows_list', {}, (j) => { const d = j.windows.find((x) => /^Notepad$|Bloc de notas$/i.test(x.title)); return d ? `dialogo de guardar: hwnd ${d.hwnd}` : 'sin dialogo'; }, { cls, id: 'estado tras cerrar' });
    const d = dlgW?.json?.windows?.find((x) => /^Notepad$|Bloc de notas$/i.test(x.title));
    if (d) {
      await t('omni_windows_focus', { hwnd: d.hwnd }, null, { cls, id: 'enfocar dialogo Guardar' });
      await t('omni_windows_press', { key: 'n' }, (j, b) => short(b, 60), { cls, id: 'responder "No guardar" (tecla N)' });
      // The window needs a moment to disappear after answering the dialog: poll up to ~8 s.
      let gone = false;
      for (let i = 0; i < 8 && !gone; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const l = await client.callTool({ name: 'omni_windows_list', arguments: {} });
        try { gone = !JSON.parse(text(l)).windows.some((x) => x.hwnd === hwnd); } catch {}
      }
      record({ id: 'Bloc de notas cerrado del todo', phase, class: cls, result: gone ? 'PASS' : 'FAIL', evidence: gone ? 'cerrado sin guardar' : 'sigue abierto ' + hwnd });
    }
  }
}

if (phase === 'F') {
  const cls = 'A';
  // Enterprise tools: READ ONLY, and only counts are printed (never customer data).
  const sr = await t('odoo_search_read', { model: 'res.partner', domain: [], fields: ['id'], limit: 2 }, (j, b) => { const rows = Array.isArray(j) ? j : j?.records || j?.result || []; must(Array.isArray(rows), 'formato inesperado: ' + short(b, 80)); return `${rows.length} registros (solo conteo)`; }, { cls, timeout: 45000 });
  const rows = Array.isArray(sr?.json) ? sr.json : sr?.json?.records || sr?.json?.result || [];
  if (rows[0]?.id) await t('odoo_get_partner', { partner_id: rows[0].id }, (j, b) => { must(b.length > 10, 'vacio'); return `ficha recibida (${b.length} chars, no se imprime)`; }, { cls });
  await t('odoo_get_invoices', { state: 'posted' }, (j, b) => `${b.length} chars (no se imprime)`, { cls, timeout: 45000 });
  await t('odoo_search_read', { model: 'modelo.que.no.existe', limit: 1 }, (j, b) => short(b, 90), { cls, id: 'odoo_search_read[modelo inexistente]', expectError: true });
  await t('outlook_search_inbox', { limit: 2 }, (j, b) => `${b.length} chars (no se imprime)`, { cls, timeout: 60000 });
  await t('omni_env_list', {}, (j, b) => short(b, 80), { cls });
  await t('omni_env_save', { name: 'audit_test_preset' }, (j, b) => short(b, 80), { cls: 'B' });
  for (const f of ['audit_test_preset.preset.json']) { try { fs.unlinkSync(`.hyperion/learned_skills/environments/${f}`); } catch {} }
  await t('omni_credential_get', { service: 'test_service', key: 'api_token' }, (j, b) => { must(!/"value"\s*:\s*"[A-Za-z0-9]{8,}"/.test(b) && /\*/.test(b), 'no esta enmascarado: ' + short(b, 60)); return 'enmascarado por defecto'; }, { cls });
  await t('omni_credential_get', { service: 'no_existe', key: 'x' }, (j, b) => short(b, 80), { cls, id: 'omni_credential_get[inexistente]', expectError: true });
}

await client.close();
process.exit(0);
