// Wires the 3 cards that are not part of the original "Triple Viewport" (real Chrome/Desktop/
// Android): the AI's own virtual desktop, its own headless Chrome, and the elevated admin
// terminal. Each reuses infrastructure that already exists for the real surfaces instead of
// inventing a second one (same /api/stream/frame/:surface the real cards use, same
// /api/swarm/virtual-chrome toggle the Chrome CDP card's own button already calls).
import { fetchSurfaceFrame } from './viewport-renderer.js';
import { showToast } from './badge-interactor.js';

function setPill(id, online, onLabel, offLabel) {
  const pill = document.getElementById(id);
  if (!pill) return;
  pill.classList.remove('status-pill--connecting');
  pill.classList.toggle('status-pill--online', online);
  pill.classList.toggle('status-pill--offline', !online);
  const span = pill.querySelector('span:last-child');
  if (span) span.textContent = online ? onLabel : offLabel;
}

function setupVirtualDesktopCard() {
  // Honesty note: Windows composites only the ACTIVE virtual desktop to the real display — there
  // is no separate framebuffer for an inactive one to read, so a "live" auto-refreshing feed here
  // would either (a) silently just mirror whatever desktop the user is actually on (indistinguishable
  // from the real Desktop Win32 card, and wrong the moment they're on desktop 1), or (b) have to
  // switch the user's real screen to desktop 2 every 2 seconds forever, which is far more disruptive
  // than useful. So this is capture-on-demand only: one explicit switch, one screenshot, one switch
  // back, each time the user asks for it — never a background poll.
  const pill = () =>
    fetch('/api/desktop/desktops')
      .then((r) => r.json())
      .then((d) => setPill('status-pill-desktop_virtual', !!d?.success, 'BRIDGE ONLINE', 'OFFLINE'))
      .catch(() => {});
  pill();
  setInterval(pill, 5000);

  const btn = document.getElementById('btn-capture-desktop_virtual');
  const img = document.getElementById('img-desktop_virtual');
  const note = document.getElementById('desktop_virtual-note');
  const meta = document.getElementById('meta-desktop_virtual');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    showToast('Cambiando a tu escritorio 2 un instante para capturarlo...');
    try {
      const before = await (await fetch('/api/desktop/desktops')).json();
      const original = before?.activeDesktop || 1;
      if (original !== 2) {
        await fetch('/api/desktop/switch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ desktopId: 2 }) });
        await new Promise((r) => setTimeout(r, 600));
      }
      const frameRes = await fetch('/api/stream/frame/desktop_virtual?force=true');
      const frame = await frameRes.json();
      if (original !== 2) {
        await fetch('/api/desktop/switch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ desktopId: original }) });
      }
      if (frame?.dataUrl) {
        img.src = frame.dataUrl;
        img.style.display = '';
        if (note) note.style.display = 'none';
        if (meta) meta.textContent = `${frame.width}x${frame.height} px • captura del ${new Date(frame.timestamp).toLocaleTimeString()} (no en vivo)`;
        showToast('Captura del escritorio 2 lista. Volviste a tu escritorio.');
      } else {
        showToast('No se pudo capturar.');
      }
    } catch (e) {
      showToast(`Error: ${e.message}`);
    } finally {
      btn.disabled = false;
    }
  });
}

function setupVirtualChromeCard() {
  const btn = document.getElementById('btn-virtual-chrome-card');
  let active = false;

  const updateUI = (isActive) => {
    active = isActive;
    if (btn) btn.textContent = active ? 'Detener' : 'Iniciar';
    setPill('status-pill-chrome_virtual', active, 'ONLINE', 'OFFLINE');
  };

  const poll = () =>
    fetch('/api/swarm/status')
      .then((r) => r.json())
      .then((data) => { if (data?.virtualChrome?.active !== undefined) updateUI(data.virtualChrome.active); })
      .catch(() => {});

  poll();
  setInterval(poll, 3000);
  setInterval(() => { if (active) fetchSurfaceFrame('chrome_virtual'); }, 2000);

  if (btn) {
    btn.addEventListener('click', async () => {
      const nextAction = active ? 'stop' : 'launch';
      showToast(active ? 'Deteniendo Chrome Virtual Headless...' : 'Iniciando Chrome Virtual Headless...');
      try {
        const res = await fetch('/api/swarm/virtual-chrome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: nextAction }),
        });
        const data = await res.json();
        if (data.success) {
          updateUI(nextAction === 'launch');
          if (nextAction === 'launch') fetchSurfaceFrame('chrome_virtual');
        } else {
          showToast(`Error: ${data.error || 'no se pudo cambiar el estado'}`);
        }
      } catch (e) {
        showToast(`Error: ${e.message}`);
      }
    });
  }
}

function setupAdminTerminalCard() {
  const output = document.getElementById('admin-terminal-output');
  const input = document.getElementById('admin-terminal-input');
  const shellSelect = document.getElementById('admin-terminal-shell');
  const btn = document.getElementById('btn-admin-terminal-run');
  if (!output || !input || !btn) return;

  const append = (text) => {
    output.textContent += (output.textContent.endsWith('\n') || !output.textContent ? '' : '\n') + text;
    output.scrollTop = output.scrollHeight;
  };

  const run = async () => {
    const command = input.value.trim();
    if (!command) return;
    input.value = '';
    append(`$ ${command}`);
    btn.disabled = true;
    try {
      const res = await fetch('/api/desktop/admin-exec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, shell: shellSelect ? shellSelect.value : 'powershell' }),
      });
      const data = await res.json();
      if (!data.success) {
        append(`(error) ${data.error || 'fallo desconocido'}`);
        setPill('status-pill-terminal_admin', false, 'ELEVADO', 'SIN ELEVAR');
        return;
      }
      setPill('status-pill-terminal_admin', !!data.elevated, 'ELEVADO', 'SIN ELEVAR');
      if (data.stdout) append(data.stdout.replace(/\s+$/, ''));
      if (data.stderr) append(`(stderr) ${data.stderr.replace(/\s+$/, '')}`);
      append(`(exit ${data.exitCode}, ${data.durationMs} ms)`);
    } catch (e) {
      append(`(error de red) ${e.message}`);
    } finally {
      btn.disabled = false;
    }
  };

  btn.addEventListener('click', run);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
}

export function setupVirtualSurfaces() {
  setupVirtualDesktopCard();
  setupVirtualChromeCard();
  setupAdminTerminalCard();
}
