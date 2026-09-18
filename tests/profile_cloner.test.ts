import { describe, it, expect } from 'vitest';
import { profileCloner } from '../src/browser/ProfileCloner.js';

describe('ProfileCloner', () => {
  it('should identify lock files and journals in exclusion list', () => {
    expect(profileCloner.shouldExclude('SingletonLock', false)).toBe(true);
    expect(profileCloner.shouldExclude('SingletonCookie', false)).toBe(true);
    expect(profileCloner.shouldExclude('SingletonSocket', false)).toBe(true);
    expect(profileCloner.shouldExclude('LOCK', false)).toBe(true);
    expect(profileCloner.shouldExclude('Cookies-journal', false)).toBe(true);
    expect(profileCloner.shouldExclude('temp_file.tmp', false)).toBe(true);
  });

  it('should exclude heavy cache directories from clone', () => {
    expect(profileCloner.shouldExclude('Cache', true)).toBe(true);
    expect(profileCloner.shouldExclude('Code Cache', true)).toBe(true);
    expect(profileCloner.shouldExclude('GPUCache', true)).toBe(true);
    expect(profileCloner.shouldExclude('Crashpad', true)).toBe(true);
  });

  it('should permit standard session and state files', () => {
    expect(profileCloner.shouldExclude('Preferences', false)).toBe(false);
    expect(profileCloner.shouldExclude('Cookies', false)).toBe(false);
    expect(profileCloner.shouldExclude('Local State', false)).toBe(false);
    expect(profileCloner.shouldExclude('Bookmarks', false)).toBe(false);
  });

  it('should generate distinct profile path per port', () => {
    const p9222 = profileCloner.getTargetProfilePath(9222);
    const p9225 = profileCloner.getTargetProfilePath(9225);

    expect(p9222).toContain('port_9222');
    expect(p9225).toContain('port_9225');
    expect(p9222).not.toBe(p9225);
  });
});
