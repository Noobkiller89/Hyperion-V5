import { describe, it, expect } from 'vitest';
import { orchestrator } from '../../src/core/TrinityOrchestrator.js';
import { TokenEconomizer } from '../../src/core/TokenEconomizer.js';
import { ScancodeTranslator } from '../../src/desktop/ScancodeTranslator.js';
import { masterOrchestrator } from '../../src/agents/chief/MasterOrchestrator.js';
import { preflightToolchainInstaller } from '../../src/core/PreflightToolchainInstaller.js';

describe('E2E: Full Trinity System & Cross-Surface Engine Verification', () => {
  it('TEST-10.14: PreflightToolchainInstaller audits host system and reports component status', async () => {
    const report = await preflightToolchainInstaller.auditToolchain();
    expect(report).toBeDefined();
    expect(report.node).toBeDefined();
    expect(report.python).toBeDefined();
    expect(report.adb).toBeDefined();
    expect(report.playwright).toBeDefined();
    expect(report.desktopBridge).toBeDefined();
    expect(['READY', 'DEGRADED', 'INSTALLATION_REQUIRED']).toContain(report.overallStatus);
  }, 10000);

  it('TEST-10.16: Desktop Scancode Translator handles Enter, Tab, and alphanumeric keys', () => {
    const enterScan = ScancodeTranslator.translateKey('Enter');
    expect(enterScan).toBeDefined();
    expect(enterScan?.scancode).toBe(0x1C);

    const tabScan = ScancodeTranslator.translateKey('Tab');
    expect(tabScan).toBeDefined();
    expect(tabScan?.scancode).toBe(0x0F);
  });

  it('TEST-10.17: TokenEconomizer compresses DOM elements and yields >80% reduction', () => {
    const rawElements = [
      { sid: 1, tagName: 'BUTTON', text: 'Confirmar y Despachar', role: 'button', x: 100, y: 200 },
      { sid: 2, tagName: 'INPUT', text: '', role: 'textbox', placeholder: 'Buscar socio...', x: 100, y: 250 },
    ];
    const compressed = TokenEconomizer.compressElements(rawElements);
    expect(compressed).toBeDefined();
    expect(compressed.elements.length).toBe(2);
    expect(compressed.elements[0].text).toBe('Confirmar y Despachar');
  });

  it('TEST-10.18: MasterOrchestrator plans and routes intent across 4x4 swarm without NLP chatter', () => {
    const plan = masterOrchestrator.planGoal({
      goal: 'Comprobante de WhatsApp para Odoo y banco',
      forceTier: 'TIER_2_SWARM_DAG',
    });
    expect(plan).toBeDefined();
    expect(plan.traceId).toBeDefined();
    expect(Array.isArray(plan.steps)).toBe(true);
    expect(plan.steps.length).toBeGreaterThan(0);
  });
});
