/**
 * Hyperion V5 Mission Control - Playbook Studio Controller (Fase 8 - Industrial Grade)
 * Push-Button Automation ("Como aplastar botones"), AST Delta-Repair Hot-Patching,
 * Unified Diff Lineage Viewer, Live DOM Drift Simulator, and Parameterized Execution.
 */
import { showToast } from './badge-interactor.js';
import { state } from './state.js';
import { setupCodeModal } from './playbook-code-modal.js';
import { setupDiffModal, formatDiffHtml } from './playbook-diff-modal.js';

export function setupPlaybookStudio() {
  const form = document.getElementById('form-compile-playbook');
  const playbooksListEl = document.getElementById('compiled-playbooks-list');
  const totalTokensEl = document.getElementById('pb-total-tokens-saved');
  const totalRunsEl = document.getElementById('pb-total-runs');
  const totalRepairsEl = document.getElementById('pb-total-repairs');
  const refreshBtn = document.getElementById('btn-refresh-playbooks');

  // Live Drift Simulator Elements
  const driftScenarioSelect = document.getElementById('sim-drift-scenario');
  const btnTriggerDrift = document.getElementById('btn-trigger-drift-sim');
  const liveDiffContainer = document.getElementById('pb-live-diff-container');
  const liveStrategyBadge = document.getElementById('pb-live-strategy-badge');

  // Params Modal Elements
  const paramsModal = document.getElementById('playbook-params-modal');
  const btnCloseParamsModal = document.getElementById('btn-close-params-modal');
  const paramsModalDesc = document.getElementById('params-modal-desc');
  const formRunParams = document.getElementById('form-run-params');
  const paramsInputsContainer = document.getElementById('params-modal-inputs');
  const btnRunParamsDefault = document.getElementById('btn-run-params-default');

  let activePlaybookForParams = null;

  async function loadMetrics() {
    try {
      const res = await fetch('/api/playbooks/metrics');
      const data = await res.json();
      if (data.success && data.metrics) {
        if (totalTokensEl) totalTokensEl.textContent = `${data.metrics.totalTokensSaved.toLocaleString()}+`;
        if (totalRunsEl) totalRunsEl.textContent = `${data.metrics.totalExecutions.toLocaleString()}`;
        if (totalRepairsEl) totalRepairsEl.textContent = `${data.metrics.totalRepairs.toLocaleString()}`;
      }
    } catch {}
  }

  async function loadPlaybooks() {
    if (!playbooksListEl) return;
    try {
      const res = await fetch('/api/playbooks');
      const data = await res.json();
      if (!data.playbooks) return;

      playbooksListEl.innerHTML = '';
      data.playbooks.forEach((p) => {
        const item = document.createElement('div');
        item.style.cssText =
          'background: hsla(220, 30%, 12%, 0.95); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; transition: all 0.2s;';
        item.addEventListener('mouseenter', () => (item.style.borderColor = 'var(--accent-cyan)'));
        item.addEventListener('mouseleave', () => (item.style.borderColor = 'var(--border-subtle)'));

        const surfaceIcons = {
          web: '🌐',
          desktop: '🖥️',
          mobile: '📱',
          enterprise: '💼',
          trinity: '⚡',
        };
        const icon = surfaceIcons[p.surface] || '⚡';

        item.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;">
            <div style="flex: 1; min-width: 0;">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span style="font-size: 15px;">${icon}</span>
                <div style="font-weight: 700; font-size: 13px; color: var(--accent-cyan); font-family: var(--font-mono);">${p.name}</div>
                <span style="font-size: 9px; background: hsla(160, 100%, 40%, 0.15); color: var(--accent-emerald); padding: 2px 6px; border-radius: 4px; font-weight: 700; border: 1px solid hsla(160, 100%, 40%, 0.3);">
                  ~${p.tokensSaved.toLocaleString()} TOKENS AHORRADOS
                </span>
              </div>
              <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px; line-height: 1.4;">${p.description || p.filePath}</div>
            </div>
            <div style="font-size: 10px; color: var(--text-muted); font-family: var(--font-mono); text-transform: uppercase;">
              ${p.surface}
            </div>
          </div>
          
          <div style="display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border-subtle); padding-top: 8px; gap: 6px; flex-wrap: wrap;">
            <div style="display: flex; gap: 6px;">
              <button class="btn btn--primary btn--xs btn-run-direct" data-name="${p.name}" style="padding: 4px 10px; font-weight: 700;">
                ▶️ Ejecutar Inmediato
              </button>
              <button class="btn btn--secondary btn--xs btn-open-params" data-name="${p.name}" title="Configurar parámetros antes de correr" style="padding: 4px 8px;">
                ⚙️ Parámetros
              </button>
            </div>
            <div style="display: flex; gap: 6px;">
              <button class="btn btn--secondary btn--xs btn-view-code" data-name="${p.name}" title="Ver código TypeScript nativo" style="padding: 4px 8px;">
                🔍 Código
              </button>
              <button class="btn btn--secondary btn--xs btn-view-diff" data-name="${p.name}" title="Ver auditoría de parches AST y diffs unificados" style="padding: 4px 8px; color: var(--accent-cyan);">
                📜 Diff & Linaje
              </button>
              <button class="btn btn--secondary btn--xs btn-repair-playbook" data-name="${p.name}" title="Diagnosticar y forzar Delta Repair hot-patch" style="padding: 4px 8px;">
                🔧 Repair
              </button>
            </div>
          </div>
        `;

        // Direct Run Handler
        const runDirectBtn = item.querySelector('.btn-run-direct');
        runDirectBtn.addEventListener('click', async () => {
          await executePlaybook(p.name, {}, runDirectBtn);
        });

        // Open Params Modal Handler
        const openParamsBtn = item.querySelector('.btn-open-params');
        openParamsBtn.addEventListener('click', () => {
          openParamsModalFor(p);
        });

        // View Code Source Handler
        const viewCodeBtn = item.querySelector('.btn-view-code');
        viewCodeBtn.addEventListener('click', async () => {
          await openCodeModalFor(p.name);
        });

        // View Diff & Lineage Handler
        const viewDiffBtn = item.querySelector('.btn-view-diff');
        viewDiffBtn.addEventListener('click', async () => {
          await openDiffModalFor(p.name);
        });

        // Diagnostic / Repair Handler
        const repairBtn = item.querySelector('.btn-repair-playbook');
        repairBtn.addEventListener('click', async () => {
          showToast(`Diagnosticando hot-patch para [${p.name}]...`);
          try {
            const repRes = await fetch('/api/playbooks/repair', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: p.name, error: 'Manual self-check diagnostic trigger' }),
            });
            const repData = await repRes.json();
            if (repData.success) {
              showToast(`🔧 Hot-Patch aplicado a [${p.name}] (<${repData.proposal.proposedDiff.estimatedTokenCost} tokens)`);
              if (liveDiffContainer) {
                liveDiffContainer.innerHTML = formatDiffHtml(
                  `--- a/${p.name}.ts\n+++ b/${p.name}.ts\n@@ -1 +1 @@\n- ${repData.proposal.proposedDiff.originalCodeSnippet}\n+ ${repData.proposal.proposedDiff.replacementCodeSnippet}`
                );
              }
              if (liveStrategyBadge) {
                liveStrategyBadge.textContent = repData.proposal.strategy.toUpperCase();
              }
              await loadMetrics();
            } else {
              showToast(`Diagnóstico: ${repData.reason || 'Sin cambios requeridos'}`);
            }
          } catch (err) {
            showToast(`Error de diagnóstico: ${err.message}`);
          }
        });

        playbooksListEl.appendChild(item);
      });
    } catch (err) {
      state.addLog('error', 'PLAYBOOK', `Failed to load playbooks list: ${err.message}`);
    }
  }

  // Core Playbook Execution routine
  async function executePlaybook(name, params = {}, triggerButton = null) {
    if (triggerButton) {
      triggerButton.disabled = true;
      triggerButton.innerHTML = '⏳ Corriendo...';
    }
    showToast(`Ejecutando playbook [${name}] (0 Tokens)...`);

    try {
      const start = performance.now();
      const res = await fetch('/api/playbooks/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, params }),
      });
      const data = await res.json();
      const elapsed = Math.round(performance.now() - start);

      if (data.success) {
        const repairNotice = data.repaired ? ' (Auto-Reparado via DeltaRepair 🔧)' : '';
        showToast(`✅ [${name}] completado en ${elapsed}ms! ~${data.tokensSaved.toLocaleString()} tokens ahorrados${repairNotice}`);
        state.addLog('info', 'PLAYBOOK', `Playbook [${name}] completed: ${elapsed}ms, ${data.tokensSaved} tokens saved${repairNotice}`);
        await loadMetrics();
      } else {
        showToast(`❌ Error en [${name}]: ${data.error}`);
        state.addLog('error', 'PLAYBOOK', `Execution error in [${name}]: ${data.error}`);
      }
    } catch (err) {
      showToast(`Fallo de conexión: ${err.message}`);
    } finally {
      if (triggerButton) {
        triggerButton.disabled = false;
        triggerButton.innerHTML = '▶️ Ejecutar Inmediato';
      }
    }
  }

  // Open Parameterized Execution Modal
  function openParamsModalFor(playbook) {
    activePlaybookForParams = playbook;
    if (paramsModalDesc) {
      paramsModalDesc.textContent = `Configuración de parámetros para [${playbook.name}] (${playbook.surface.toUpperCase()}):`;
    }

    if (paramsInputsContainer) {
      paramsInputsContainer.innerHTML = '';

      if (playbook.name.includes('odoo_monthly_statement')) {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Mes de Facturación / Conciliación</label>
            <input type="text" class="form-input" id="param-month" value="Agosto 2026" required />
          </div>
          <div class="form-group">
            <label class="form-label">Filtro de Exclusión de Departed</label>
            <input type="text" class="form-input" id="param-excluded" value="Martini, Slepski" readonly style="opacity: 0.8;" />
          </div>
        `;
      } else if (playbook.name.includes('whatsapp_dispatch_receipt')) {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Teléfono del Socio (+593...)</label>
            <input type="text" class="form-input" id="param-phone" value="+593991234567" required />
          </div>
          <div class="form-group">
            <label class="form-label">Monto del Ticket ($)</label>
            <input type="number" step="0.01" class="form-input" id="param-amount" value="45.50" required />
          </div>
          <div class="form-group">
            <label class="form-label">Referencia de Orden POS</label>
            <input type="text" class="form-input" id="param-order" value="POS/2026/0892" required />
          </div>
        `;
      } else if (playbook.name.includes('banking_voucher_pipeline')) {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Banco Destino</label>
            <select class="form-input" id="param-bank">
              <option value="BNK1">Bank A (BNK1)</option>
              <option value="BNK2">Bank B (BNK2)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Ruta del Comprobante / Voucher</label>
            <input type="text" class="form-input" id="param-voucher" value="scratch/voucher_deposito.png" required />
          </div>
        `;
      } else if (playbook.name.includes('system_sandbox_sanitizer')) {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Puerto Chrome Virtual</label>
            <input type="number" class="form-input" id="param-vport" value="" placeholder="puerto asignado" readonly />
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <input type="checkbox" id="param-purge" checked />
            <label for="param-purge" style="font-size: 11px; color: var(--text-primary);">Purgar completamente sandbox Desktop 3</label>
          </div>
        `;
      } else if (playbook.name.includes('outlook_thread_reply')) {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Filtro de Asunto / Hilo Original</label>
            <input type="text" class="form-input" id="param-subj" value="Conciliación Mensual" required />
          </div>
          <div class="form-group">
            <label class="form-label">Cuerpo de la Respuesta (.Reply)</label>
            <textarea class="form-input" id="param-body" rows="3">Estimado socio, adjuntamos la confirmación del voucher y estado contable.</textarea>
          </div>
        `;
      } else {
        paramsInputsContainer.innerHTML = `
          <div class="form-group">
            <label class="form-label">Parámetros en JSON</label>
            <textarea class="form-input" id="param-custom-json" rows="3">{}</textarea>
          </div>
        `;
      }
    }

    if (paramsModal) paramsModal.classList.add('modal-backdrop--open');
  }

  // Handle Params Modal Submit
  if (formRunParams) {
    formRunParams.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activePlaybookForParams) return;

      const params = {};
      const monthInput = document.getElementById('param-month');
      if (monthInput) params.month = monthInput.value.trim();

      const phoneInput = document.getElementById('param-phone');
      if (phoneInput) params.customerPhone = phoneInput.value.trim();

      const amountInput = document.getElementById('param-amount');
      if (amountInput) params.amount = parseFloat(amountInput.value) || 0;

      const orderInput = document.getElementById('param-order');
      if (orderInput) params.orderRef = orderInput.value.trim();

      const bankInput = document.getElementById('param-bank');
      if (bankInput) params.targetBank = bankInput.value;

      const voucherInput = document.getElementById('param-voucher');
      if (voucherInput) params.voucherPath = voucherInput.value.trim();

      const purgeInput = document.getElementById('param-purge');
      if (purgeInput) params.fullPurge = purgeInput.checked;

      const subjInput = document.getElementById('param-subj');
      if (subjInput) params.subjectFilter = subjInput.value.trim();

      const customJson = document.getElementById('param-custom-json');
      if (customJson) {
        try {
          Object.assign(params, JSON.parse(customJson.value));
        } catch {}
      }

      if (paramsModal) paramsModal.classList.remove('modal-backdrop--open');
      await executePlaybook(activePlaybookForParams.name, params);
    });
  }

  if (btnRunParamsDefault) {
    btnRunParamsDefault.addEventListener('click', async () => {
      if (!activePlaybookForParams) return;
      if (paramsModal) paramsModal.classList.remove('modal-backdrop--open');
      await executePlaybook(activePlaybookForParams.name, {});
    });
  }

  if (btnCloseParamsModal) {
    btnCloseParamsModal.addEventListener('click', () => {
      if (paramsModal) paramsModal.classList.remove('modal-backdrop--open');
    });
  }

  const openCodeModalFor = setupCodeModal();

  const openDiffModalFor = setupDiffModal({ onChange: loadMetrics });

  // Live DOM Drift Simulation Trigger
  if (btnTriggerDrift) {
    btnTriggerDrift.addEventListener('click', async () => {
      const scenario = driftScenarioSelect ? driftScenarioSelect.value : 'selector_outdated';
      btnTriggerDrift.disabled = true;
      btnTriggerDrift.innerHTML = '⚡ Simulando Drift...';
      showToast(`Simulando drift [${scenario}] en Odoo AMS...`);

      try {
        const res = await fetch('/api/playbooks/simulate-drift', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'odoo_monthly_statement', scenario }),
        });
        const data = await res.json();

        if (data.success) {
          if (liveStrategyBadge) {
            liveStrategyBadge.textContent = data.proposal.strategy.toUpperCase();
            liveStrategyBadge.style.color = 'var(--accent-emerald)';
          }

          if (liveDiffContainer) {
            liveDiffContainer.innerHTML = formatDiffHtml(data.diffFormatted);
          }

          showToast(`✅ Auto-reparación exitosa: ${data.proposal.strategy} (<${data.proposal.proposedDiff.estimatedTokenCost} tokens gastados)`);
          state.addLog('info', 'AST_REPAIR', `Drift simulated: strategy ${data.proposal.strategy}, savings verified.`);
        } else {
          showToast(`Simulación: ${data.reason || 'Fallo de análisis'}`);
        }
      } catch (err) {
        showToast(`Error al simular drift: ${err.message}`);
      } finally {
        btnTriggerDrift.disabled = false;
        btnTriggerDrift.innerHTML = '⚡ Disparar Simulación & Diff';
      }
    });
  }

  // Refresh Playbooks List Button
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      await loadPlaybooks();
      await loadMetrics();
      showToast('Catálogo de playbooks actualizado');
    });
  }

  // Fast Compiler Form Submission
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

        const res = await fetch('/api/playbooks/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, description, surface, steps }),
        });

        const data = await res.json();
        if (data.success) {
          showToast(`¡Playbook "${name}" compilado con éxito! (~${data.tokensSavedPerRun.toLocaleString()} tokens ahorrados)`);
          form.reset();
          await loadPlaybooks();
          await loadMetrics();
        } else {
          showToast(`Error al compilar: ${data.error}`);
        }
      } catch (err) {
        showToast(`Error en JSON de pasos: ${err.message}`);
      }
    });
  }

  // Initial Load
  loadPlaybooks();
  loadMetrics();
}
