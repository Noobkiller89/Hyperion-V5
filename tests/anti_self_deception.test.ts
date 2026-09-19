import { describe, it, expect } from 'vitest';
import { antiSelfDeception } from '../src/overlay/AntiSelfDeception.js';

describe('AntiSelfDeception Pipeline', () => {
  it('should detect state mutation when URL changes', () => {
    const pre = antiSelfDeception.createSnapshot('https://aera.odoo.com/odoo/pos', [
      { sid: 1, text: 'Orders', role: 'button' },
    ]);
    const post = antiSelfDeception.createSnapshot('https://aera.odoo.com/odoo/accounting', [
      { sid: 1, text: 'Invoices', role: 'button' },
    ]);

    const verdict = antiSelfDeception.evaluateMutation(pre, post);
    expect(verdict.mutated).toBe(true);
    expect(verdict.reasons.some((r) => r.includes('URL mutated'))).toBe(true);
  });

  it('should detect mutation when element count or signatures change', () => {
    const pre = antiSelfDeception.createSnapshot('https://aera.odoo.com', [
      { sid: 1, text: 'Submit', role: 'button' },
    ]);
    const post = antiSelfDeception.createSnapshot('https://aera.odoo.com', [
      { sid: 1, text: 'Submit', role: 'button' },
      { sid: 2, text: 'Confirm', role: 'button' },
    ]);

    const verdict = antiSelfDeception.evaluateMutation(pre, post);
    expect(verdict.mutated).toBe(true);
    expect(verdict.reasons.some((r) => r.includes('count changed'))).toBe(true);
  });

  it('should trigger ANTI_SELF_DECEPTION_TRIGGERED when UI state is completely inert', () => {
    const pre = antiSelfDeception.createSnapshot('https://aera.odoo.com', [
      { sid: 1, text: 'Guardar', role: 'button' },
    ]);
    const post = antiSelfDeception.createSnapshot('https://aera.odoo.com', [
      { sid: 1, text: 'Guardar', role: 'button' },
    ]);

    const verdict = antiSelfDeception.evaluateMutation(pre, post);
    expect(verdict.mutated).toBe(false);
    expect(verdict.alert).toBe('ANTI_SELF_DECEPTION_TRIGGERED');
    expect(verdict.actionableHint).toBeDefined();
  });
});
