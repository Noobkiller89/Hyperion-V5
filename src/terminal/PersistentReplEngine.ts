import { spawn, ChildProcess } from 'node:child_process';
import { logger } from '../core/Logger.js';
import { stripAnsi } from './InteractiveTerminalSession.js';
import { processRegistry } from '../core/ProcessRegistry.js';

export interface ReplResult {
  output: string;
  success: boolean;
  language: 'python' | 'node' | 'powershell';
}

export class PersistentReplEngine {
  private static instance: PersistentReplEngine;
  private replProcesses: Map<string, { child: ChildProcess; buffer: string }> = new Map();

  public static getInstance(): PersistentReplEngine {
    if (!PersistentReplEngine.instance) {
      PersistentReplEngine.instance = new PersistentReplEngine();
    }
    return PersistentReplEngine.instance;
  }

  private ensureRepl(lang: 'python' | 'node' | 'powershell'): { child: ChildProcess; buffer: string } {
    const existing = this.replProcesses.get(lang);
    if (existing && !existing.child.killed && existing.child.exitCode === null) {
      return existing;
    }

    let cmd: string;
    let args: string[];

    if (lang === 'python') {
      cmd = 'python';
      args = ['-i', '-q'];
    } else if (lang === 'node') {
      cmd = 'node';
      args = ['-i'];
    } else {
      cmd = 'powershell.exe';
      args = ['-NoLogo', '-NoExit', '-Command', '-'];
    }

    const child = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        NODE_NO_WARNINGS: '1',
      },
    });

    const entry = { child, buffer: '' };

    child.stdout?.on('data', (d: Buffer) => {
      entry.buffer += stripAnsi(d.toString('utf8'));
      if (entry.buffer.length > 500000) entry.buffer = entry.buffer.slice(-250000);
    });

    child.stderr?.on('data', (d: Buffer) => {
      entry.buffer += stripAnsi(d.toString('utf8'));
      if (entry.buffer.length > 500000) entry.buffer = entry.buffer.slice(-250000);
    });

    child.on('close', () => processRegistry.untrack(child.pid));
    processRegistry.track(child.pid, `Persistent REPL (${lang})`);
    this.replProcesses.set(lang, entry);
    logger.info('REPL', `Started persistent REPL for ${lang} (PID: ${child.pid})`);
    return entry;
  }

  public async evaluate(lang: 'python' | 'node' | 'powershell', code: string, timeoutMs = 10000): Promise<ReplResult> {
    const repl = this.ensureRepl(lang);
    const startLen = repl.buffer.length;

    // Use a unique sentinel marker
    const marker = `__HY_SENTINEL_${Date.now()}__`;
    let payload = code.trim() + '\n';

    if (lang === 'python') {
      payload += `print("${marker}")\n`;
    } else if (lang === 'node') {
      payload += `console.log("${marker}")\n`;
    } else {
      payload += `Write-Host "${marker}"\n`;
    }

    repl.child.stdin?.write(payload);

    return new Promise((resolve) => {
      const startTime = Date.now();
      const interval = setInterval(() => {
        const slice = repl.buffer.slice(startLen);
        if (slice.includes(marker)) {
          clearInterval(interval);
          const cleanOutput = slice.replace(marker, '').trim();
          resolve({
            output: cleanOutput,
            success: true,
            language: lang,
          });
          return;
        }

        if (Date.now() - startTime >= timeoutMs) {
          clearInterval(interval);
          resolve({
            output: slice.trim(),
            success: false,
            language: lang,
          });
        }
      }, 50);
    });
  }

  public reset(lang?: 'python' | 'node' | 'powershell'): void {
    if (lang) {
      const entry = this.replProcesses.get(lang);
      if (entry) {
        try { entry.child.kill(); } catch {}
        this.replProcesses.delete(lang);
      }
    } else {
      for (const [k, v] of this.replProcesses.entries()) {
        try { v.child.kill(); } catch {}
      }
      this.replProcesses.clear();
    }
  }
}

export const persistentReplEngine = PersistentReplEngine.getInstance();
