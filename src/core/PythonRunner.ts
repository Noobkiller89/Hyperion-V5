import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export interface PythonRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

function pythonExecutable(): string {
  const venv = path.resolve(process.cwd(), '.venv', 'Scripts', 'python.exe');
  return fs.existsSync(venv) ? venv : process.platform === 'win32' ? 'python' : 'python3';
}

/**
 * Runs a multi-line Python script from a temp FILE. Squashing it into `python -c "..."` on one line
 * (the old approach) is a syntax error for any script with a loop or try block, so those tools
 * silently failed and returned empty results.
 */
export function runPythonScript(script: string, timeoutMs = 30000): Promise<PythonRunResult> {
  const file = path.join(os.tmpdir(), `hyperion_${crypto.randomBytes(4).toString('hex')}.py`);
  fs.writeFileSync(file, script, 'utf8');
  return new Promise((resolve) => {
    execFile(pythonExecutable(), [file], { timeout: timeoutMs, windowsHide: true, maxBuffer: 10 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }, (err: any, stdout, stderr) => {
      try {
        fs.unlinkSync(file);
      } catch {
        // temp file already gone
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || (err && !stdout ? err.message : '')), exitCode: err ? (typeof err.code === 'number' ? err.code : 1) : 0 });
    });
  });
}
