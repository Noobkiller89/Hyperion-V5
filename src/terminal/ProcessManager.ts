import { safeEnv } from '../core/SafeEnv.js';
import { spawn, ChildProcess, execSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { logger } from '../core/Logger.js';
import { processRegistry } from '../core/ProcessRegistry.js';

export interface ManagedProcess {
  id: string;
  command: string;
  pid: number | undefined;
  child: ChildProcess;
  startedAt: number;
  status: 'RUNNING' | 'EXITED' | 'FAILED';
  exitCode: number | null;
  logs: string[];
  maxLogLines: number;
}

export interface SpawnOptions {
  cwd?: string;
  shell?: boolean | string;
  env?: Record<string, string>;
  maxLogLines?: number;
}

export class ProcessManager {
  private static instance: ProcessManager;
  private processes: Map<string, ManagedProcess> = new Map();

  public static getInstance(): ProcessManager {
    if (!ProcessManager.instance) {
      ProcessManager.instance = new ProcessManager();
    }
    return ProcessManager.instance;
  }

  public spawnProcess(command: string, options?: SpawnOptions): string {
    const id = `task_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const maxLogLines = options?.maxLogLines || 1000;
    const cwd = options?.cwd ? path.resolve(options.cwd) : process.cwd();
    const shell = options?.shell ?? (process.platform === 'win32' ? 'powershell.exe' : true);

    const child = spawn(command, {
      cwd,
      shell,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: safeEnv({ PYTHONIOENCODING: 'utf-8', ...options?.env }),
    });

    const managed: ManagedProcess = {
      id,
      command,
      pid: child.pid,
      child,
      startedAt: Date.now(),
      status: 'RUNNING',
      exitCode: null,
      logs: [],
      maxLogLines,
    };

    const appendLog = (chunk: Buffer, streamName: 'stdout' | 'stderr') => {
      const text = chunk.toString('utf8');
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.trim().length === 0) continue;
        const entry = `[${new Date().toISOString()}][${streamName}] ${line}`;
        managed.logs.push(entry);
        if (managed.logs.length > managed.maxLogLines) {
          managed.logs.shift();
        }
      }
    };

    child.stdout?.on('data', (data) => appendLog(data, 'stdout'));
    child.stderr?.on('data', (data) => appendLog(data, 'stderr'));

    child.on('close', (code) => {
      managed.status = code === 0 ? 'EXITED' : 'FAILED';
      managed.exitCode = code;
      processRegistry.untrack(child.pid);
      logger.info('CORE', `Background process ${id} (PID ${managed.pid}) closed with exit code ${code}`);
    });

    child.on('error', (err) => {
      managed.status = 'FAILED';
      managed.logs.push(`[${new Date().toISOString()}][ERROR] ${err.message}`);
      logger.warn('PROCESS_MANAGER', `Process ${id} encountered error: ${err.message}`);
    });

    processRegistry.track(child.pid, `Background process ${id} (${command})`);
    this.processes.set(id, managed);
    logger.info('CORE', `Spawned background process ${id} (PID ${child.pid}): ${command}`);
    return id;
  }

  public sendInput(id: string, input: string): boolean {
    const proc = this.processes.get(id);
    if (!proc || proc.status !== 'RUNNING' || !proc.child.stdin) {
      return false;
    }

    try {
      proc.child.stdin.write(input.endsWith('\n') ? input : input + '\n');
      return true;
    } catch {
      return false;
    }
  }

  /** Writes exactly `text` to the task's stdin (no line ending added). */
  public writeRaw(id: string, text: string): boolean {
    const proc = this.processes.get(id);
    if (!proc || proc.status !== 'RUNNING' || !proc.child.stdin) return false;
    try {
      proc.child.stdin.write(text);
      return true;
    } catch {
      return false;
    }
  }

  public getLogs(id: string, count = 50): string[] {
    const proc = this.processes.get(id);
    if (!proc) return [];
    return proc.logs.slice(-count);
  }

  public getStatus(id: string): {
    id: string;
    command: string;
    pid: number | undefined;
    status: 'RUNNING' | 'EXITED' | 'FAILED';
    exitCode: number | null;
    uptimeMs: number;
    logCount: number;
  } | null {
    const proc = this.processes.get(id);
    if (!proc) return null;
    return {
      id: proc.id,
      command: proc.command,
      pid: proc.pid,
      status: proc.status,
      exitCode: proc.exitCode,
      uptimeMs: Date.now() - proc.startedAt,
      logCount: proc.logs.length,
    };
  }

  public listProcesses(): Array<{
    id: string;
    command: string;
    pid: number | undefined;
    status: 'RUNNING' | 'EXITED' | 'FAILED';
    uptimeMs: number;
  }> {
    return Array.from(this.processes.values()).map((p) => ({
      id: p.id,
      command: p.command,
      pid: p.pid,
      status: p.status,
      uptimeMs: Date.now() - p.startedAt,
    }));
  }

  public killProcessTree(id: string): boolean {
    const proc = this.processes.get(id);
    if (!proc || !proc.pid) return false;

    if (proc.status !== 'RUNNING') return true;

    try {
      if (process.platform === 'win32') {
        // Force kill process tree in Windows without leaving zombies
        execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: 'ignore' });
      } else {
        process.kill(-proc.pid, 'SIGKILL');
      }
      proc.status = 'EXITED';
      proc.exitCode = -1;
      logger.info('CORE', `Successfully killed process tree for task ${id} (PID ${proc.pid})`);
      return true;
    } catch (err: any) {
      // If process already dead, mark exited
      proc.child.kill();
      proc.status = 'EXITED';
      return true;
    }
  }
}

export const processManager = ProcessManager.getInstance();
