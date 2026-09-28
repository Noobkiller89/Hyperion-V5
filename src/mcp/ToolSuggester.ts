/**
 * "Secretary" for AI agents: given a task in plain words (Spanish or English)
 * it returns the best tools for it, ready to call. Deterministic keyword
 * scoring over a curated table — no model call, so it costs no tokens beyond
 * the short answer, and it can never hallucinate a tool that does not exist.
 */
export interface Suggestion {
  tool: string;
  why: string;
  call: Record<string, unknown>;
  score: number;
}

interface Entry {
  tool: string;
  why: string;
  keywords: string[];
  call: Record<string, unknown>;
}

const TABLE: Entry[] = [
  { tool: 'omni_web', why: 'Act on any web page by visible text in a Hyperion profile (cheap text results, verifies the change).', keywords: ['pagina', 'web', 'sitio', 'navegar', 'click', 'clic', 'abrir enlace', 'buscar en', 'odoo', 'formulario', 'boton', 'menu', 'login', 'iniciar sesion', 'page', 'website', 'button', 'search', 'type', 'escribir', 'estado de cuenta', 'cliente'], call: { action: 'snapshot', profile: '<perfil>' } },
  { tool: 'omni_web', why: 'Save the page (or the own Print view of the site) as PDF with no Windows print dialog: action print_pdf, target = the Print button of the site.', keywords: ['pdf', 'imprimir', 'guardar como pdf', 'comprobante', 'descargar comprobante', 'print', 'save as pdf', 'recibo', 'voucher', 'sin ventana', 'dialogo de impresion'], call: { action: 'print_pdf', target: 'Imprimir', value: '<ruta.pdf>' } },
  { tool: 'omni_web', why: 'Keep a web session alive: action guard presses a button like "Ampliar sesión" whenever it appears (unguard to stop).', keywords: ['sesion', 'se cerro la sesion', 'expira', 'ampliar sesion', 'mantener sesion', 'timeout', 'keep alive', 'session expired', 'stay signed in'], call: { action: 'guard', value: 'Ampliar sesión' } },
  { tool: 'omni_web', why: 'Wait for the user to log in (or for any URL/text) and continue immediately: action wait, until url_leaves.', keywords: ['esperar login', 'cuando entre', 'espera a que', 'wait for login', 'wait until', 'loguee', 'logueate'], call: { action: 'wait', value: 'login', until: 'url_leaves' } },
  { tool: 'omni_web', why: 'Pick an option in a dropdown <select>, also inside iframes: action select, value = option text.', keywords: ['seleccionar', 'lista desplegable', 'combo', 'dropdown', 'select', 'opcion'], call: { action: 'select', value: '<texto de la opcion>' } },
  { tool: 'omni_agent_profile', why: 'Create/open/close dedicated persistent browser profiles (own window and CDP port; never touches the real profile).', keywords: ['perfil', 'profile', 'crear perfil', 'abrir perfil', 'sesion', 'cuenta', 'multiperfil', 'navegador', 'chrome', 'brave', 'edge'], call: { action: 'list' } },
  { tool: 'omni_shot', why: 'Cheap screenshot (~150-250 tokens) of a Hyperion browser profile, the Windows desktop or an Android phone.', keywords: ['captura', 'screenshot', 'pantalla', 'ver la pantalla', 'imagen', 'foto', 'mirar', 'look', 'see the screen', 'como se ve'], call: { surface: 'web' } },
  { tool: 'omni_flow', why: 'Record a browsing flow (thumbnails for the human, text vectors for you) and review it later without image tokens.', keywords: ['grabar', 'flujo', 'flow', 'record', 'repetir', 'secuencia', 'ver el flujo', 'revisar pasos'], call: { action: 'list' } },
  { tool: 'omni_click', why: 'Click what you see on a screenshot: name the grid cell of your last omni_shot (at "C7"); converted to real coordinates for web, desktop or mobile.', keywords: ['coordenadas', 'celda', 'matriz', 'cuadricula', 'clic en la captura', 'click en la imagen', 'donde hago clic', 'grid', 'click on screenshot', 'coordinates', 'coordenadas del celular', 'coordenadas de la pantalla', 'coordenadas del escritorio'], call: { surface: 'desktop', at: 'C7' } },
  { tool: 'omni_see', why: 'Unified vision over web/desktop/mobile with vector, svg or foveated formats.', keywords: ['vision', 'vectorial', 'foveada', 'wireframe', 'svg', 'som-v'], call: { surface: 'web', format: 'vector' } },
  { tool: 'omni_windows_list', why: 'List Windows desktop windows (also on the second virtual desktop).', keywords: ['ventana', 'escritorio', 'windows', 'desktop', 'aplicacion', 'programa', 'app de escritorio', 'virtual desktop'], call: {} },
  { tool: 'omni_windows_click', why: 'Click inside a Windows app.', keywords: ['click en ventana', 'clic en la app', 'presionar boton de windows', 'hacer clic en el escritorio'], call: {} },
  { tool: 'desktop_keyboard_type', why: 'Type text into the focused Windows app.', keywords: ['teclear', 'escribir en la ventana', 'keyboard', 'hotkey', 'atajo', 'portapapeles'], call: {} },
  { tool: 'mobile_list_devices', why: 'Find Android devices over ADB before acting on one.', keywords: ['celular', 'telefono', 'android', 'adb', 'movil', 'mobile', 'phone', 'dispositivo'], call: {} },
  { tool: 'omni_mobile_dump_ui', why: 'Read the Android screen as text (UI hierarchy) instead of an image.', keywords: ['leer pantalla del celular', 'ui del telefono', 'elementos del celular', 'dump'], call: {} },
  { tool: 'omni_mobile_click', why: 'Tap an element on the Android device.', keywords: ['tocar', 'tap', 'presionar en el celular', 'click en el celular'], call: {} },
  { tool: 'mobile_read_otp_sms', why: 'Read the latest OTP code from the phone SMS.', keywords: ['otp', 'codigo sms', 'codigo de verificacion', 'sms', 'token del banco'], call: {} },
  { tool: 'outlook_search_inbox', why: 'Search Outlook desktop mail (replies must use outlook_reply_in_thread; never Save before Send).', keywords: ['correo', 'email', 'outlook', 'bandeja', 'mail', 'inbox'], call: {} },
  { tool: 'outlook_reply_in_thread', why: 'Reply inside an existing Outlook thread.', keywords: ['responder correo', 'contestar', 'reply'], call: {} },
  { tool: 'odoo_search_read', why: 'Query Odoo through its API (faster than clicking when you only need data).', keywords: ['odoo api', 'consultar odoo', 'search_read', 'facturas', 'invoices', 'partner', 'datos de odoo'], call: {} },
  { tool: 'omni_history_list', why: 'Read old conversations from Claude Code, Antigravity, Cursor, Codex, opencode and CLIs.', keywords: ['conversacion anterior', 'historial', 'chat anterior', 'history', 'antigravity', 'cursor', 'codex', 'opencode', 'sesiones anteriores'], call: {} },
  { tool: 'omni_terminal_exec', why: 'Run a command in a terminal with admin powers when needed.', keywords: ['terminal', 'comando', 'powershell', 'cmd', 'shell', 'ejecutar', 'script'], call: {} },
  { tool: 'omni_credential_get', why: 'Get a secret from the dynamic credential vault (never hardcode).', keywords: ['contrasena', 'password', 'credencial', 'token', 'api key', 'secreto'], call: {} },
  { tool: 'hyperion_status', why: 'Live ports, controlled browser and health of every surface.', keywords: ['puerto', 'estado', 'status', 'salud', 'health', 'que esta corriendo', 'ports'], call: {} },
  { tool: 'omni_playbook_run', why: 'Run a precompiled macro/playbook (push-button economy).', keywords: ['playbook', 'macro', 'automatizar', 'rutina', 'repetible'], call: {} },
  { tool: 'omni_tools_catalog', why: 'Full catalog of every tool when nothing above fits.', keywords: ['catalogo', 'que herramientas', 'lista de herramientas', 'tools', 'no se cual'], call: {} },
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface KnownPlaybook {
  name: string;
  description: string;
  surface: string;
}

export function suggestTools(task: string, max = 3, playbooks: KnownPlaybook[] = []): Suggestion[] {
  const t = norm(task);
  const scored: Suggestion[] = [];
  // A playbook already learned for this task beats exploring again (zero exploratory tokens).
  const words = new Set(t.split(/[^a-z0-9]+/).filter((w) => w.length > 3));
  for (const pb of playbooks) {
    const pbWords = norm(`${pb.name} ${pb.description}`).split(/[^a-z0-9]+/).filter((w) => w.length > 3);
    const overlap = pbWords.filter((w) => words.has(w)).length;
    if (overlap >= 2) scored.push({ tool: 'omni_playbook_run', why: `You already learned this: playbook "${pb.name}" (${pb.surface}). Running it costs no exploratory tokens.`, call: { name: pb.name }, score: 10 + overlap });
  }
  for (const e of TABLE) {
    let score = 0;
    for (const k of e.keywords) {
      const nk = norm(k);
      if (t.includes(nk)) score += nk.includes(' ') ? 3 : 2;
    }
    if (score > 0) scored.push({ tool: e.tool, why: e.why, call: e.call, score });
  }
  scored.sort((a, b) => b.score - a.score);
  if (!scored.length) {
    const fallback = TABLE.find((e) => e.tool === 'omni_tools_catalog')!;
    return [{ tool: fallback.tool, why: fallback.why + ' No specific match for that task.', call: fallback.call, score: 0 }];
  }
  return scored.slice(0, max);
}

export const TOOL_TABLE_NAMES = TABLE.map((e) => e.tool);
