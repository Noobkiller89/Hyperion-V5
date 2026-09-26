import { describe, it, expect, beforeEach } from 'vitest';
import { whatsAppTools } from '../src/browser/tools/WhatsAppTools.js';
import { gmailTools } from '../src/browser/tools/GmailTools.js';
import { geminiTools } from '../src/browser/tools/GeminiTools.js';

import { emailTemplateEngine } from '../src/workflow/EmailTemplateEngine.js';

import fs from 'node:fs';
import path from 'node:path';
import { stateRoot } from '../src/core/StatePaths.js';

describe('🏛️ FASE 9: Automatizaciones Especializadas B2B & Motor de Plantillas', () => {
  beforeEach(() => {
    emailTemplateEngine.seedDefaultTemplates();
  });

  describe('Pilar 1: WhatsApp Web B2B Engine (Double Check ✓✓ & Zero-Popup)', () => {
    it('TEST-9.1: honestly reports no double-check confirmation without a live CDP session', async () => {
      // FASE R1: auditDoubleCheck no longer fabricates 'delivered' — with no
      // live Chrome/WhatsApp Web session in this test environment, it must
      // report a genuine negative outcome (either a hard CDP failure or a
      // real polling timeout), never a faked success.
      const audit = await whatsAppTools.auditDoubleCheck('+593998877665', 800, 100);
      expect(audit.success).toBe(false);
      expect(['error', 'timeout_clock']).toContain(audit.state);
      expect(audit.verified).toBe(false);
    });

    it('TEST-9.2: handles network latency without crashing (honest timeout, not fake success)', async () => {
      // Forzar timeout con timeout de 50ms
      const timeoutRes = await whatsAppTools.auditDoubleCheck('+593999999999', 50, 100);
      expect(timeoutRes.success).toBe(false);
      expect(['error', 'timeout_clock']).toContain(timeoutRes.state);
    });

    it('TEST-9.4: blocks duplicate messages within 24h when skipIfAlreadySentToday is active (dryRun)', async () => {
      const res1 = await whatsAppTools.sendWhatsAppMessage({
        recipient: '+593991122334',
        message: 'Comprobante Repetido',
        dryRun: true,
      });
      expect(res1.success).toBe(true);

      const res2 = await whatsAppTools.sendWhatsAppMessage({
        recipient: '+593991122334',
        message: 'Comprobante Repetido',
        skipIfAlreadySentToday: true,
        dryRun: true,
      });
      expect(res2.state).toBe('skipped_duplicate');
    });
  });

  describe('Pilar 2: Gmail Web Contingency Engine (Dogmatic Rule 15)', () => {

    it('TEST-9.6: honestly reports no delivery toast without a live CDP session (Rule 15)', async () => {
      // FASE R1: auditDeliveryToast no longer has an "optimistic fallback" —
      // with no live Gmail tab in this test environment it must report false.
      const audit = await gmailTools.auditDeliveryToast(500);
      expect(audit).toBe(false);
    });
  });

  describe('Pilar 3: Google Gemini Web Automation & Reasoning Bridge', () => {
    it('TEST-9.7: injects prompt and awaits stream response stability (dryRun)', async () => {
      const res = await geminiTools.promptGemini({
        prompt: 'Generate an executive summary of diplomatic VAT exemptions in Ecuador.',
        saveToVault: true,
        dryRun: true,
      });

      expect(res.success).toBe(true);
      expect(res.responseMarkdown.length).toBeGreaterThan(0);
      expect(res.tokensSaved).toBe(5000);
      expect(res.savedVaultPath).toBeDefined();
      expect(fs.existsSync(res.savedVaultPath!)).toBe(true);

      // Cleanup
      if (res.savedVaultPath && fs.existsSync(res.savedVaultPath)) {
        fs.unlinkSync(res.savedVaultPath);
      }
    });

    it('TEST-9.8: persists clean extracted markdown in vault/docs directory (dryRun)', async () => {
      const res = await geminiTools.promptGemini({
        prompt: 'Tax summary test prompt',
        saveToVault: true,
        dryRun: true,
      });

      expect(res.savedVaultPath).toContain(path.join(stateRoot(), 'vault', 'docs'));
      if (res.savedVaultPath && fs.existsSync(res.savedVaultPath)) {
        fs.unlinkSync(res.savedVaultPath);
      }
    });
  });
});
