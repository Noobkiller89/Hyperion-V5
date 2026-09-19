import { state } from './state.js';
import { showToast } from './badge-interactor.js';

export async function loadTacticalMacros() {
  const container = document.getElementById('macro-grid');
  if (!container) return;

  try {
    const res = await fetch('/api/macros');
    const data = await res.json();
    if (!data.macros) return;

    state.macros = data.macros;
    container.innerHTML = '';

    data.macros.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'macro-card';
      card.innerHTML = `
        <div class="macro-card__top">
          <div class="macro-card__icon">${m.icon || '⚙️'}</div>
          <div class="macro-card__info">
            <div class="macro-card__name">${m.name}</div>
            <div class="macro-card__desc">${m.description}</div>
          </div>
        </div>
        <button class="btn btn--secondary btn--sm macro-card__btn" data-id="${m.id}">
          Ejecutar
        </button>
      `;

      card.querySelector('button').addEventListener('click', async () => {
        await executeTacticalMacro(m.id, m.name);
      });

      container.appendChild(card);
    });
  } catch (err) {
    state.addLog('error', 'MACROS', `Failed to load tactical macros: ${err.message}`);
  }
}

export async function executeTacticalMacro(macroId, name) {
  state.addLog('info', 'MACROS', `Dispatching tactical macro: ${name} (${macroId})`);
  showToast(`Ejecutando: ${name}...`);

  try {
    const res = await fetch('/api/macros/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: macroId, params: {} }),
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Éxito: ${name}`);
      state.addLog('info', 'MACROS', `Macro ${name} completed: ${JSON.stringify(data.result)}`);
    } else {
      showToast(`Error en macro: ${data.error || 'Fallo desconocido'}`);
      state.addLog('error', 'MACROS', `Macro ${name} failed: ${data.error}`);
    }
  } catch (err) {
    state.addLog('error', 'MACROS', `Macro dispatch request failed: ${err.message}`);
  }
}

export function renderLogs() {
  const logBox = document.getElementById('terminal-logs');
  if (!logBox) return;

  logBox.innerHTML = '';
  state.logs.forEach((log) => {
    const line = document.createElement('div');
    line.className = 'terminal-line';
    line.innerHTML = `
      <span class="terminal-line__time">[${log.time}]</span>
      <span class="terminal-line__tag terminal-line__tag--${log.level}">${log.category}:</span>
      <span class="terminal-line__text">${log.message}</span>
    `;
    logBox.appendChild(line);
  });
}
