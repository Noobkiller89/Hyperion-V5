import { describe, it, expect } from 'vitest';
import { chromeProfileManager } from '../src/browser/ChromeProfileManager.js';
import { chromeLauncher } from '../src/browser/ChromeLauncher.js';

describe('ChromeProfileManager — profile choosable any time', () => {
  it('covers Chrome, Chromium, Brave and Edge, listing profiles only for installed ones', () => {
    const overview = chromeProfileManager.overview();
    expect(overview.map((b) => b.id)).toEqual(['chrome', 'chromium', 'brave', 'edge']);
    for (const b of overview) {
      if (!b.installed) expect(b.profiles).toEqual([]);
      for (const p of b.profiles) expect(p.browser).toBe(b.id);
    }
  });

  it('an explicit profile always wins when resolving the launch profile', () => {
    expect(chromeLauncher.resolveProfileDirectory('C:\nowhere', 'Profile 9')).toBe('Profile 9');
  });
});
