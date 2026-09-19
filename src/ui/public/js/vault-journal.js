/**
 * Hyperion V5 Mission Control - Asset Vault & Workflow Journal Controller
 */
import { showToast } from './badge-interactor.js';

export function setupVaultAndJournal() {
  const vaultGrid = document.getElementById('vault-items-grid');
  const journalView = document.getElementById('journal-digest-view');
  const btnRefresh = document.getElementById('btn-refresh-vault');

  async function loadVault() {
    if (!vaultGrid) return;
    try {
      const res = await fetch('/api/vault/assets');
      const data = await res.json();
      if (!data.assets) return;

      vaultGrid.innerHTML = '';
      if (data.assets.length === 0) {
        vaultGrid.innerHTML = '<div style="color: var(--text-muted); font-size: 12px; grid-column: span 2;">No hay assets archivados en la bóveda aún.</div>';
        return;
      }

      data.assets.forEach((asset) => {
        const card = document.createElement('div');
        card.className = 'vault-card';
        card.innerHTML = `
          <div class="vault-card__name">${asset.fileName}</div>
          <div class="vault-card__meta">${asset.category} • ${asset.sizeBytes} B</div>
          <div style="font-size: 10px; color: var(--text-muted); margin-top: 4px; font-family: var(--font-mono);">${new Date(asset.timestamp).toLocaleTimeString()}</div>
        `;
        vaultGrid.appendChild(card);
      });
    } catch {}
  }

  async function loadJournal() {
    if (!journalView) return;
    try {
      const res = await fetch('/api/vault/digest');
      const data = await res.json();
      if (data.digest) {
        journalView.textContent = data.digest;
      } else {
        journalView.textContent = 'No hay entradas recientes en el diario de hoy.';
      }
    } catch (err) {
      journalView.textContent = `Error al cargar diario: ${err.message}`;
    }
  }

  if (btnRefresh) {
    btnRefresh.addEventListener('click', async () => {
      showToast('Refrescando bóveda y diario...');
      await loadVault();
      await loadJournal();
    });
  }

  loadVault();
  loadJournal();
}
