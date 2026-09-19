import { exec, execSync, SpawnOptionsWithoutStdio } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { logger } from '../core/Logger.js';

export interface ExecResult {
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  elapsedMs: number;
  timedOut: boolean;
}

export interface ExecOptions {
  cwd?: string;
  timeoutMs?: number;
  shell?: 'powershell' | 'cmd' | 'bash' | 'default';
  env?: Record<string, string>;
}

export class TerminalEngine {
  private static instance: TerminalEngine;

  public static getInstance(): TerminalEngine {
    if (!TerminalEngine.instance) {
      TerminalEngine.instance = new TerminalEngine();
    }
    return TerminalEngine.instance;
  }

  public resolveShell(preferred?: 'powershell' | 'cmd' | 'bash' | 'default'): string | undefined {
    if (process.platform === 'win32') {
      if (preferred === 'cmd') return 'cmd.exe';
      if (preferred === 'bash') return 'bash.exe';
      if (preferred === 'powershell') return 'powershell.exe';
      return undefined;
    }
    return '/bin/bash';
  }

  /**
   * Executes a command asynchronously with non-blocking execution, custom shell, and timeout.
   */
  public async execCommand(command: string, options?: ExecOptions): Promise<ExecResult> {
    const startTime = Date.now();
    const timeout = options?.timeoutMs || 30000;
    const cwd = options?.cwd ? path.resolve(options.cwd) : process.cwd();
    const shell = this.resolveShell(options?.shell);

    return new Promise((resolve) => {
      let timedOut = false;

      const child = exec(
        command,
        {
          cwd,
          timeout,
          shell,
          env: {
            ...process.env,
            PYTHONIOENCODING: 'utf-8',
            ...options?.env,
          },
          maxBuffer: 10 * 1024 * 1024, // 10MB buffer
        },
        (error, stdout, stderr) => {
          const elapsedMs = Date.now() - startTime;
          if (error && error.killed) {
            timedOut = true;
          }

          resolve({
            command,
            exitCode: error ? error.code ?? 1 : 0,
            stdout: stdout.toString(),
            stderr: stderr.toString(),
            elapsedMs,
            timedOut,
          });
        }
      );
    });
  }

  /**
   * Executes a command synchronously (for fast one-shot queries)
   */
  public execSyncSafe(command: string, options?: ExecOptions): ExecResult {
    const startTime = Date.now();
    const timeout = options?.timeoutMs || 10000;
    const cwd = options?.cwd ? path.resolve(options.cwd) : process.cwd();
    const shell = this.resolveShell(options?.shell);

    try {
      const stdout = execSync(command, {
        cwd,
        timeout,
        shell,
        encoding: 'utf8',
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
          ...options?.env,
        },
      });

      return {
        command,
        exitCode: 0,
        stdout,
        stderr: '',
        elapsedMs: Date.now() - startTime,
        timedOut: false,
      };
    } catch (err: any) {
      return {
        command,
        exitCode: err.status ?? 1,
        stdout: err.stdout ? err.stdout.toString() : '',
        stderr: err.stderr ? err.stderr.toString() : err.message,
        elapsedMs: Date.now() - startTime,
        timedOut: err.code === 'ETIMEDOUT',
      };
    }
  }
}

export const terminalEngine = TerminalEngine.getInstance();
