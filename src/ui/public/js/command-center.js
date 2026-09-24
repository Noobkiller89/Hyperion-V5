import { getSocket } from './socket-client.js';

const AGENTS = [
  { id: 'all', label: 'Todos', icon: '\u{1F310}' },
  { id: 'orchestrator', label: 'Orquestador', icon: '\u{1F451}' },
  { id: 'web', label: 'Web', icon: '\u{1F30D}' },
  { id: 'desktop', label: 'Desktop', icon: '\u{1F5A5}️' },
  { id: 'mobile', label: 'Mobile', icon: '\u{1F4F1}' },
  { id: 'enterprise', label: 'Enterprise', icon: '\u{1F4BC}' },
  { id: 'system', label: 'Sistema', icon: '⚙️' },
];

const LEVEL_RANK = { debug: 0, info: 1, warn: 2, error: 3 };
const MAX_LINES = 400;

const consoleState = {
  agent: 'all',
  minLevel: 'info',
  paused: false,
  lines: [], // newest last
  counts: {}, // unread per agent
  errors: {}, // error count per agent
};

const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (n) => Number(n || 0).toLocaleString('es-EC');
const fmtTime = (ts) => new Date(ts).toLocaleTimeString('es-EC', { hour12: false });

/* ------------------------------------------------------------------ */
/* Cada fetch fallido de la UI (red caida, 4xx/5xx) entra a la misma    */
/* consola en vivo que los logs del servidor, sin tocar cada llamador. */
/* ------------------------------------------------------------------ */
(function wrapFetchIntoConsole() {
  if (typeof window === 'undefined' || !window.fetch || window.fetch.__hyperionLogged) return;
  const real = window.fetch.bind(window);
  const wrapped = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    try {
      const res = await real(input, init);
      if (!res.ok && url.startsWith('/api/')) {
        pushLine({ agent: 'system', module: 'UI_FETCH', level: 'warn', message: `${init?.method || 'GET'} ${url} -> HTTP ${res.status}`, ts: new Date().toISOString() });
        renderTabs();
        renderConsole(false);
      }
      return res;
    } catch (err) {
      if (url.startsWith('/api/')) {
        pushLine({ agent: 'system', module: 'UI_FETCH', level: 'error', message: `${init?.method || 'GET'} ${url} -> ${err.message}`, ts: new Date().toISOString() });
        renderTabs();
        renderConsole(false);
      }
      throw err;
    }
  };
  wrapped.__hyperionLogged = true;
  window.fetch = wrapped;
})();

/* ------------------------------------------------------------------ */
/* Tokens por agente                                                   */
/* ------------------------------------------------------------------ */
async function refreshTokens() {
  const list = document.getElementById('cc-token-list');
  const total = document.getElementById('cc-token-total');
  if (!list) return;
  try {
    const res = await fetch('/api/tokens/usage');
    const d = await res.json();
    const agents = d.agents || [];
    const max = Math.max(1, ...agents.map((a) => a.tokensConsumed + a.tokensSaved));

    if (total) {
      total.textContent = `${fmtNum(d.totalTokensConsumed)} usados · ${fmtNum(d.totalTokensSaved)} ahorrados · $${Number(d.totalCostSavedUsd || 0).toFixed(2)} ahorro`;
    }

    list.innerHTML = agents
      .map((a) => {
        const usedPct = ((a.tokensConsumed / max) * 100).toFixed(1);
        const savedPct = ((a.tokensSaved / max) * 100).toFixed(1);
        const active = a.lastActive && Date.now() - a.lastActive < 15000;
        return `
        <div class="cc-token-row" data-agent="${esc(a.domain)}">
          <div class="cc-token-row__head">
            <span class="cc-token-row__name">${esc(a.icon || '')} ${esc(a.agentName)}${active ? '<span class="cc-live" title="activo hace menos de 15 s"></span>' : ''}</span>
            <span class="cc-token-row__eff">${esc(a.efficiencyPercentage)} ef.</span>
          </div>
          <div class="cc-bar" title="consumidos ${fmtNum(a.tokensConsumed)} · ahorrados ${fmtNum(a.tokensSaved)}">
            <div class="cc-bar__used" style="width:${usedPct}%"></div>
            <div class="cc-bar__saved" style="width:${savedPct}%"></div>
          </div>
          <div class="cc-token-row__nums">
            <span class="cc-num--used">${fmtNum(a.tokensConsumed)} usados</span>
            <span class="cc-num--saved">${fmtNum(a.tokensSaved)} ahorrados</span>
            <span>${fmtNum(a.executionsCount)} ejec.</span>
          </div>
        </div>`;
      })
      .join('');
  } catch {
    list.innerHTML = '<div class="cc-muted">Sin datos de tokens todavia.</div>';
  }
}

/* ------------------------------------------------------------------ */
/* Consola por agente                                                  */
/* ------------------------------------------------------------------ */
function renderTabs() {
  const el = document.getElementById('cc-console-tabs');
  if (!el) return;
  el.innerHTML = AGENTS.map((a) => {
    const unread = consoleState.counts[a.id] || 0;
    const errs = consoleState.errors[a.id] || 0;
    const active = consoleState.agent === a.id ? ' cc-tab--active' : '';
    const badge = errs ? `<span class="cc-badge cc-badge--err">${errs}</span>` : unread ? `<span class="cc-badge">${unread}</span>` : '';
    return `<button class="cc-tab${active}" data-agent="${a.id}" role="tab">${a.icon} ${a.label}${badge}</button>`;
  }).join('');
  el.querySelectorAll('.cc-tab').forEach((b) =>
    b.addEventListener('click', () => {
      consoleState.agent = b.dataset.agent;
      consoleState.counts[consoleState.agent] = 0;
      consoleState.errors[consoleState.agent] = 0;
      loadBackfill().then(() => {
        renderTabs();
        renderConsole(true);
      });
    })
  );
}

function visibleLines() {
  const min = LEVEL_RANK[consoleState.minLevel] ?? 1;
  return consoleState.lines.filter(
    (l) => (LEVEL_RANK[l.level] ?? 1) >= min && (consoleState.agent === 'all' || l.agent === consoleState.agent)
  );
}

function lineHtml(l) {
  const agentTag = consoleState.agent === 'all' ? `<span class="cc-line__agent cc-agent--${l.agent}">${l.agent}</span>` : '';
  return `<div class="cc-line cc-line--${l.level}"><span class="cc-line__time">${fmtTime(l.ts)}</span>${agentTag}<span class="cc-line__mod">${esc(l.module)}</span><span class="cc-line__msg">${esc(l.message)}${l.repeat > 1 ? ` <b class="cc-line__rep">x${l.repeat}</b>` : ''}</span></div>`;
}

function renderConsole(forceBottom) {
  const box = document.getElementById('cc-console');
  if (!box) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  const lines = visibleLines().slice(-MAX_LINES);
  box.innerHTML = lines.length ? lines.map(lineHtml).join('') : '<div class="cc-muted cc-empty">Sin actividad de este agente todavia.</div>';
  if (forceBottom || nearBottom) box.scrollTop = box.scrollHeight;
}

async function loadBackfill() {
  try {
    const res = await fetch('/api/agents/logs?limit=300&agent=all');
    const d = await res.json();
    consoleState.lines = d.logs || [];
  } catch {}
}

function pushLine(entry) {
  // Collapse identical consecutive lines (e.g. a poll failing every 2 s) into one with a counter
  const last = consoleState.lines[consoleState.lines.length - 1];
  if (last && last.agent === entry.agent && last.module === entry.module && last.level === entry.level && last.message === entry.message) {
    last.repeat = (last.repeat || 1) + 1;
    last.ts = entry.ts;
    return;
  }
  consoleState.lines.push(entry);
  if (consoleState.lines.length > 1500) consoleState.lines.shift();
  if (LEVEL_RANK[entry.level] >= LEVEL_RANK.warn) {
    consoleState.errors[entry.agent] = (consoleState.errors[entry.agent] || 0) + (entry.level === 'error' ? 1 : 0);
  }
  if (consoleState.agent !== 'all' && entry.agent !== consoleState.agent) {
    consoleState.counts[entry.agent] = (consoleState.counts[entry.agent] || 0) + 1;
  }
}

function setupConsole() {
  const level = document.getElementById('cc-console-level');
  const pause = document.getElementById('cc-console-pause');
  const clear = document.getElementById('cc-console-clear');

  level?.addEventListener('change', () => {
    consoleState.minLevel = level.value;
    renderConsole(true);
  });
  pause?.addEventListener('click', () => {
    consoleState.paused = !consoleState.paused;
    pause.textContent = consoleState.paused ? 'Reanudar' : 'Pausar';
    if (!consoleState.paused) renderConsole(true);
  });
  clear?.addEventListener('click', () => {
    consoleState.lines = consoleState.lines.filter((l) => consoleState.agent !== 'all' && l.agent !== consoleState.agent);
    renderConsole(true);
  });

  loadBackfill().then(() => {
    renderTabs();
    renderConsole(true);
  });

  const attach = () => {
    const socket = getSocket();
    if (!socket) return false;
    let pending = false;
    socket.on('agent:log', (entry) => {
      pushLine(entry);
      if (consoleState.paused || pending) return;
      // batch DOM updates: many log lines can arrive in the same tick
      pending = true;
      setTimeout(() => {
        pending = false;
        renderTabs();
        renderConsole(false);
      }, 250);
    });
    socket.on('swarm:event', (ev) => {
      const ticker = document.getElementById('swarm-event-ticker');
      if (ticker) ticker.textContent = `Bus: ${ev.type} ${JSON.stringify(ev.payload || {}).substring(0, 40)}`;
    });
    return true;
  };
  if (!attach()) {
    const t = setInterval(() => attach() && clearInterval(t), 1000);
  }
}

/* ------------------------------------------------------------------ */
/* Franja de estado: agentes + 11 superficies (estado real)            */
/* ------------------------------------------------------------------ */
const SURFACE_LABEL = {
  mission_control: 'Frontend',
  backend_core: 'Backend',
  master_orchestrator: 'Orquestador',
  desktop_bridge: 'Desktop',
  desktop_bridge_virtual: 'Desktop IA',
  chrome_cdp: 'Chrome CDP',
  virtual_chrome: 'Chrome IA',
  terminal_admin: 'Terminal admin',
  cli_bridge: 'CLI',
  android_adb: 'ADB proxy',
  sse: 'Eventos SSE',
};

async function refreshStrip() {
  try {
    const [portsRes, swarmRes] = await Promise.all([fetch('/api/ports'), fetch('/api/swarm/status')]);
    const ports = await portsRes.json();
    const swarm = await swarmRes.json();

    const agentsEl = document.getElementById('cc-agents');
    if (agentsEl && swarm.master) {
      const chiefs = [{ name: 'Master', status: swarm.master.status }, ...(swarm.subchiefs || []).map((s) => ({ name: s.domain, status: s.status }))];
      agentsEl.innerHTML =
        '<span class="cc-strip__label">AGENTES</span>' +
        chiefs.map((c) => `<span class="cc-chip cc-chip--${c.status === 'ONLINE' ? 'ok' : 'bad'}">${esc(c.name)}</span>`).join('');
    }

    // Every port shown anywhere in the UI comes from the live allocation.
    if (ports.allocations) {
      const live = { ...Object.fromEntries(Object.entries(ports.allocations).map(([k, v]) => [k, v.port])), adb_daemon: ports.adbDaemon?.port, cascade_base: ports.cascadeBasePort };
      document.querySelectorAll('[data-port]').forEach((el) => {
        const v = live[el.dataset.port];
        if (v !== undefined) el.textContent = v;
      });
      document.querySelectorAll('[data-port-input]').forEach((el) => {
        const v = live[el.dataset.portInput];
        if (v !== undefined && el.dataset.filled !== '1' && document.activeElement !== el) {
          el.value = v;
          el.dataset.filled = '1';
        }
      });
    }

    const portsEl = document.getElementById('cc-ports');
    if (portsEl && ports.allocations) {
      portsEl.innerHTML =
        '<span class="cc-strip__label">PUERTOS</span>' +
        Object.entries(ports.allocations)
          .map(
            ([surface, a]) =>
              `<span class="cc-chip cc-chip--${a.inUse ? 'ok' : 'off'}" title="${esc(surface)} :${a.port} — ${a.inUse ? 'escuchando' : 'sin servidor'}">${esc(SURFACE_LABEL[surface] || surface)} <b>${a.port}</b></span>`
          )
          .join('') +
        (ports.adbDaemon
          ? `<span class="cc-chip cc-chip--${ports.adbDaemon.inUse ? 'ok' : 'off'}" title="daemon ADB real (externo a Hyperion)">ADB daemon <b>${ports.adbDaemon.port}</b></span>`
          : '');
    }
  } catch {}
}

export function setupCommandCenter() {
  setupConsole();
  refreshTokens();
  refreshStrip();
  setInterval(refreshTokens, 3000);
  setInterval(refreshStrip, 5000);
}
