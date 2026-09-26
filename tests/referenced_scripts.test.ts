import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Every helper script the TypeScript side launches has to be in the repo. `.gitignore` once
 * swallowed src/desktop/py_bridge/, so a fresh clone had no Desktop Bridge server and the Win32
 * surface silently degraded.
 *
 * KNOWN_MISSING lists the ones still absent from the repo; remove an entry once its file is
 * committed (the last test fails as a reminder).
 */
const KNOWN_MISSING = new Set(['src/desktop/py_bridge/desktop_bridge_server.py', 'src/desktop/py_bridge/pyautogui_worker.py']);

const SRC = path.resolve(process.cwd(), 'src');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'public' ? [] : walk(p);
    return p.endsWith('.ts') ? [p] : [];
  });
}

/** path.resolve(process.cwd(), 'a', 'b', 'c.py') -> a/b/c.py */
function referencedScripts(): string[] {
  const found = new Set<string>();
  const re = /path\.resolve\(process\.cwd\(\),\s*((?:'[^']+',\s*)*'[^']+\.(?:py|ps1)')\)/g;
  for (const file of walk(SRC)) {
    for (const m of fs.readFileSync(file, 'utf8').matchAll(re)) {
      found.add(m[1].split(',').map((p) => p.trim().slice(1, -1)).join('/'));
    }
  }
  return [...found].sort();
}

describe('Scripts launched by the app', () => {
  it('finds the script references (sanity check of the scanner)', () => {
    expect(referencedScripts()).toContain('src/desktop/py_bridge/desktop_bridge_server.py');
  });

  it('are all present, apart from the documented KNOWN_MISSING ones', () => {
    const missing = referencedScripts().filter((p) => !fs.existsSync(p) && !KNOWN_MISSING.has(p));
    expect(missing).toEqual([]);
  });

  it('none is ignored by git', async () => {
    const { execFileSync } = await import('node:child_process');
    for (const p of referencedScripts()) {
      let ignored = true;
      try {
        execFileSync('git', ['check-ignore', '-q', p], { stdio: 'ignore' });
      } catch {
        ignored = false; // exit 1 = not ignored
      }
      expect(ignored, `${p} is gitignored`).toBe(false);
    }
  });

  it('KNOWN_MISSING has no stale entries', () => {
    const stale = [...KNOWN_MISSING].filter((p) => fs.existsSync(p));
    expect(stale, 'these files exist now: remove them from KNOWN_MISSING').toEqual([]);
  });
});
