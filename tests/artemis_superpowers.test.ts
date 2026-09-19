import { describe, it, expect } from 'vitest';
import { artemisSuperpowers } from '../src/mobile/ArtemisSuperpowers.js';

describe('Superpoderes de Artemis Android', () => {
  it('should instantiate ArtemisSuperpowers singleton with required methods', () => {
    expect(artemisSuperpowers).toBeDefined();
    expect(typeof artemisSuperpowers.dumpUiHierarchy).toBe('function');
    expect(typeof artemisSuperpowers.click).toBe('function');
    expect(typeof artemisSuperpowers.pullFile).toBe('function');
    expect(typeof artemisSuperpowers.readRecentSmsOtp).toBe('function');
  });
});
