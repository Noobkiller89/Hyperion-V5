import { describe, it, expect, vi, afterEach } from 'vitest';
import { realChromeManager } from '../src/browser/RealChromeManager.js';

afterEach(() => vi.restoreAllMocks());

describe('RealChromeManager — attach to the user\'s real Chrome', () => {
  it('never closes or relaunches the browser when CDP is unavailable; it explains how to enable it', async () => {
    vi.spyOn(realChromeManager, 'isCdpReady').mockResolvedValue(false);
    vi.spyOn(realChromeManager, 'readActivePort').mockReturnValue(null);
    const res = await realChromeManager.takeControl('chrome', 'Default', 65000, true);
    expect(res.success).toBe(false);
    expect(res.relaunched).toBe(false);
    expect(res.note).toContain('chrome://inspect/#remote-debugging');
  });

  it('attaches to the port published in DevToolsActivePort without touching the browser', async () => {
    vi.spyOn(realChromeManager, 'readActivePort').mockReturnValue(65111);
    vi.spyOn(realChromeManager, 'isCdpReady').mockImplementation(async (p: number) => p === 65111);
    const res = await realChromeManager.takeControl('chrome', 'Default', 65000, false);
    expect(res.success).toBe(true);
    expect(res.port).toBe(65111);
    expect(res.relaunched).toBe(false);
  });
});
