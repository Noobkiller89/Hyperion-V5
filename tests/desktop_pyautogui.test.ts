import { describe, it, expect } from 'vitest';
import { pyAutoGuiEngine } from '../src/desktop/PyAutoGuiEngine.js';
import { gamesSuperbridge } from '../src/games/GamesSuperbridge.js';

describe('PyAutoGUI & Games Superbridge Suite', () => {
  it('should query live mouse position on desktop', async () => {
    const pos = await pyAutoGuiEngine.getMousePosition();
    expect(pos).toBeDefined();
    expect(typeof pos.x).toBe('number');
    expect(typeof pos.y).toBe('number');
  }, 15000);

  it('should inspect screen pixel color', async () => {
    const color = await pyAutoGuiEngine.getPixelColor(100, 100);
    expect(color).toBeDefined();
    expect(typeof color.r).toBe('number');
    expect(color.hex).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('should perform fast MSS screenshot capture in memory', async () => {
    const shot = await pyAutoGuiEngine.screenshotFast();
    expect(shot.width).toBeGreaterThan(0);
    expect(shot.height).toBeGreaterThan(0);
    expect(shot.base64.length).toBeGreaterThan(100);
  });

  it('should list Games Vault catalog and audit GTA Mixed configuration', async () => {
    const catalog = gamesSuperbridge.listCatalog();
    expect(Array.isArray(catalog)).toBe(true);

    const audit = await gamesSuperbridge.auditGtaMixed();
    expect(audit).toBeDefined();
    expect(audit.checks).toBeDefined();
    expect(['READY_TO_TEST', 'NEEDS_CALIBRATION']).toContain(audit.verdict);
  });
});
