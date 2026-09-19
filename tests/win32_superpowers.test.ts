import { describe, it, expect } from 'vitest';
import { win32Superpowers } from '../src/desktop/Win32Superpowers.js';

describe('Superpoderes de Windows Win32', () => {
  it('should instantiate Win32Superpowers singleton with required methods', () => {
    expect(win32Superpowers).toBeDefined();
    expect(typeof win32Superpowers.listWindows).toBe('function');
    expect(typeof win32Superpowers.focusWindow).toBe('function');
    expect(typeof win32Superpowers.switchDesktop).toBe('function');
    expect(typeof win32Superpowers.click).toBe('function');
    expect(typeof win32Superpowers.sendHardwareScancode).toBe('function');
    expect(typeof win32Superpowers.getClipboard).toBe('function');
    expect(typeof win32Superpowers.setClipboard).toBe('function');
    expect(typeof win32Superpowers.performDesktopOcr).toBe('function');
  });

  it('should safely query windows list via bridge without crashing', async () => {
    // Queries port 9000 or returns empty array if bridge offline
    const windows = await win32Superpowers.listWindows();
    expect(Array.isArray(windows)).toBe(true);
  });
});
