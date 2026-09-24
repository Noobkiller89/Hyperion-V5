/**
 * 📊 token-meter-modal.js
 * ============================================================================
 * Live Token Consumption & Savings Telemetry Modal by Agent / Subchief.
 * Displays real-time breakdown of prompt/completion tokens, zero-token savings,
 * and cost estimates partitioned per agent in the 3-Tier Swarm.
 * ============================================================================
 */

import { showToast } from './badge-interactor.js';

export function setupTokenMeterModal() {
  const modal = document.getElementById('token-meter-modal');
  const btnOpen = document.getElementById('btn-open-tokens');
  const metricSavings = document.getElementById('metric-savings');
  const btnClose = document.getElementById('btn-close-tokens-modal');
  const btnReset = document.getElementById('btn-reset-tokens');

  if (!modal) return;

  const openModal = async () => {
    modal.classList.add('modal-backdrop--open');
    await fetchAndRenderTokens();
  };

  const closeModal = () => {
    modal.classList.remove('modal-backdrop--open');
  };

  if (btnOpen) btnOpen.addEventListener('click', openModal);
  if (metricSavings) metricSavings.parentElement?.addEventListener('click', openModal);
  if (btnClose) btnClose.addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (btnReset) {
    btnReset.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/tokens/reset', { method: 'POST' });
        if (res.ok) {
          showToast('📊 Contadores de tokens reiniciados', 'info');
          await fetchAndRenderTokens();
        }
      } catch (err) {
        showToast(`Error al reiniciar: ${err.message}`, 'error');
      }
    });
  }

  // Polling when modal is open
  setInterval(() => {
    if (modal.classList.contains('modal-backdrop--open')) {
      fetchAndRenderTokens();
    }
  }, 2500);
}

export async function fetchAndRenderTokens() {
  try {
    const res = await fetch('/api/tokens/usage');
    if (!res.ok) return;
    const data = await res.json();
    renderTokenTelemetry(data);
  } catch {
    // Quiet fail on network hiccups
  }
}

function renderTokenTelemetry(data) {
  const totalConsumedEl = document.getElementById('token-total-consumed');
  const totalSavedEl = document.getElementById('token-total-saved');
  const totalCostConsumedEl = document.getElementById('token-cost-consumed');
  const totalCostSavedEl = document.getElementById('token-cost-saved');
  const efficiencyEl = document.getElementById('token-efficiency-rate');
  const agentListEl = document.getElementById('token-agent-list');

  if (totalConsumedEl) totalConsumedEl.textContent = `${Number(data.totalTokensConsumed || 0).toLocaleString()} TK`;
  if (totalSavedEl) totalSavedEl.textContent = `${Number(data.totalTokensSaved || 0).toLocaleString()} TK`;
  if (totalCostConsumedEl) totalCostConsumedEl.textContent = `$${Number(data.totalCostConsumedUsd || 0).toFixed(4)} USD`;
  if (totalCostSavedEl) totalCostSavedEl.textContent = `$${Number(data.totalCostSavedUsd || 0).toFixed(4)} USD`;
  if (efficiencyEl) efficiencyEl.textContent = data.overallEfficiencyPercentage || '100%';

  if (!agentListEl || !Array.isArray(data.agents)) return;

  agentListEl.innerHTML = data.agents
    .map((agent) => {
      const consumed = Number(agent.tokensConsumed || 0);
      const saved = Number(agent.tokensSaved || 0);
      const total = consumed + saved;
      const consumedPct = total > 0 ? Math.round((consumed / total) * 100) : 0;
      const savedPct = total > 0 ? Math.round((saved / total) * 100) : 100;

      const domainColors = {
        orchestrator: '#c084fc',
        web: '#38bdf8',
        desktop: '#60a5fa',
        mobile: '#34d399',
        enterprise: '#fbbf24',
        playbook: '#10b981',
        system: '#94a3b8',
      };
      const badgeColor = domainColors[agent.domain] || '#94a3b8';

      return `
        <div style="background: hsla(220, 39%, 8%, 0.85); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 12px; display: flex; flex-direction: column; gap: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 16px;">${agent.icon || '🤖'}</span>
              <div>
                <div style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${agent.agentName}</div>
                <div style="font-size: 10px; color: ${badgeColor}; text-transform: uppercase; font-weight: 600;">[${agent.domain}] • ${agent.executionsCount || 0} llamadas</div>
              </div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 11px; font-weight: 700; color: var(--accent-emerald);">Ahorro: ${agent.efficiencyPercentage}</span>
              <div style="font-size: 10px; color: var(--text-muted);">Costo: $${Number(agent.costConsumedUsd || 0).toFixed(4)}</div>
            </div>
          </div>

          <!-- Progress bar comparing Consumed vs Saved -->
          <div style="width: 100%; height: 8px; background: hsla(220, 39%, 4%, 0.9); border-radius: 4px; overflow: hidden; display: flex;">
            <div style="width: ${consumedPct}%; background: linear-gradient(90deg, #f43f5e, #fb7185);" title="Consumido: ${consumed.toLocaleString()} tokens (${consumedPct}%)"></div>
            <div style="width: ${savedPct}%; background: linear-gradient(90deg, #10b981, #34d399);" title="Ahorrado: ${saved.toLocaleString()} tokens (${savedPct}%)"></div>
          </div>

          <div style="display: flex; justify-content: space-between; font-size: 10px; color: var(--text-muted); font-family: var(--font-mono);">
            <span style="color: #fb7185;">🔴 Consumo: ${consumed.toLocaleString()} tk</span>
            <span style="color: #34d399;">🟢 Ahorrado: ${saved.toLocaleString()} tk</span>
          </div>
        </div>
      `;
    })
    .join('');
}
