import { state } from './state.js';
import { initSocketClient } from './socket-client.js';
import { fetchSurfaceFrame } from './viewport-renderer.js';
import { setupBadgeInteractor, showToast } from './badge-interactor.js';
import { loadTacticalMacros, renderLogs } from './tactical-hud.js';
import { setupTabs } from './tabs-controller.js';
import { setupInteractiveTerminal } from './interactive-terminal.js';
import { setupPlaybookStudio } from './playbook-studio.js';
import { setupVaultAndJournal } from './vault-journal.js';
import { setupCredentialsModal } from './credentials-modal.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize State Subscriptions
  state.subscribe((s) => {
    updateHud(s);
    renderLogs();
  });

  // 2. Setup Socket Client
  initSocketClient();

  // 3. Setup Interactivity
  setupBadgeInteractor();
  loadTacticalMacros();
  setupSettingsModal();
  setupTabs();
  setupInteractiveTerminal();
  setupPlaybookStudio();
  setupVaultAndJournal();
  setupCredentialsModal();

  // 4. Initial Frame Load & Polling Loop
  refreshAllViewports();
  setInterval(refreshAllViewports, 2000);

  // Initial Log Entry
  state.addLog('info', 'PILOT', 'Hyperion V5 Mission Control Pilot HUD initialized');
});

function updateHud(s) {
  // Update Surface Pills
  ['chrome', 'desktop', 'mobile'].forEach((surf) => {
    const pill = document.getElementById(`status-pill-${surf}`);
    const statusObj = s.surfaces[surf];
    if (pill && statusObj) {
      pill.className = `status-pill status-pill--${statusObj.state || 'offline'}`;
      pill.innerHTML = `
        <span class="status-dot"></span>
        <span>${statusObj.state || 'offline'} ${statusObj.latencyMs > 0 ? `(${statusObj.latencyMs}ms)` : ''}</span>
      `;
    }
  });

  // Update Metrics
  const ramEl = document.getElementById('metric-ram');
  if (ramEl && s.telemetry?.memory) {
    ramEl.textContent = `${s.telemetry.memory.heapUsedMb || 0} / ${s.telemetry.memory.rssMb || 0} MB`;
  }

  const uptimeEl = document.getElementById('metric-uptime');
  if (uptimeEl && s.telemetry?.uptimeSeconds !== undefined) {
    const mins = Math.floor(s.telemetry.uptimeSeconds / 60);
    const secs = s.telemetry.uptimeSeconds % 60;
    uptimeEl.textContent = `${mins}m ${secs}s`;
  }

  const savingsEl = document.getElementById('metric-savings');
  if (savingsEl && s.telemetry?.stats) {
    savingsEl.textContent = `${(s.telemetry.stats.tokenSavingsAccumulated || 0).toLocaleString()} TOKENS`;
  }
}

function refreshAllViewports() {
  fetchSurfaceFrame('chrome');
  fetchSurfaceFrame('desktop');
  fetchSurfaceFrame('mobile');
}

function setupSettingsModal() {
  const openBtn = document.getElementById('btn-open-settings');
  const closeBtn = document.getElementById('btn-close-settings');
  const modal = document.getElementById('settings-modal');
  const form = document.getElementById('form-ports');

  if (openBtn && modal) {
    openBtn.addEventListener('click', async () => {
      modal.classList.add('modal-backdrop--open');
      // Populate inputs with current ports
      try {
        const res = await fetch('/api/ports');
        const data = await res.json();
        if (data.allocations) {
          const chromeInput = document.getElementById('input-chrome-port');
          const bridgeInput = document.getElementById('input-bridge-port');
          if (chromeInput) chromeInput.value = data.allocations.chrome_cdp.port;
          if (bridgeInput) bridgeInput.value = data.allocations.desktop_bridge.port;
        }
      } catch {}
    });
  }

  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('modal-backdrop--open');
    });
  }

  if (form && modal) {
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const chromePort = parseInt(document.getElementById('input-chrome-port').value, 10);
      const bridgePort = parseInt(document.getElementById('input-bridge-port').value, 10);

      try {
        if (chromePort) {
          await fetch('/api/ports/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ surface: 'chrome_cdp', port: chromePort }),
          });
        }
        if (bridgePort) {
          await fetch('/api/ports/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ surface: 'desktop_bridge', port: bridgePort }),
          });
        }
        showToast('Puertos reconfigurados en caliente con éxito');
        modal.classList.remove('modal-backdrop--open');
      } catch (err) {
        showToast(`Error al guardar puertos: ${err.message}`);
      }
    });
  }
}
