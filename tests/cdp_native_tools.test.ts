import { describe, it, expect } from 'vitest';
import { cdpNativeTools } from '../src/browser/CdpNativeTools.js';
import { browserInputTools } from '../src/browser/tools/BrowserInputTools.js';
import { browserNavigationTools } from '../src/browser/tools/BrowserNavigationTools.js';

describe('Chrome Core V2 & CDP Native Tools Suite', () => {
  it('should expose all 25+ native tools on the master facade', () => {
    expect(typeof cdpNativeTools.navigate).toBe('function');
    expect(typeof cdpNativeTools.getUrl).toBe('function');
    expect(typeof cdpNativeTools.click).toBe('function');
    expect(typeof cdpNativeTools.type).toBe('function');
    expect(typeof cdpNativeTools.hover).toBe('function');
    expect(typeof cdpNativeTools.scroll).toBe('function');
    expect(typeof cdpNativeTools.screenshot).toBe('function');
    expect(typeof cdpNativeTools.getText).toBe('function');
    expect(typeof cdpNativeTools.evaluate).toBe('function');
    expect(typeof cdpNativeTools.printToPdf).toBe('function');
    expect(typeof cdpNativeTools.extract).toBe('function');
    expect(typeof cdpNativeTools.uploadFile).toBe('function');
    expect(typeof cdpNativeTools.emulateDevice).toBe('function');
    expect(typeof cdpNativeTools.visionStart).toBe('function');
    expect(typeof cdpNativeTools.visionStop).toBe('function');
    expect(typeof cdpNativeTools.b2bWhatsApp).toBe('function');
    expect(typeof cdpNativeTools.b2bGemini).toBe('function');
    expect(typeof cdpNativeTools.b2bSocial).toBe('function');
  });

  it('should support deterministic wait', async () => {
    const t0 = Date.now();
    await browserNavigationTools.wait(100);
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeGreaterThanOrEqual(90);
  });
});
