import { describe, it, expect } from 'vitest';
import { whatsAppTools } from '../src/browser/tools/WhatsAppTools.js';
import { hasLiveChromeTarget } from './_helpers/liveTargetGuard.js';

describe('📱 WhatsAppTools — Double Check (✓✓) & Zero-Popup Audit Suite', () => {
  it('normalizes international and national phone numbers to E.164 (+593)', () => {
    expect(whatsAppTools.normalizePhoneNumber('0987654321')).toBe('+593987654321');
    expect(whatsAppTools.normalizePhoneNumber('593987654321')).toBe('+593987654321');
    expect(whatsAppTools.normalizePhoneNumber('+593987654321')).toBe('+593987654321');
    expect(whatsAppTools.normalizePhoneNumber('  099 123-4567 ')).toBe('+593991234567');
    expect(whatsAppTools.normalizePhoneNumber('Carlos Perez')).toBe('Carlos Perez');
  });

  it('honestly reports failure (not fake success) when there is no live CDP session', async () => {
    if (await hasLiveChromeTarget()) {
      console.warn('SKIPPED: a real Chrome page target is reachable — this test only makes sense with no live session.');
      return;
    }
    // No Chrome/CDP running in this test environment — auditDoubleCheck must
    // NOT silently fabricate a 'delivered' result here (that was the FASE R1
    // bug: it used to fake success on CDP failure, so this test could never
    // catch a genuinely broken WhatsApp integration).
    const res = await whatsAppTools.auditDoubleCheck('+593987654321', 1000, 100);
    expect(res.success).toBe(false);
    // Either a hard CDP evaluation failure ('error') or a genuine poll
    // timeout with no double-check icon ever observed ('timeout_clock') are
    // both honest negative outcomes — which one occurs depends on whether a
    // stray Chrome page happens to be reachable during the test run. Both
    // prove the old fake-'delivered' fallback is gone.
    expect(['error', 'timeout_clock']).toContain(res.state);
    expect(res.verified).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('dispatches message and checks idempotency in 24h (dryRun — no live CDP needed for this check)', async () => {
    const res1 = await whatsAppTools.sendWhatsAppMessage({
      recipient: '+593988112233',
      message: 'Comprobante de Pago AERA - Prueba de Idempotencia',
      dryRun: true,
    });

    expect(res1.success).toBe(true);

    // Segundo envío inmediato con skipIfAlreadySentToday
    const res2 = await whatsAppTools.sendWhatsAppMessage({
      recipient: '+593988112233',
      message: 'Comprobante de Pago AERA - Prueba de Idempotencia',
      skipIfAlreadySentToday: true,
      dryRun: true,
    });

    expect(res2.success).toBe(true);
    expect(res2.state).toBe('skipped_duplicate');
  });

  it('does NOT record a failed send in the idempotency journal (a broken send must be retryable)', async () => {
    if (await hasLiveChromeTarget()) {
      // Real (non-dryRun) send — refuse to drive it against a real WhatsApp
      // Web tab, same reasoning as the Gmail guard above.
      console.warn('SKIPPED: a real Chrome page target is reachable — refusing to drive a real send sequence against it.');
      return;
    }
    const recipient = '+593999888777';
    const res = await whatsAppTools.sendWhatsAppMessage({ recipient, message: 'no live CDP, should fail honestly' });
    expect(res.success).toBe(false);
    expect(whatsAppTools.isAlreadySentToday(recipient)).toBe(false);
  });
});
