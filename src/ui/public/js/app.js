import { state } from './state.js';
import { initSocketClient } from './socket-client.js';
import { fetchSurfaceFrame } from './viewport-renderer.js';
import { setupBadgeInteractor, showToast } from './badge-interactor.js';
import { setupCommandCenter } from './command-center.js';
import { setupTabs } from './tabs-controller.js';
import { setupInteractiveTerminal } from './interactive-terminal.js';
import { setupPlaybookStudio } from './playbook-studio.js';
import { setupVaultAndJournal } from './vault-journal.js';
import { setupCredentialsModal } from './credentials-modal.js';
import { setupTokenMeterModal } from './token-meter-modal.js';
import { setupServerControl } from './server_control.js';

document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize State Subscriptions
  state.subscribe((s) => {
    updateHud(s);
  });

  // 2. Setup Socket Client
  initSocketClient();

  // 3. Setup Interactivity
  setupBadgeInteractor();
  setupCommandCenter();
  setupSettingsModal();
  setupTabs();
  setupInteractiveTerminal();
  setupPlaybookStudio();
  setupVaultAndJournal();
  setupCredentialsModal();
  setupTokenMeterModal();
  setupVirtualDesktopSwitcher();
  setupBankingShieldToggle();
  setupAdbPairing();
  setupVirtualChromeToggle();
  setupToolsControl();
  setupServerControl();

  // 4. Initial Frame Load & Polling Loop
  refreshAllViewports();
  setInterval(refreshAllViewports, 2000);

  // Initial Log Entry
  state.addLog('info', 'PILOT', 'Hyperion V5 Mission Control Pilot HUD initialized (Power-Grid Ready)');
});

function updateHud(s) {
  // Update Surface Pills
  ['chrome', 'desktop', 'mobile'].forEach((surf) => {
    const pill = document.getElementById(`status-pill-${surf}`);
    const statusObj = s.surfaces[surf];
    if (pill && statusObj) {
      pill.className = `status-pill status-pill--${statusObj.state || 'offline'}`;
      const manusSuffix = surf === 'chrome' && statusObj.details
        ? ` · Manus ${statusObj.details.manusOverlayActive ? 'ON' : 'OFF'}`
        : '';
      pill.innerHTML = `
        <span class="status-dot"></span>
        <span>${statusObj.state || 'offline'} ${statusObj.latencyMs > 0 ? `(${statusObj.latencyMs}ms)` : ''}${manusSuffix}</span>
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
  if (savingsEl) {
    const saved = s.telemetry?.tokenMetrics?.totalTokensSaved || s.telemetry?.stats?.tokenSavingsAccumulated || 0;
    savingsEl.textContent = `${Number(saved).toLocaleString()} TOKENS`;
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

function setupVirtualDesktopSwitcher() {
  const btnD1 = document.getElementById('btn-vd-1');
  const btnD2 = document.getElementById('btn-vd-2');
  const btnD3 = document.getElementById('btn-vd-3');

  const switchDesk = async (id) => {
    try {
      showToast(`Conmutando a Escritorio Virtual ${id} ${id === 3 ? '(AI Sandbox Dedicado)' : '(Regla 18)'}...`);
      const res = await fetch('/api/desktop/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ desktopId: id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Escritorio Virtual ${id} ${id === 3 ? '(AI Sandbox)' : ''} activo`);
        state.addLog('info', 'DESKTOP', `Switched to Windows Virtual Desktop ${id}`);
        [btnD1, btnD2, btnD3].forEach((b, idx) => {
          if (b) {
            b.classList.toggle('btn--primary', idx + 1 === id);
            b.classList.toggle('btn--secondary', idx + 1 !== id);
          }
        });
      } else {
        showToast(`Fallo al conmutar escritorio: ${data.error || 'Error'}`);
      }
    } catch (err) {
      showToast(`Error de conexión: ${err.message}`);
    }
  };

  if (btnD1) btnD1.addEventListener('click', () => switchDesk(1));
  if (btnD2) btnD2.addEventListener('click', () => switchDesk(2));
  if (btnD3) btnD3.addEventListener('click', () => switchDesk(3));
}

function setupVirtualChromeToggle() {
  const btnVChrome = document.getElementById('btn-virtual-chrome');
  if (!btnVChrome) return;

  let active = false;

  const updateUI = (isActive) => {
    active = isActive;
    btnVChrome.textContent = active ? '👻 Chrome Virtual (IA): ON' : '👻 Chrome Virtual (IA): OFF';
    btnVChrome.style.background = active ? 'rgba(245, 158, 11, 0.25)' : '';
    btnVChrome.style.borderColor = active ? 'var(--accent-amber)' : 'rgba(245, 158, 11, 0.4)';
  };

  // Poll status initially
  fetch('/api/swarm/status')
    .then((r) => r.json())
    .then((data) => {
      if (data?.virtualChrome?.active !== undefined) {
        updateUI(data.virtualChrome.active);
      }
    })
    .catch(() => {});

  btnVChrome.addEventListener('click', async () => {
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
        showToast(nextAction === 'launch' ? 'Chrome Virtual activo' : 'Chrome Virtual detenido');
        state.addLog('info', 'V_CHROME', `Virtual Headless Chrome toggled: ${nextAction}`);
      }
    } catch (e) {
      showToast(`Error: ${e.message}`);
    }
  });
}

function setupAdbPairing() {
  const btn = document.getElementById('btn-adb-pair');
  const result = document.getElementById('adb-pair-result');
  if (!btn || !result) return;

  const splitTarget = (value) => {
    const [ip, port] = String(value || '').trim().split(':');
    return { ip, port: Number(port) };
  };

  btn.addEventListener('click', async () => {
    const pair = splitTarget(document.getElementById('adb-pair-target').value);
    const conn = splitTarget(document.getElementById('adb-connect-target').value);
    const code = document.getElementById('adb-pair-code').value.trim();
    if (!pair.ip || !pair.port || !code || !conn.port) {
      result.textContent = 'Completa emparejar (IP:puerto), codigo y conectar (IP:puerto).';
      return;
    }
    result.textContent = 'Emparejando...';
    btn.disabled = true;
    try {
      const res = await fetch('/api/mobile/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairIp: pair.ip, pairPort: pair.port, code, connectIp: conn.ip || pair.ip, connectPort: conn.port }),
      });
      const data = await res.json();
      result.textContent = data.success ? 'Conectado.' : `Fallo (${data.stage}): ${data.message || ''}`;
      if (data.success) showToast('Dispositivo Android conectado por ADB inalambrico');
    } catch (e) {
      result.textContent = `Error: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });
}

function setupBankingShieldToggle() {
  const btnShield = document.getElementById('btn-banking-shield');
  if (!btnShield) return;

  let active = false;

  const updateUI = (isActive) => {
    active = isActive;
    if (active) {
      btnShield.textContent = '🛡️ Shield: ON';
      btnShield.style.background = 'rgba(0,255,102,0.25)';
      btnShield.style.borderColor = 'rgba(0,255,102,0.8)';
    } else {
      btnShield.textContent = '🛡️ Shield: OFF';
      btnShield.style.background = 'rgba(255,255,255,0.05)';
      btnShield.style.borderColor = 'var(--border-subtle)';
    }
  };

  // Initial check
  fetch('/api/mobile/shield')
    .then((r) => r.json())
    .then((d) => {
      if (d && d.status) {
        updateUI(d.status.isMaskActive);
      }
    })
    .catch(() => {});

  btnShield.addEventListener('click', async () => {
    try {
      const nextState = !active;
      showToast(`${nextState ? 'Activando' : 'Desactivando'} Stealth Banking Shield...`);
      const res = await fetch('/api/mobile/shield', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enable: nextState }),
      });
      const data = await res.json();
      if (data.success) {
        updateUI(data.maskActive);
        showToast(`Banking Shield ${data.maskActive ? 'ACTIVADO (Bancos seguros)' : 'DESACTIVADO'}`);
        state.addLog('info', 'MOBILE', `Stealth Banking Mask set to ${data.maskActive}`);
      } else {
        showToast('No se pudo conmutar Banking Shield');
      }
    } catch (err) {
      showToast(`Error: ${err.message}`);
    }
  });
}

function setupToolsControl() {
  const tabsSelect = document.getElementById('select-chrome-tabs');
  const switchTabBtn = document.getElementById('btn-switch-chrome-tab');
  const injectManusBtn = document.getElementById('btn-inject-manus');

  const windowsSelect = document.getElementById('select-desktop-windows');
  const focusWindowBtn = document.getElementById('btn-focus-desktop-window');

  // Function to refresh Chrome tabs
  async function refreshTabs() {
    if (!tabsSelect) return;
    try {
      const res = await fetch('/api/browser/tabs');
      const data = await res.json();
      if (data.tabs && data.tabs.length > 0) {
        tabsSelect.innerHTML = data.tabs
          .map((t) => `<option value="${t.id}">${t.title || t.url}</option>`)
          .join('');
      } else {
        tabsSelect.innerHTML = '<option value="">No hay pestañas detectadas</option>';
      }
    } catch {}
  }

  // Chrome profile picker: choose or change the CDP profile at any time
  const profileSelect = document.getElementById('select-chrome-profile');
  const applyProfileBtn = document.getElementById('btn-apply-chrome-profile');

  async function refreshProfiles() {
    if (!profileSelect) return;
    try {
      const res = await fetch('/api/browser/profiles');
      const data = await res.json();
      const sel = data.selected ? `${data.selected.browser}|${data.selected.folder}` : '';
      const groups = (data.browsers || [])
        .filter((b) => b.installed && b.profiles.length > 0)
        .map((b) => {
          const opts = b.profiles
            .map((p) => {
              const value = `${b.id}|${p.folder}`;
              const email = p.email ? ' - ' + p.email : '';
              return `<option value="${value}"${value === sel ? ' selected' : ''}>${p.name} (${p.folder})${email}</option>`;
            })
            .join('');
          return `<optgroup label="${b.name}${b.running ? ' (abierto)' : ''}">${opts}</optgroup>`;
        })
        .join('');
      profileSelect.innerHTML = groups
        ? '<option value="">Elige navegador y perfil...</option>' + groups
        : '<option value="">No se encontraron navegadores Chromium</option>';
    } catch {}
  }

  if (applyProfileBtn && profileSelect) {
    const takeControl = async (choice, confirm) => {
      const [browser, folder] = choice.split('|');
      const res = await fetch('/api/browser/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ browser, folder, confirm }),
      });
      return res.json();
    };
    applyProfileBtn.addEventListener('click', async () => {
      const folder = profileSelect.value;
      if (!folder) {
        showToast('Elige un perfil de la lista');
        return;
      }
      showToast('Tomando control del navegador...');
      try {
        let data = await takeControl(folder, false);
        if (data.needsConfirm) {
          if (!window.confirm(data.note + '\n\nSe cerraran sus ventanas de forma normal (sin forzar). ¿Continuar?')) {
            showToast('Cancelado: no se toco tu navegador');
            return;
          }
          showToast('Reabriendo el navegador con control CDP...');
          data = await takeControl(folder, true);
        }
        showToast(data.note || data.error || 'Listo');
        refreshProfiles();
      } catch (err) {
        showToast(`Error al tomar control: ${err.message}`);
      }
    });
  }
  refreshProfiles();

  // Function to refresh Windows list
  async function refreshWindows() {
    if (!windowsSelect) return;
    try {
      const res = await fetch('/api/desktop/windows');
      const data = await res.json();
      if (data.windows && data.windows.length > 0) {
        windowsSelect.innerHTML = data.windows
          .filter((w) => w.title && w.title.trim().length > 0)
          .map((w) => {
            const cloakLabel = w.isCloaked ? ' [D2/Cloaked]' : ' [Visible]';
            return `<option value="${w.hwnd}">${w.title.substring(0, 36)}${cloakLabel}</option>`;
          })
          .join('');
      } else {
        windowsSelect.innerHTML = '<option value="">No hay ventanas detectadas</option>';
      }
    } catch {}
  }

  if (switchTabBtn && tabsSelect) {
    switchTabBtn.addEventListener('click', async () => {
      const targetId = tabsSelect.value;
      if (!targetId) return;
      try {
        const res = await fetch('/api/browser/switch-tab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetId }),
        });
        const data = await res.json();
        if (data.success) {
          showToast('Pestaña cambiada en Chrome');
          fetchSurfaceFrame('chrome', true);
        }
      } catch (err) {
        showToast(`Error al cambiar pestaña: ${err.message}`);
      }
    });
  }

  if (injectManusBtn) {
    injectManusBtn.addEventListener('click', async () => {
      showToast('Inyectando Capa Manus V5...');
      try {
        const res = await fetch('/api/browser/overlay/inject', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          showToast(`Capa Manus activa: ${data.count} badges numerados`);
          fetchSurfaceFrame('chrome', true);
        } else {
          showToast(`No se pudo inyectar la capa: ${data.error || 'no hay un Chrome conectado (abre un perfil Hyperion)'}`);
        }
      } catch (err) {
        showToast(`Error al inyectar overlay: ${err.message}`);
      }
    });
  }

  if (focusWindowBtn && windowsSelect) {
    focusWindowBtn.addEventListener('click', async () => {
      const hwnd = Number(windowsSelect.value);
      if (!hwnd) return;
      showToast('Enfocando ventana...');
      try {
        const res = await fetch('/api/desktop/focus-window', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hwnd }),
        });
        const data = await res.json();
        if (data.success) {
          showToast('Ventana traída al frente (Uncloaked)');
          fetchSurfaceFrame('desktop', true);
        }
      } catch (err) {
        showToast(`Error al enfocar: ${err.message}`);
      }
    });
  }

  // Initial load and periodic refresh
  refreshTabs();
  refreshWindows();
  setInterval(() => {
    refreshTabs();
    refreshWindows();
  }, 4000);
}

