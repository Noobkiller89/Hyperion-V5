// Hyperion agent profiles: dedicated persistent browser profiles for AI agents
// (e.g. "Hyperion Work Agent"). Own window + CDP port; never touches the real profile.
(function () {
  const anchor = document.getElementById('chrome-footer');
  if (!anchor) return;

  // Two rows (not one long one): the picker+actions can get tight next to "+ Crear perfil
  // Hyperion" in a narrow card, and a single flex row with no wrap just clips it at the edge.
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:100%;margin-top:6px;';
  bar.innerHTML =
    '<select id="select-agent-profile" class="form-input" style="font-size:11px;padding:2px 6px;flex:1 1 100px;min-width:0;" title="Perfiles Hyperion para agentes IA"><option value="">Perfiles Hyperion...</option></select>' +
    '<button id="btn-agent-open" class="btn btn--secondary btn--xs">Abrir</button>' +
    '<button id="btn-agent-close" class="btn btn--secondary btn--xs">Cerrar</button>' +
    '<button id="btn-agent-delete" class="btn btn--secondary btn--xs" title="Borra solo este perfil de Hyperion">Borrar</button>' +
    '<button id="btn-agent-new" class="btn btn--primary btn--xs" style="flex:1 1 100%;">+ Crear perfil Hyperion</button>';
  (anchor.firstElementChild || anchor).insertAdjacentElement('afterend', bar);

  const status = document.createElement('div');
  status.id = 'agent-profile-status';
  status.style.cssText = 'font-size:11px;opacity:.8;width:100%;';
  bar.insertAdjacentElement('afterend', status);

  const dlg = document.createElement('dialog');
  dlg.id = 'dlg-agent-profile';
  dlg.style.cssText = 'max-width:520px;width:92vw;border-radius:10px;padding:16px;background:var(--bg-panel,#161a22);color:var(--text-primary,#e8ecf3);border:1px solid var(--border-color,#2b3242);';
  dlg.innerHTML =
    '<form method="dialog" id="frm-agent-profile" style="display:flex;flex-direction:column;gap:8px;font-size:12px;">' +
    '<h3 style="margin:0;font-size:14px;">Crear perfil Hyperion</h3>' +
    '<label>Nombre<input id="ap-name" class="form-input" placeholder="Hyperion Work Agent" required></label>' +
    '<label>Navegador<select id="ap-browser" class="form-input"><option value="chrome">Chrome</option><option value="chromium">Chromium</option><option value="brave">Brave</option><option value="edge">Edge</option></select></label>' +
    '<label>Para que sirve<input id="ap-purpose" class="form-input" placeholder="Trabajo, redes sociales, finanzas..."></label>' +
    '<details><summary style="cursor:pointer;opacity:.85;">Opciones avanzadas (paginas de inicio, flags, headless, copiar de otro perfil)</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
    '<label>Paginas al abrir (una por linea)<textarea id="ap-urls" class="form-input" rows="2" placeholder="https://example.com"></textarea></label>' +
    '<label>Flags extra (uno por linea, ej. --lang=es)<textarea id="ap-args" class="form-input" rows="2"></textarea></label>' +
    '<label style="display:flex;gap:6px;align-items:center;"><input type="checkbox" id="ap-headless"> Sin ventana (headless)</label>' +
    '<fieldset style="border:1px solid var(--border-color,#2b3242);border-radius:6px;padding:8px;">' +
    '<legend>Copiar informacion de un perfil existente (opcional)</legend>' +
    '<select id="ap-copy-from" class="form-input"><option value="">No copiar: empezar limpio e iniciar sesion una vez</option></select>' +
    '<div id="ap-copy-items" style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;">' +
    '<label><input type="checkbox" value="passwords"> Contrasenas</label>' +
    '<label><input type="checkbox" value="cookies"> Sesiones (cookies)</label>' +
    '<label><input type="checkbox" value="bookmarks"> Marcadores</label>' +
    '<label><input type="checkbox" value="history"> Historial</label>' +
    '<label><input type="checkbox" value="autofill"> Autocompletar / tarjetas</label>' +
    '<label><input type="checkbox" value="preferences"> Preferencias</label>' +
    '<label><input type="checkbox" value="extensions"> Extensiones</label>' +
    '<label><input type="checkbox" value="sitedata"> Datos de sitios</label>' +
    '</div>' +
    '<div style="opacity:.7;margin-top:6px;">Solo se lee el perfil original, nunca se modifica. Cierra ese navegador antes de copiar; Chrome puede pedir verificar la cuenta la primera vez.</div>' +
    '</fieldset>' +
    '</div></details>' +
    '<div style="display:flex;gap:6px;justify-content:flex-end;">' +
    '<button type="button" id="ap-cancel" class="btn btn--secondary btn--xs">Cancelar</button>' +
    '<button type="submit" id="ap-create" class="btn btn--primary btn--xs">Crear y abrir</button>' +
    '</div></form>';
  document.body.appendChild(dlg);

  const $ = (id) => document.getElementById(id);
  const say = (msg) => {
    status.textContent = msg;
  };
  const api = async (body) => {
    const res = await fetch('/api/agent-profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  async function refresh(selectId) {
    const data = await (await fetch('/api/agent-profiles')).json();
    const sel = $('select-agent-profile');
    const current = selectId || sel.value;
    sel.innerHTML =
      '<option value="">Perfiles Hyperion...</option>' +
      (data.profiles || [])
        .map((p) => `<option value="${p.id}"${p.id === current ? ' selected' : ''}>${p.name} (${p.browser})${p.port ? ' - abierto :' + p.port : ''}</option>`)
        .join('');
  }

  async function fillCopySources() {
    const data = await (await fetch('/api/browser/profiles?running=0')).json();
    const sel = $('ap-copy-from');
    sel.innerHTML =
      '<option value="">No copiar: empezar limpio e iniciar sesion una vez</option>' +
      (data.browsers || [])
        .filter((b) => b.installed && b.profiles.length)
        .map(
          (b) =>
            `<optgroup label="${b.name}">` +
            b.profiles.map((p) => `<option value="${b.id}|${p.folder}">${p.name} (${p.folder})${p.email ? ' - ' + p.email : ''}</option>`).join('') +
            '</optgroup>'
        )
        .join('');
  }

  const lines = (v) =>
    v
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  $('btn-agent-new').addEventListener('click', async () => {
    await fillCopySources();
    dlg.showModal();
  });
  $('ap-cancel').addEventListener('click', () => dlg.close());

  $('frm-agent-profile').addEventListener('submit', async (e) => {
    e.preventDefault();
    const copy = $('ap-copy-from').value;
    const items = [...document.querySelectorAll('#ap-copy-items input:checked')].map((i) => i.value);
    const body = {
      action: 'create',
      name: $('ap-name').value.trim(),
      browser: $('ap-browser').value,
      purpose: $('ap-purpose').value.trim(),
      settings: { startUrls: lines($('ap-urls').value), extraArgs: lines($('ap-args').value), headless: $('ap-headless').checked },
    };
    if (copy && items.length) {
      const [browser, folder] = copy.split('|');
      body.copyFrom = { browser, folder, items };
    }
    say('Creando perfil...');
    const out = await api(body);
    dlg.close();
    if (!out.success) return say('Error: ' + out.error);
    const failed = out.copyReport && out.copyReport.failed.length;
    say(
      `Perfil "${out.name}" creado y abierto${out.port ? ' con CDP en :' + out.port : ''}.` +
        (out.copyReport ? ` Copiado: ${out.copyReport.copied.join(', ') || 'nada'}${failed ? ' | Fallo: ' + out.copyReport.failed.map((f) => f.item).join(', ') + ' (cierra el navegador origen y crea de nuevo)' : ''}` : ' Inicia sesion una vez en la ventana que se abrio.')
    );
    refresh(out.id);
  });

  $('btn-agent-open').addEventListener('click', async () => {
    const name = $('select-agent-profile').value;
    if (!name) return say('Elige un perfil Hyperion');
    say('Abriendo...');
    const out = await api({ action: 'open', name });
    say(out.success ? `Abierto con CDP en :${out.port}` : 'Error: ' + out.error);
    refresh();
  });
  $('btn-agent-close').addEventListener('click', async () => {
    const name = $('select-agent-profile').value;
    if (!name) return say('Elige un perfil Hyperion');
    const out = await api({ action: 'close', name });
    say(out.success ? out.note : 'Error: ' + out.error);
    refresh();
  });
  $('btn-agent-delete').addEventListener('click', async () => {
    const name = $('select-agent-profile').value;
    if (!name) return say('Elige un perfil Hyperion');
    if (!window.confirm('Se borra solo el perfil Hyperion "' + name + '" (sus sesiones guardadas). Tu navegador real no se toca. ¿Continuar?')) return;
    const out = await api({ action: 'delete', name });
    say(out.success ? 'Perfil borrado' : 'Error: ' + out.error);
    refresh();
  });


  // Flows: recorded browsing flows. Humans see real thumbnails; AIs read the compact vector text.
  const flowBar = document.createElement('div');
  flowBar.style.cssText = 'display:flex;align-items:center;gap:6px;width:100%;margin-top:6px;';
  flowBar.innerHTML =
    '<select id="select-flow" class="form-input" style="font-size:11px;padding:2px 6px;flex:1;"><option value="">Flujos grabados...</option></select>' +
    '<button id="btn-flow-view" class="btn btn--secondary btn--xs">Ver flujo</button>';
  status.insertAdjacentElement('afterend', flowBar);
  const fdlg = document.createElement('dialog');
  fdlg.style.cssText = 'max-width:900px;width:94vw;max-height:90vh;overflow:auto;border-radius:10px;padding:16px;background:var(--bg-panel,#161a22);color:var(--text-primary,#e8ecf3);border:1px solid var(--border-color,#2b3242);';
  document.body.appendChild(fdlg);

  async function refreshFlows() {
    const data = await (await fetch('/api/flows')).json();
    $('select-flow').innerHTML =
      '<option value="">Flujos grabados...</option>' +
      (data.flows || []).map((f) => `<option value="${f.id}">${f.name} - ${f.profile} (${f.steps} pasos)</option>`).join('');
  }
  $('btn-flow-view').addEventListener('click', async () => {
    const id = $('select-flow').value;
    if (!id) return say('Elige un flujo');
    const data = await (await fetch('/api/flows/' + id)).json();
    if (!data.success) return say('Error: ' + data.error);
    fdlg.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;"><h3 style="margin:0;font-size:14px;">${data.meta.name}</h3><button id="flow-close" class="btn btn--secondary btn--xs">Cerrar</button></div>` +
      data.steps
        .map(
          (st) =>
            `<div style="display:flex;gap:10px;margin-top:10px;font-size:12px;"><img src="/api/flows/${id}/${String(st.n).padStart(3, '0')}.jpg" style="width:320px;border-radius:6px;border:1px solid var(--border-color,#2b3242);">` +
            `<div><b>${st.n}. ${st.action}</b> ${st.target || st.value || ''}<br><span style="opacity:.7;">${st.title || ''}</span><br><span style="opacity:.7;">${st.url || ''}</span>` +
            `${st.changed ? '' : '<br><b style="color:#e5a000;">Sin cambios</b>'}` +
            `${st.added && st.added.length ? '<br>Nuevo: ' + st.added.slice(0, 6).map((a) => a.split('|').pop()).join(', ') : ''}</div></div>`
        )
        .join('');
    fdlg.showModal();
    $('flow-close').addEventListener('click', () => fdlg.close());
  });
  refreshFlows();

  refresh();
})();
