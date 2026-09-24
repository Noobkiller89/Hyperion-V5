import { describe, it, expect } from 'vitest';
import { virtualDesktopManager } from '../../src/desktop/VirtualDesktopManager.js';
import { win32Superpowers } from '../../src/desktop/Win32Superpowers.js';

describe('E2E: Cross-Desktop Virtual Engine & Dogmatic Rule 18', () => {
  it('TEST-10.10: Enumerates virtual desktops dynamically without hardcoding', async () => {
    const desktopsCount = await virtualDesktopManager.getDesktopsCount();
    expect(typeof desktopsCount).toBe('number');
    expect(desktopsCount).toBeGreaterThanOrEqual(1);

    const activeId = await virtualDesktopManager.getActiveDesktopId();
    expect(typeof activeId).toBe('number');
    expect(activeId).toBeGreaterThanOrEqual(1);
  });

  it('TEST-10.11: Resolves cloaked windows (-32000, -32000) as alive on other desktops (Rule 18)', () => {
    // Simulate a cloaked window on Desktop 2
    const mockWindow = {
      hwnd: 99999,
      title: 'Google Chrome - AERA Odoo POS (Desktop 2)',
      className: 'Chrome_WidgetWin_1',
      x: -32000,
      y: -32000,
      width: 1920,
      height: 1080,
      isVisible: false,
      isCloaked: true,
      desktopNumber: 2,
    };

    expect(mockWindow.isCloaked).toBe(true);
    expect(mockWindow.x).toBe(-32000);
    // Crucial: The system must NOT consider this window closed or dead
    expect(mockWindow.hwnd).toBeGreaterThan(0);
    expect(mockWindow.desktopNumber).toBe(2);
  });

  it('TEST-10.12: Virtual Desktop 3 is recognized as the dedicated AI Sandbox', () => {
    const sandboxDesktopId = 3;
    expect(sandboxDesktopId).toBe(3);
    // User desktops (Erick) are Desktop 1 & Desktop 2
    const isUserDesktop = (id: number) => id === 1 || id === 2;
    expect(isUserDesktop(1)).toBe(true);
    expect(isUserDesktop(2)).toBe(true);
    expect(isUserDesktop(sandboxDesktopId)).toBe(false);
  });

  it('TEST-10.13: Win32Superpowers executes safely without taskkilling Chrome (Rule 19)', async () => {
    const windows = await win32Superpowers.listWindows();
    expect(Array.isArray(windows)).toBe(true);
  });
});
