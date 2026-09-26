import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { stateRoot, statePath } from '../src/core/StatePaths.js';

const SRC = path.resolve(process.cwd(), 'src');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'public' ? [] : walk(p);
    return p.endsWith('.ts') ? [p] : [];
  });
}

describe('State paths', () => {
  it('the test run points the state root away from the project', () => {
    expect(stateRoot()).not.toBe(path.resolve(process.cwd(), '.hyperion'));
    expect(statePath('vault')).toBe(path.join(stateRoot(), 'vault'));
  });

  it('the credential vault lives under the state root', async () => {
    const { dynamicCredentialManager } = await import('../src/core/DynamicCredentialManager.js');
    dynamicCredentialManager.setCredential('state_paths_test', 'k', 'v', true);
    try {
      expect(fs.existsSync(statePath('vault', 'credentials.enc'))).toBe(true);
    } finally {
      dynamicCredentialManager.deleteCredential('state_paths_test', 'k');
    }
  });

  it('no module builds a <cwd>/.hyperion path by hand (use statePath)', () => {
    // Deliberate exceptions: installed tools and junctions to the user's real browser data are not
    // run state, and the port manager is only persisted outside tests.
    const allowed = ['PreflightToolchainInstaller.ts', 'BrowserCatalog.ts', 'DynamicPortManager.ts', 'StatePaths.ts'];
    const offenders = walk(SRC)
      .filter((f) => !allowed.includes(path.basename(f)))
      .filter((f) => /process\.cwd\(\),\s*'\.hyperion'/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});
