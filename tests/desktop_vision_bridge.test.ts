import { pythonDesktopReady, insideGitCheckout } from './_helpers/environment.js';
import { describe, it, expect } from 'vitest';
import { desktopVisionEngine } from '../src/desktop/DesktopVisionEngine.js';
import { desktopBridgeClient } from '../src/desktop/DesktopBridgeClient.js';

describe('Desktop Vision Engine & Bridge Client Suite (Phase 4 & 5)', () => {
  it.skipIf(!pythonDesktopReady)('should capture screen fast via DesktopVisionEngine', async () => {
    const shot = await desktopVisionEngine.captureScreenFast();
    expect(shot.width).toBeGreaterThan(0);
    expect(shot.height).toBeGreaterThan(0);
    expect(shot.base64.length).toBeGreaterThan(100);
  }, 25000);

  it.skipIf(!pythonDesktopReady)('should inspect pixel color at screen coordinates', async () => {
    const pixel = await desktopVisionEngine.getPixelColor(100, 100);
    expect(pixel).toBeDefined();
    expect(pixel.hex).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(typeof pixel.r).toBe('number');
  }, 25000);

  it('should handle template matching when template file is absent', async () => {
    const result = await desktopVisionEngine.locateOnScreen('non_existent_button_template.png');
    expect(result.found).toBe(false);
  }, 25000);

  it('should query DesktopBridgeClient status and fallback cleanly', async () => {
    const status = await desktopBridgeClient.getStatus();
    expect(status).toBeDefined();
    expect(['PORT_9003_REST', 'PORT_9000_REST', 'PYAUTOGUI_FALLBACK']).toContain(status.mode);
  }, 25000);

  it.skipIf(!pythonDesktopReady)('should execute smooth move and mouse click via bridge client', async () => {
    const moveOk = await desktopBridgeClient.moveTo(500, 500, true, 0.05);
    expect(moveOk).toBe(true);

    const pos = await desktopBridgeClient.getMousePos();
    expect(typeof pos.x).toBe('number');
  }, 25000);
});
