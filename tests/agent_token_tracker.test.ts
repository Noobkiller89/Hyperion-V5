import { describe, it, expect, beforeEach } from 'vitest';
import { agentTokenTracker } from '../src/engines/AgentTokenTracker.js';
import { agentEventBus } from '../src/engines/AgentEventBus.js';

describe('📊 AgentTokenTracker — Telemetría de Tokens por Agente en Tiempo Real', () => {
  beforeEach(() => {
    agentTokenTracker.reset();
  });

  it('debe inicializarse con los 7 agentes del enjambre y playbooks', () => {
    const summary = agentTokenTracker.getSummary();
    expect(summary.agents.length).toBeGreaterThanOrEqual(7);

    const agentIds = summary.agents.map((a) => a.agentId);
    expect(agentIds).toContain('master_orchestrator');
    expect(agentIds).toContain('chief_web');
    expect(agentIds).toContain('chief_desktop');
    expect(agentIds).toContain('chief_mobile');
    expect(agentIds).toContain('chief_enterprise');
    expect(agentIds).toContain('playbook_runtime');
    expect(agentIds).toContain('system_janitor');
  });

  it('debe registrar consumo y ahorro de tokens con cálculo estricto de eficiencia', () => {
    const initialSummary = agentTokenTracker.getSummary();
    const initialSaved = initialSummary.totalTokensSaved;

    const res = agentTokenTracker.recordUsage('chief_web', 500, 2000);
    expect(res.tokensConsumed).toBe(500);
    expect(res.tokensSaved).toBeGreaterThanOrEqual(2000);
    expect(res.executionsCount).toBe(1);
    expect(res.efficiencyPercentage).toContain('%');

    const updatedSummary = agentTokenTracker.getSummary();
    expect(updatedSummary.totalTokensConsumed).toBe(500);
    expect(updatedSummary.totalTokensSaved).toBe(initialSaved + 2000);
  });

  it('debe actualizar métricas automáticamente ante eventos en AgentEventBus', () => {
    const initialSummary = agentTokenTracker.getSummary();
    const initialSaved = initialSummary.totalTokensSaved;

    // Disparar evento de playbook ejecutado
    agentEventBus.emit('PLAYBOOK:EXECUTED', {
      playbook: 'whatsapp_dispatch_receipt',
      elapsedMs: 140,
      tokensSaved: 4200,
      repaired: false,
      timestamp: Date.now(),
    });

    const summaryAfterPlaybook = agentTokenTracker.getSummary();
    expect(summaryAfterPlaybook.totalTokensSaved).toBe(initialSaved + 4200);

    const playbookAgent = summaryAfterPlaybook.agents.find((a) => a.agentId === 'playbook_runtime');
    expect(playbookAgent).toBeDefined();
    expect(playbookAgent!.tokensConsumed).toBe(0); // 0 tokens en Playbooks
  });

  it('debe estimar costos en USD de forma proporcional a los tokens consumidos y ahorrados', () => {
    agentTokenTracker.recordUsage('chief_enterprise', 10000, 50000);
    const summary = agentTokenTracker.getSummary();

    expect(summary.totalCostConsumedUsd).toBeGreaterThan(0);
    expect(summary.totalCostSavedUsd).toBeGreaterThan(summary.totalCostConsumedUsd);
  });
});
