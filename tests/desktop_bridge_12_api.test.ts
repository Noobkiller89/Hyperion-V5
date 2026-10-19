import { pythonDesktopReady, insideGitCheckout } from './_helpers/environment.js';
import { describe, it, expect } from 'vitest';
import { desktopBridgeClient } from '../src/desktop/DesktopBridgeClient.js';

describe('🌉 DesktopBridgeClient — 12 REST Endpoints & Resilient Fallback', () => {
  it('TEST-5.1.1: should getStatus cleanly and identify fallback or live mode', async () => {
    const status = await desktopBridgeClient.getStatus();
    expect(status).toBeDefined();
    expect(['PORT_9000_REST', 'PORT_9003_REST', 'PYAUTOGUI_FALLBACK']).toContain(status.mode);
    expect(typeof status.online).toBe('boolean');
  });

  // The Windows CI runner has no interactive clipboard session, so it reads back empty there.
  it.skipIf(!!process.env.CI)('TEST-5.1.2: should support atomic clipboard get and set', async () => {
    const testSecret = 'Hyperion-Token-9003-V5-Test';
    const setOk = await desktopBridgeClient.setClipboard(testSecret);
    expect(setOk).toBe(true);

    const retrieved = await desktopBridgeClient.getClipboard();
    expect(retrieved).toBe(testSecret);
  });

  it.skipIf(!pythonDesktopReady)('TEST-5.1.3: should dispatch scancode key press via pressScancode', async () => {
    // Should succeed via REST or fallback to PyAutoGUI without throwing
    const pressOk = await desktopBridgeClient.pressScancode('space', 'press', 30);
    expect(pressOk).toBe(true);
  });

  it('TEST-5.1.4: should support launch and kill endpoint contracts gracefully', async () => {
    // Graceful handling when endpoint is not running live application
    const killRes = await desktopBridgeClient.kill({ pid: 999999 }, false);
    expect(typeof killRes).toBe('boolean');
  });

  it('TEST-5.1.5: should switch virtual desktop with fallback', async () => {
    const switchOk = await desktopBridgeClient.switchDesktop(1);
    expect(switchOk).toBe(true);
  });

  it.skipIf(!pythonDesktopReady)('TEST-5.7.1: should fallback to PyAutoGUI when primary endpoint fails', async () => {
    const client = desktopBridgeClient;
    const originalUrl = client.getBaseUrl();

    try {
      // Point to an invalid unreachable port to verify local PyAutoGUI resilience
      client.setBaseUrl('http://127.0.0.1:59999');

      // getStatus should cleanly fallback to local PyAutoGUI without crashing
      const status = await client.getStatus();
      expect(status.online).toBe(false);
      expect(status.mode).toBe('PYAUTOGUI_FALLBACK');

      // Click should fallback to PyAutoGUI
      const clickRes = await client.click(10, 10, 'left', 1);
      expect(clickRes).toBe(true);
    } finally {
      client.setBaseUrl(originalUrl);
    }
  });
});
