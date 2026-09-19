/**
 * Hyperion V5 Mission Control - Playbook Studio Controller
 */
import { showToast } from './badge-interactor.js';
import { loadTacticalMacros } from './tactical-hud.js';

export function setupPlaybookStudio() {
  const form = document.getElementById('form-compile-playbook');
  const playbooksListEl = document.getElementById('compiled-playbooks-list');

  async function loadPlaybooks() {
    if (!playbooksListEl) return;
    try {
      const res = await fetch('/api/playbooks');
      const data = await res.json();
      if (!data.playbooks) return;

      playbooksListEl.innerHTML = '';
      data.playbooks.forEach((p) => {
        const item = document.createElement('div');
        item.style.cssText = 'background: hsla(220, 30%, 12%, 0.8); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;';
        item.innerHTML = `
          <div>
            <div style="font-weight: 700; font-size: 12px; color: var(--accent-cyan); font-family: var(--font-mono);">${p.name}</div>
            <div style="font-size: 11px; color: var(--text-muted);">${p.fileName}</div>
          </div>
          <span style="font-size: 10px; background: hsla(160, 100%, 40%, 0.15); color: var(--accent-emerald); padding: 2px 6px; border-radius: 4px; font-weight: 600;">0 TOKENS</span>
        `;
        playbooksListEl.appendChild(item);
      });
    } catch {}
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('pb-name').value.trim();
      const description = document.getElementById('pb-desc').value.trim();
      const surface = document.getElementById('pb-surface').value;
      const stepsRaw = document.getElementById('pb-steps').value.trim();

      try {
        const steps = JSON.parse(stepsRaw);
        showToast(`Compilando playbook "${name}"...`);

        const res = await fetch('/api/macros/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, description, surface, steps }),
        });

        const data = await res.json();
        if (data.success) {
          showToast(`¡Playbook "${name}" compilado con éxito! (~${data.tokensSavedPerRun.toLocaleString()} tokens ahorrados)`);
          form.reset();
          await loadPlaybooks();
          await loadTacticalMacros();
        } else {
          showToast(`Error al compilar: ${data.error}`);
        }
      } catch (err) {
        showToast(`Error en JSON de pasos: ${err.message}`);
      }
    });
  }

  loadPlaybooks();
}
