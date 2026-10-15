/**
 * ⚙️ server_control.js
 * ============================================================================
 * Frontend Controller for Server Health, Preflight Toolchain, and Dynamic Ports.
 * ============================================================================
 */

import { showToast } from './badge-interactor.js';

export function setupServerControl() {
  const btnRefreshServer = document.getElementById('btn-refresh-server');
  const btnInstallToolchain = document.getElementById('btn-install-toolchain');
  const btnApplyPorts = document.getElementById('btn-apply-ports');
  const btnScanPorts = document.getElementById('btn-scan-ports');
  const btnShutdown = document.getElementById('btn-shutdown-hyperion');
  const radioModeCascade = document.getElementById('radio-port-cascade');
  const radioModeManual = document.getElementById('radio-port-manual');
  const inputBasePort = document.getElementById('input-cascade-base');

  if (btnShutdown) {
    btnShutdown.addEventListener('click', shutdownHyperion);
  }

  if (radioModeCascade && radioModeManual) {
    radioModeCascade.addEventListener('change', () => togglePortModeUi('cascade'));
    radioModeManual.addEventListener('change', () => togglePortModeUi('manual'));
  }

  if (btnRefreshServer) {
    btnRefreshServer.addEventListener('click', () => {
      loadServerStatus();
      loadToolchainStatus();
      loadPortsStatus();
    });
  }

  if (btnInstallToolchain) {
    btnInstallToolchain.addEventListener('click', runToolchainInstall);
  }

  if (btnApplyPorts) {
    btnApplyPorts.addEventListener('click', applyPortsConfig);
  }

  if (btnScanPorts) {
    btnScanPorts.addEventListener('click', loadPortsStatus);
  }

  // Initial load
  loadServerStatus();
  loadToolchainStatus();
  loadPortsStatus();
}

function togglePortModeUi(mode) {
  const cascadeGroup = document.getElementById('group-cascade-base');
  const manualInputs = document.querySelectorAll('.port-manual-input');

  if (mode === 'cascade') {
    if (cascadeGroup) cascadeGroup.style.display = 'block';
    manualInputs.forEach((input) => (input.disabled = true));
  } else {
    if (cascadeGroup) cascadeGroup.style.display = 'none';
    manualInputs.forEach((input) => (input.disabled = false));
  }
}

async function loadServerStatus() {
  try {
    const res = await fetch('/api/server/status');
    if (!res.ok) return;
    const data = await res.json();

    const uptimeEl = document.getElementById('server-uptime');
    const pidEl = document.getElementById('server-pid');
    const memEl = document.getElementById('server-mem');
    const clientsEl = document.getElementById('server-clients');

    if (uptimeEl) uptimeEl.textContent = `${Math.floor(data.uptimeSeconds / 60)}m ${data.uptimeSeconds % 60}s`;
    if (pidEl) pidEl.textContent = `${data.pid} (${data.platform}-${data.arch})`;
    if (memEl) memEl.textContent = `${data.memory?.rssMb ?? 0} MB (Heap: ${data.memory?.heapUsedMb ?? 0} MB)`;
    if (clientsEl) clientsEl.textContent = `${data.activeMcpClients} Activos`;
  } catch (err) {
    console.error('Failed to load server status:', err);
  }
}

async function loadToolchainStatus() {
  try {
    const res = await fetch('/api/server/toolchain');
    if (!res.ok) return;
    const report = await res.json();

    const badgeOverall = document.getElementById('toolchain-overall-badge');
    if (badgeOverall) {
      badgeOverall.textContent = report.overallStatus;
      badgeOverall.className = `badge ${report.overallStatus === 'READY' ? 'badge--success' : 'badge--warning'}`;
    }

    renderToolchainCard('tool-node', report.node);
    renderToolchainCard('tool-python', report.python);
    renderToolchainCard('tool-adb', report.adb);
    renderToolchainCard('tool-playwright', report.playwright);
    renderToolchainCard('tool-bridge', report.desktopBridge);
  } catch (err) {
    console.error('Failed to load toolchain status:', err);
  }
}

function renderToolchainCard(id, comp) {
  const card = document.getElementById(id);
  if (!card || !comp) return;

  const statusDot = card.querySelector('.status-dot');
  const statusText = card.querySelector('.tool-status-text');
  const detailsText = card.querySelector('.tool-details-text');

  if (statusDot) {
    statusDot.style.background = comp.ok ? '#10b981' : '#f59e0b';
  }
  if (statusText) {
    statusText.textContent = comp.ok ? 'LISTO' : 'REVISIÓN';
    statusText.style.color = comp.ok ? '#34d399' : '#fbbf24';
  }
  if (detailsText) {
    detailsText.textContent = comp.details || (comp.ok ? 'Operativo' : 'Faltante');
  }
}

async function runToolchainInstall() {
  const btn = document.getElementById('btn-install-toolchain');
  const consoleEl = document.getElementById('toolchain-console');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '🛠️ Instalando...';
  }
  if (consoleEl) {
    consoleEl.style.display = 'block';
    consoleEl.textContent = 'Iniciando auto-instalador de herramientas de Hyperion V5...\n';
  }

  try {
    const res = await fetch('/api/server/toolchain/install', { method: 'POST' });
    const data = await res.json();

    if (consoleEl && data.logs) {
      data.logs.forEach((item) => {
        consoleEl.textContent += `[${item.step}] ${item.log}\n`;
      });
      consoleEl.textContent += '\n✅ Proceso completado exitosamente.\n';
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }

    showToast('Herramientas auto-instaladas y verificadas con éxito.', 'success');
    loadToolchainStatus();
    loadServerStatus();
  } catch (err) {
    if (consoleEl) consoleEl.textContent += `\n❌ Error: ${err.message}\n`;
    showToast(`Fallo en auto-instalador: ${err.message}`, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🛠️ Instalar / Reparar Todo';
    }
  }
}

async function loadPortsStatus() {
  try {
    const res = await fetch('/api/server/ports/status');
    if (!res.ok) return;
    const data = await res.json();

    const radioCascade = document.getElementById('radio-port-cascade');
    const radioManual = document.getElementById('radio-port-manual');
    const inputBase = document.getElementById('input-cascade-base');

    if (data.mode === 'cascade') {
      if (radioCascade) radioCascade.checked = true;
      if (inputBase) inputBase.value = data.cascadeBasePort;
      togglePortModeUi('cascade');
    } else {
      if (radioManual) radioManual.checked = true;
      togglePortModeUi('manual');
    }

    const tableBody = document.getElementById('ports-grid-body');
    if (tableBody && data.grid) {
      tableBody.innerHTML = '';
      data.grid.forEach((item) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-subtle)';

        tr.innerHTML = `
          <td style="padding: 6px 10px; font-weight: 600; color: var(--text-primary);">${item.surface}</td>
          <td style="padding: 6px 10px; color: var(--text-muted); font-size: 11px;">+${item.offset ?? 0}</td>
          <td style="padding: 6px 10px;">
            <input type="number" class="port-manual-input" data-surface="${item.surface}" value="${item.port}" style="width: 80px; padding: 2px 6px; background: rgba(0,0,0,0.3); border: 1px solid var(--border-subtle); color: var(--accent-cyan); border-radius: 4px; font-family: monospace;" ${data.mode === 'cascade' ? 'disabled' : ''}>
          </td>
          <td style="padding: 6px 10px;">
            <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 11px; color: ${item.available ? '#34d399' : '#f87171'};">
              <span style="width: 8px; height: 8px; border-radius: 50%; background: ${item.available ? '#10b981' : '#ef4444'};"></span>
              ${item.available ? 'LIBRE / ASIGNADO' : 'OCUPADO / ACTIVO'}
            </span>
          </td>
        `;
        tableBody.appendChild(tr);
      });
    }
  } catch (err) {
    console.error('Failed to load ports status:', err);
  }
}

async function applyPortsConfig() {
  const isCascade = document.getElementById('radio-port-cascade')?.checked;
  const inputBase = document.getElementById('input-cascade-base');

  let payload = {};
  if (isCascade) {
    const base = parseInt(inputBase?.value || '9900', 10);
    payload = { mode: 'cascade', basePort: base };
  } else {
    const manualInputs = document.querySelectorAll('.port-manual-input');
    const manualPorts = {};
    manualInputs.forEach((inp) => {
      const surface = inp.getAttribute('data-surface');
      if (surface) manualPorts[surface] = parseInt(inp.value, 10);
    });
    payload = { mode: 'manual', manualPorts };
  }

  try {
    const res = await fetch('/api/server/ports/mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || 'Configuración de puertos aplicada.', 'success');
      loadPortsStatus();
    } else {
      showToast(data.error || 'Error al aplicar puertos.', 'error');
    }
  } catch (err) {
    showToast(`Fallo al aplicar puertos: ${err.message}`, 'error');
  }
}

async function shutdownHyperion() {
  const ok = confirm(
    'Esto cierra Hyperion por completo: servidores auxiliares, los puentes de escritorio Python y el Chrome Virtual headless.\n\n' +
    'Los perfiles de Chrome (AERA, FairDraw, Finanzas, etc.) NO se cierran, se quedan abiertos.\n\n' +
    '¿Continuar?'
  );
  if (!ok) return;
  const btn = document.getElementById('btn-shutdown-hyperion');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '🔴 Cerrando...';
  }
  try {
    const res = await fetch('/api/server/shutdown', { method: 'POST' });
    const data = await res.json();
    showToast(`Hyperion cerrado (${data.stopped?.length || 0} procesos detenidos). Esta pestaña quedará sin conexión.`, 'success');
  } catch (err) {
    // The server may already be gone by the time the response would arrive — that is success, not an error.
    showToast('Hyperion se está cerrando.', 'success');
  }
}
