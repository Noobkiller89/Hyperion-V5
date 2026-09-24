import { describe, it, expect } from 'vitest';
import { gmailTools } from '../src/browser/tools/GmailTools.js';
import { hasLiveChromeTarget } from './_helpers/liveTargetGuard.js';

describe('📧 GmailTools — Dogmatic Rule 15 Foreground Fallback Suite', () => {
  it('honestly reports no delivery confirmation (not fake success) when there is no live CDP session', async () => {
    if (await hasLiveChromeTarget()) {
      console.warn('SKIPPED: a real Chrome page target is reachable — this test only makes sense with no live session.');
      return;
    }
    // FASE R1 fix: auditDeliveryToast used to return true on CDP failure AND
    // on timeout ("optimistic fallback") — meaning this check could never
    // catch a genuinely broken Gmail integration. It must be false here.
    const toast = await gmailTools.auditDeliveryToast(1000);
    expect(toast).toBe(false);
  });

  it('dispatches email in dryRun mode (no live CDP needed for this check)', async () => {
    const res = await gmailTools.sendGmail({
      to: 'member.test@state.gov',
      subject: 'AERA - Monthly Statement Contingency Fallback',
      body: 'Dear Member, please find attached your monthly statement.',
      dryRun: true,
    });

    expect(res.success).toBe(true);
    expect(res.to).toBe('member.test@state.gov');
    expect(res.subject).toContain('AERA - Monthly Statement');
    expect(res.tokensSaved).toBe(4100);
  });

  it('honestly reports failure (not fake success) when there is no live CDP session', async () => {
    if (await hasLiveChromeTarget()) {
      // A real page is reachable — driving a real navigate/click sequence
      // against it here would be unsafe (this exact scenario once clicked a
      // real Gmail "Send" button; harmless that time only because the tab
      // happened to be on Chrome's profile picker, not something to rely on).
      console.warn('SKIPPED: a real Chrome page target is reachable — refusing to drive a real send sequence against it.');
      return;
    }
    const res = await gmailTools.sendGmail({
      to: 'member.test@state.gov',
      subject: 'No live CDP test',
      body: 'This should fail honestly, not fake success.',
    });

    expect(res.success).toBe(false);
    expect(res.verified).toBe(false);
    expect(res.failedStep).toBeDefined();
    expect(res.error).toBeDefined();
  });
});
