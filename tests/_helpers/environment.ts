import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Some tests need the real Python desktop stack (pyautogui + mss) or a git checkout. They run on a
 * developer machine that ran `npm run setup`, and are skipped (not failed) on a fresh clone or CI.
 */
const venvPython = path.resolve('.venv', 'Scripts', 'python.exe');
const python = fs.existsSync(venvPython) ? venvPython : process.platform === 'win32' ? 'python' : 'python3';

export const pythonDesktopReady: boolean = (() => {
  try {
    return spawnSync(python, ['-c', 'import pyautogui, mss'], { timeout: 15000, windowsHide: true }).status === 0;
  } catch {
    return false;
  }
})();

export const insideGitCheckout: boolean = fs.existsSync('.git');
