import { chromeConnection } from '../../src/browser/ChromeConnection.js';

/**
 * Several tests intentionally call a tool (sendGmail, sendWhatsAppMessage,
 * etc.) WITHOUT dryRun to verify it honestly fails when no live CDP session
 * is available — that's the whole point of the "honestly reports failure"
 * suite from FASE R1. That premise silently broke once: a real, visible
 * Chrome instance happened to be reachable on the default CDP port during a
 * test run, so the test drove a REAL click against a REAL Gmail compose
 * window instead of hitting a genuine connection failure (harmless that
 * time — the tab was sitting on Chrome's profile picker — but it must never
 * be left to chance).
 *
 * Call this before any test that performs a real (non-dryRun) navigate/
 * type/click sequence and expects "no CDP available" to be true. If a real
 * page target IS reachable, the test skips itself instead of gambling with
 * whatever tab happens to be open.
 */
export async function hasLiveChromeTarget(): Promise<boolean> {
  try {
    const targets = await chromeConnection.listTargets();
    return targets.some((t) => t.type === 'page' && !!t.webSocketDebuggerUrl);
  } catch {
    return false;
  }
}
