import { spawn, ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { logger } from '../core/Logger.js';
import { processRegistry } from '../core/ProcessRegistry.js';

export function stripAnsi(text: string): string {
  // Strips ANSI escape sequences and control characters
  return text
    .replace(/\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, '')
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, '');
}

export interface InteractiveSessionOptions {
  cwd?: string;
  env?: Record<string, string>;
  shell?: string;
}

export interface InteractiveSessionInfo {
  id: string;
  command: string;
  pid?: number;
  status: 'ACTIVE' | 'CLOSED';
  createdAt: number;
}

export class InteractiveTerminalSession {
  private static instance: InteractiveTerminalSession;
  private sessions: Map<
    string,
    {
      child: ChildProcess;
      buffer: string;
      rawBuffer: string;
      status: 'ACTIVE' | 'CLOSED';
      command: string;
      createdAt: number;
    }
  > = new Map();
  private outputListeners: Map<string, Array<(data: string) => void>> = new Map();

  public static getInstance(): InteractiveTerminalSession {
    if (!InteractiveTerminalSession.instance) {
      InteractiveTerminalSession.instance = new InteractiveTerminalSession();
    }
    return InteractiveTerminalSession.instance;
  }

  public startSession(command: string, options?: InteractiveSessionOptions): string {
    const id = `tty_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const cwd = options?.cwd ? path.resolve(options.cwd) : process.cwd();
    const shell = options?.shell ?? (process.platform === 'win32' ? 'cmd.exe' : '/bin/bash');

    // Spawn with stdin, stdout, stderr piped
    const child = spawn(command, {
      cwd,
      shell,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        TERM: 'xterm-256color',
        PYTHONIOENCODING: 'utf-8',
        ...options?.env,
      },
    });

    const sessionData = {
      child,
      buffer: '',
      rawBuffer: '',
      status: 'ACTIVE' as 'ACTIVE' | 'CLOSED',
      command,
      createdAt: Date.now(),
    };

    const notify = (chunk: string) => {
      const listeners = this.outputListeners.get(id);
      if (listeners) {
        listeners.forEach((cb) => {
          try { cb(chunk); } catch {}
        });
      }
    };

    child.stdout?.on('data', (data: Buffer) => {
      const text = data.toString('utf8');
      sessionData.rawBuffer += text;
      sessionData.buffer += stripAnsi(text);
      if (sessionData.buffer.length > 500000) {
        sessionData.buffer = sessionData.buffer.slice(-250000);
      }
      notify(text);
    });

    child.stderr?.on('data', (data: Buffer) => {
      const text = data.toString('utf8');
      sessionData.rawBuffer += text;
      sessionData.buffer += stripAnsi(text);
      if (sessionData.buffer.length > 500000) {
        sessionData.buffer = sessionData.buffer.slice(-250000);
      }
      notify(text);
    });

    child.on('close', () => {
      sessionData.status = 'CLOSED';
      processRegistry.untrack(child.pid);
      logger.info('TERMINAL', `Interactive session ${id} closed.`);
    });

    processRegistry.track(child.pid, `Interactive terminal session ${id} (${command})`);
    this.sessions.set(id, sessionData);
    logger.info('TERMINAL', `Started interactive TTY session ${id} for command: "${command}" (PID: ${child.pid})`);
    return id;
  }

  public async sendAndWaitForPrompt(
    sessionId: string,
    input: string,
    promptRegexStr = '(>>>|\\$|>|\\?|Selection:)',
    timeoutMs = 15000
  ): Promise<{ response: string; matchedPrompt: boolean; timedOut: boolean }> {
    const session = this.sessions.get(sessionId);
    if (!session || session.status !== 'ACTIVE' || !session.child.stdin) {
      throw new Error(`Session ${sessionId} is not active or stdin is unavailable`);
    }

    const regex = new RegExp(promptRegexStr, 'm');
    const startOffset = session.buffer.length;

    // Send input with newline if not ending with \n
    const payload = input.endsWith('\n') ? input : input + '\n';
    session.child.stdin.write(payload);

    return new Promise((resolve) => {
      const startTime = Date.now();
      const checkInterval = setInterval(() => {
        const currentSlice = session.buffer.slice(startOffset);
        if (regex.test(currentSlice)) {
          clearInterval(checkInterval);
          resolve({
            response: currentSlice.trim(),
            matchedPrompt: true,
            timedOut: false,
          });
          return;
        }

        if (Date.now() - startTime >= timeoutMs) {
          clearInterval(checkInterval);
          resolve({
            response: session.buffer.slice(startOffset).trim(),
            matchedPrompt: false,
            timedOut: true,
          });
        }
      }, 100);
    });
  }

  public sendSignal(sessionId: string, signal: 'CTRL_C' | 'EOF' | 'ESCAPE' | 'ENTER'): boolean {
    const session = this.sessions.get(sessionId);
    if (!session || session.status !== 'ACTIVE' || !session.child.stdin) {
      return false;
    }

    switch (signal) {
      case 'CTRL_C':
        session.child.stdin.write('\x03');
        break;
      case 'EOF':
        session.child.stdin.write('\x04');
        break;
      case 'ESCAPE':
        session.child.stdin.write('\x1B');
        break;
      case 'ENTER':
        session.child.stdin.write('\r\n');
        break;
    }
    return true;
  }

  public getScreenOutput(sessionId: string, linesCount = 50): string {
    const session = this.sessions.get(sessionId);
    if (!session) return '';
    const lines = session.buffer.split(/\r?\n/);
    return lines.slice(-linesCount).join('\n');
  }

  public closeSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    try {
      this.sendSignal(sessionId, 'CTRL_C');
      session.child.kill('SIGTERM');
      session.status = 'CLOSED';
    } catch {}
    this.sessions.delete(sessionId);
    return true;
  }

  public listSessions(): InteractiveSessionInfo[] {
    return Array.from(this.sessions.entries()).map(([id, s]) => ({
      id,
      command: s.command,
      pid: s.child.pid,
      status: s.status,
      createdAt: s.createdAt,
    }));
  }

  public onOutput(sessionId: string, callback: (output: string) => void): void {
    if (!this.outputListeners.has(sessionId)) {
      this.outputListeners.set(sessionId, []);
    }
    this.outputListeners.get(sessionId)!.push(callback);
  }

  public write(sessionId: string, data: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session || session.status !== 'ACTIVE' || !session.child.stdin) return false;
    return session.child.stdin.write(data);
  }

  public close(sessionId: string): boolean {
    return this.closeSession(sessionId);
  }
}

export const interactiveTerminalSession = InteractiveTerminalSession.getInstance();
