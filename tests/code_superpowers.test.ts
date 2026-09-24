import { pythonDesktopReady, insideGitCheckout } from './_helpers/environment.js';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { codeFileSystem } from '../src/code/CodeFileSystem.js';
import { gitSuperpowers } from '../src/code/GitSuperpowers.js';

describe('Code Superpowers Suite', () => {
  const testDir = path.resolve(process.cwd(), '.hyperion', 'test_code_fs');
  const testFile = path.join(testDir, 'sample.txt');

  beforeEach(() => {
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
    fs.writeFileSync(
      testFile,
      'Line 1: Alpha\nLine 2: Beta\nLine 3: Gamma\nLine 4: Delta\nLine 5: Epsilon\n',
      'utf8'
    );
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('should view file with precise line range', async () => {
    const res = await codeFileSystem.viewFile(testFile, 2, 4);
    expect(res.totalLines).toBeGreaterThanOrEqual(5);
    expect(res.startLine).toBe(2);
    expect(res.endLine).toBe(4);
    expect(res.content).toContain('2: Line 2: Beta');
    expect(res.content).toContain('4: Line 4: Delta');
    expect(res.content).not.toContain('1: Line 1: Alpha');
  });

  it('should write file and create parent directories recursively', async () => {
    const deepFile = path.join(testDir, 'nested', 'deep', 'hello.ts');
    const ok = await codeFileSystem.writeFile(deepFile, 'export const HELLO = "WORLD";');
    expect(ok).toBe(true);
    expect(fs.existsSync(deepFile)).toBe(true);
    expect(fs.readFileSync(deepFile, 'utf8')).toBe('export const HELLO = "WORLD";');
  });

  it('should surgically edit file content via exact match replacement', async () => {
    const res = await codeFileSystem.editFile(
      testFile,
      'Line 3: Gamma',
      'Line 3: Gamma MODIFIED'
    );
    expect(res.success).toBe(true);
    expect(res.replacementsCount).toBe(1);

    const updated = fs.readFileSync(testFile, 'utf8');
    expect(updated).toContain('Line 3: Gamma MODIFIED');
  });

  it('should grep search patterns with line numbers and content', async () => {
    const grepRes = await codeFileSystem.grepSearch(testDir, 'Delta');
    expect(grepRes.totalMatches).toBe(1);
    expect(grepRes.matches[0].lineNumber).toBe(4);
    expect(grepRes.matches[0].lineContent).toContain('Line 4: Delta');
  });

  it('should list directory entries with sizes', async () => {
    const list = await codeFileSystem.listDir(testDir);
    expect(list.length).toBeGreaterThanOrEqual(1);
    const sample = list.find((e) => e.name === 'sample.txt');
    expect(sample).toBeDefined();
    expect(sample?.isDir).toBe(false);
    expect(sample?.sizeBytes).toBeGreaterThan(0);
  });

  it.skipIf(!insideGitCheckout)('should query git status without breaking stdout', async () => {
    const status = await gitSuperpowers.getStatus();
    expect(status.branch).toBeDefined();
    expect(Array.isArray(status.modified)).toBe(true);
  });
});
