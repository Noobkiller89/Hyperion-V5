import { describe, it, expect } from 'vitest';
import { cdpSuperpowers } from '../src/browser/CdpSuperpowers.js';

describe('Superpoderes de Chrome Dev (CDP)', () => {
  it('should instantiate CdpSuperpowers singleton with required methods', () => {
    expect(cdpSuperpowers).toBeDefined();
    expect(typeof cdpSuperpowers.setupBypasses).toBe('function');
    expect(typeof cdpSuperpowers.uploadFilesDirect).toBe('function');
    expect(typeof cdpSuperpowers.getCookies).toBe('function');
    expect(typeof cdpSuperpowers.setCookie).toBe('function');
    expect(typeof cdpSuperpowers.getLocalStorage).toBe('function');
  });
});
