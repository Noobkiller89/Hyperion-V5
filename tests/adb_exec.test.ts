import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { adbClient } from '../src/mobile/AdbClient.js';
import { xiaomiBypassEngine } from '../src/mobile/XiaomiBypassEngine.js';

/**
 * A fake `adb` on PATH records the argv it receives. Before the fix these calls were built as one
 * string and run through the PC's shell, so $(...) or backticks in a command, path or typed text ran
 * on the PC. Now every value must arrive as its own, untouched argument.
 */
const isWindows = process.platform === 'win32'; // execFile cannot launch a fake .cmd without a shell

describe.skipIf(isWindows)('adb is called without the host shell', () => {
  let dir: string;
  let log: string;
  let savedPath: string | undefined;
  const hostMarker = path.join(os.tmpdir(), `hyperion-adb-pwned-${process.pid}`);

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-adb-'));
    log = path.join(dir, 'calls.jsonl');
    const fake = path.join(dir, 'adb');
    fs.writeFileSync(fake, `#!${process.execPath}\nrequire('fs').appendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)) + '\\n');\n`);
    fs.chmodSync(fake, 0o755);
    savedPath = process.env.PATH;
    process.env.PATH = `${dir}${path.delimiter}${savedPath}`;
  });

  afterAll(() => {
    process.env.PATH = savedPath;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(hostMarker, { force: true });
  });

  beforeEach(() => fs.rmSync(log, { force: true }));

  const calls = (): string[][] => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);

  it('executeShell hands the whole command to the phone as one argument', async () => {
    const command = `ls "/sdcard/My Docs" $(touch ${hostMarker}) \`touch ${hostMarker}\` ; echo done`;
    await adbClient.executeShell(command, 'dev-1');
    expect(calls()).toEqual([['-s', 'dev-1', 'shell', command]]);
    expect(fs.existsSync(hostMarker)).toBe(false);
  });

  it('pull and push keep paths with spaces and $() intact', async () => {
    const remote = `/sdcard/a b/$(touch ${hostMarker}).jpg`;
    const local = path.join(dir, 'out dir', 'x.jpg');
    await adbClient.pullFile(remote, local, 'dev-1');
    await adbClient.pushFile(local, remote, 'dev-1');
    expect(calls()).toEqual([
      ['-s', 'dev-1', 'pull', remote, local],
      ['-s', 'dev-1', 'push', local, remote],
    ]);
    expect(fs.existsSync(hostMarker)).toBe(false);
  });

  it('typeText quotes the text for the phone shell and encodes spaces as %s', async () => {
    expect(await xiaomiBypassEngine.typeText(`a b&c'd$(x)`, 'dev-2')).toBe(true);
    expect(calls()).toEqual([['-s', 'dev-2', 'shell', 'input', 'text', `'a%sb&c'\\''d$(x)'`]]);
  });

  it('tap and swipe only ever send integers', async () => {
    await xiaomiBypassEngine.tap(10.6, 20.2, 'dev-3');
    await xiaomiBypassEngine.swipe(1, 2, 3, 4, '300; reboot' as unknown as number, 'dev-3');
    expect(calls()).toEqual([
      ['-s', 'dev-3', 'shell', 'input', 'tap', '11', '20'],
      ['-s', 'dev-3', 'shell', 'input', 'swipe', '1', '2', '3', '4', '0'],
    ]);
  });

  it('rejects a keyevent that is not a plain key name or code', async () => {
    expect(await xiaomiBypassEngine.sendKeyEvent('3; reboot', 'dev-4')).toBe(false);
    expect(await xiaomiBypassEngine.sendKeyEvent('KEYCODE_HOME', 'dev-4')).toBe(true);
    expect(calls()).toEqual([['-s', 'dev-4', 'shell', 'input', 'keyevent', 'KEYCODE_HOME']]);
  });
});
