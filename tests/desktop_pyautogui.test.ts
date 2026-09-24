import { pythonDesktopReady, insideGitCheckout } from './_helpers/environment.js';
import { describe, it, expect } from 'vitest';
import { pyAutoGuiEngine } from '../src/desktop/PyAutoGuiEngine.js';

describe('PyAutoGUI & Games Superbridge Suite', () => {
  it.skipIf(!pythonDesktopReady)('should query live mouse position on desktop', async () => {
    const pos = await pyAutoGuiEngine.getMousePosition();
    expect(pos).toBeDefined();
    expect(typeof pos.x).toBe('number');
    expect(typeof pos.y).toBe('number');
  }, 15000);

  it.skipIf(!pythonDesktopReady)('should inspect screen pixel color', async () => {
    const color = await pyAutoGuiEngine.getPixelColor(100, 100);
    expect(color).toBeDefined();
    expect(typeof color.r).toBe('number');
    expect(color.hex).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it.skipIf(!pythonDesktopReady)('should perform fast MSS screenshot capture in memory', async () => {
    const shot = await pyAutoGuiEngine.screenshotFast();
    expect(shot.width).toBeGreaterThan(0);
    expect(shot.height).toBeGreaterThan(0);
    expect(shot.base64.length).toBeGreaterThan(100);
  });
});
