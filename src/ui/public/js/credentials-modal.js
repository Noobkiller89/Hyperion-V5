/**
 * Hyperion V5 Mission Control - Dynamic Credentials Modal Controller
 */
import { showToast } from './badge-interactor.js';

export function setupCredentialsModal() {
  const openBtn = document.getElementById('btn-open-credentials');
  const closeBtn = document.getElementById('btn-close-credentials');
  const modal = document.getElementById('credentials-modal');
  const form = document.getElementById('form-add-credential');
  const listContainer = document.getElementById('credentials-list-container');

  if (!modal) return;

  async function loadCredentials() {
    if (!listContainer) return;
    try {
      const res = await fetch('/api/credentials');
      const data = await res.json();
      if (!data.credentials) return;

      listContainer.innerHTML = '';
      if (data.credentials.length === 0) {
        listContainer.innerHTML = '<div style="color: var(--text-muted); font-size: 11px;">No hay credenciales dinámicas registradas aún.</div>';
        return;
      }

      data.credentials.forEach((c) => {
        const item = document.createElement('div');
        item.style.cssText = 'background: hsla(220, 30%, 12%, 0.9); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;';
        item.innerHTML = `
          <div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <span style="font-weight: 700; font-size: 12px; color: var(--accent-cyan); text-transform: uppercase;">${c.service}</span>
              <span style="color: var(--text-secondary); font-size: 11px; font-family: var(--font-mono);">${c.key}</span>
            </div>
            <div style="font-family: var(--font-mono); font-size: 11px; color: var(--accent-emerald); margin-top: 2px;">${c.maskedValue}</div>
          </div>
          <div style="display: flex; gap: 6px;">
            ${c.service === 'odoo' ? `<button class="btn btn--secondary btn--sm btn-test-cred" data-service="${c.service}">Probar</button>` : ''}
            <button class="btn btn--secondary btn--sm btn-del-cred" data-service="${c.service}" data-key="${c.key}" style="color: var(--accent-rose);">&times;</button>
          </div>
        `;

        // Test handler
        const testBtn = item.querySelector('.btn-test-cred');
        if (testBtn) {
          testBtn.addEventListener('click', async () => {
            showToast(`Probando autenticación con ${c.service}...`);
            try {
              const testRes = await fetch('/api/credentials/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ service: c.service }),
              });
              const testData = await testRes.json();
              if (testData.success) {
                showToast(`✅ ${testData.message}`);
              } else {
                showToast(`❌ Error: ${testData.error}`);
              }
            } catch (err) {
              showToast(`Error de red: ${err.message}`);
            }
          });
        }

        // Delete handler
        const delBtn = item.querySelector('.btn-del-cred');
        if (delBtn) {
          delBtn.addEventListener('click', async () => {
            try {
              await fetch('/api/credentials/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ service: c.service, key: c.key }),
              });
              showToast(`Credencial [${c.service}:${c.key}] eliminada`);
              await loadCredentials();
            } catch (err) {
              showToast(`Error al eliminar: ${err.message}`);
            }
          });
        }

        listContainer.appendChild(item);
      });
    } catch (err) {
      console.warn('Error al cargar credenciales:', err);
    }
  }

  if (openBtn) {
    openBtn.addEventListener('click', () => {
      modal.classList.add('modal-backdrop--open');
      loadCredentials();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('modal-backdrop--open');
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const service = document.getElementById('cred-service').value.trim();
      const key = document.getElementById('cred-key').value.trim();
      const value = document.getElementById('cred-value').value;
      const persist = document.getElementById('cred-persist').checked;

      if (!service || !key || !value) return;

      try {
        const res = await fetch('/api/credentials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ service, key, value, persist }),
        });
        const data = await res.json();
        if (data.success) {
          showToast(`Credencial para ${service}:${key} guardada en caliente`);
          form.reset();
          document.getElementById('cred-persist').checked = true;
          await loadCredentials();
        } else {
          showToast(`Error: ${data.error}`);
        }
      } catch (err) {
        showToast(`Error de conexión: ${err.message}`);
      }
    });
  }
}
