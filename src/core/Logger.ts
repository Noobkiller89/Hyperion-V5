import pino from 'pino';
import chalk from 'chalk';

export type LogModule =
  | 'WEB'
  | 'DESKTOP'
  | 'MOBILE'
  | 'TRINITY'
  | 'CORE'
  | 'TOKEN'
  | 'PROFILER'
  | 'PRESETS'
  | 'PORT_MANAGER'
  | 'CHROME_LAUNCHER'
  | 'CLONER'
  | string;

/**
 * SafeLogger: Absolute Stdio Purity Engine
 * Ensures that process.stdout is 100% reserved for JSON-RPC MCP messages.
 * All logs, traces, warnings and debug info are redirected exclusively to process.stderr.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  id: number;
  ts: number;
  level: LogLevel;
  module: string;
  message: string;
}

class SafeLogger {
  private pinoLogger: pino.Logger;
  private isMcpMode: boolean = false;
  private buffer: LogEntry[] = [];
  private nextId = 1;
  private listeners: Array<(e: LogEntry) => void> = [];
  private static readonly BUFFER_MAX = 2000;

  /** Live tap on every log line (used by Mission Control's per-agent consoles). Returns unsubscribe. */
  public subscribe(fn: (e: LogEntry) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  public getRecent(limit = 300): LogEntry[] {
    return this.buffer.slice(-limit);
  }

  private tap(level: LogLevel, module: string, message: string): void {
    const entry: LogEntry = { id: this.nextId++, ts: Date.now(), level, module, message: String(message).slice(0, 2000) };
    this.buffer.push(entry);
    if (this.buffer.length > SafeLogger.BUFFER_MAX) this.buffer.shift();
    for (const l of this.listeners) {
      try {
        l(entry);
      } catch {}
    }
  }

  constructor() {
    this.pinoLogger = pino(
      {
        level: process.env.LOG_LEVEL || 'info',
        base: { pid: process.pid, engine: 'HYPERION-V5' },
        timestamp: pino.stdTimeFunctions.isoTime,
      },
      process.stderr
    );
  }

  public enableStdioProtection(isMcp: boolean = true) {
    this.isMcpMode = isMcp;
    if (this.isMcpMode) {
      // Hijack global console methods to prevent accidental stdout writes
      const writeStderr = (prefix: string, ...args: any[]) => {
        const msg = args
          .map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a)))
          .join(' ');
        process.stderr.write(`${chalk.gray(new Date().toISOString())} ${prefix} ${msg}\n`);
      };

      console.log = (...args: any[]) => writeStderr(chalk.cyan('[HYPERION:LOG]'), ...args);
      console.info = (...args: any[]) => writeStderr(chalk.blue('[HYPERION:INFO]'), ...args);
      console.warn = (...args: any[]) => writeStderr(chalk.yellow('[HYPERION:WARN]'), ...args);
      console.error = (...args: any[]) => writeStderr(chalk.red('[HYPERION:ERROR]'), ...args);
      console.debug = (...args: any[]) => writeStderr(chalk.magenta('[HYPERION:DEBUG]'), ...args);
    }
  }

  public info(surface: LogModule, message: string, meta?: any) {
    this.tap('info', surface, message);
    const colorMap: Record<string, (str: string) => string> = {
      WEB: chalk.blue,
      DESKTOP: chalk.green,
      MOBILE: chalk.magenta,
      TRINITY: chalk.yellow.bold,
      CORE: chalk.cyan,
      TOKEN: chalk.greenBright.bold,
      PROFILER: chalk.cyanBright,
      PRESETS: chalk.magentaBright,
      PORT_MANAGER: chalk.yellowBright,
      CHROME_LAUNCHER: chalk.blueBright,
      CLONER: chalk.whiteBright,
    };
    const colorFn = colorMap[surface] || chalk.cyan;
    const tag = colorFn(`[${surface}]`);
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${tag} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}\n`);
  }

  public debug(surface: LogModule, message: string, meta?: any) {
    this.tap('debug', surface, message);
    const tag = chalk.gray(`[${surface}:DEBUG]`);
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${tag} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}\n`);
  }

  public warn(surface: string, message: string, meta?: any) {
    this.tap('warn', surface, message);
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${chalk.yellow(`[${surface}:WARN]`)} ${message}\n`);
  }

  public error(surface: string, message: string, error?: any) {
    this.tap('error', surface, message);
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${chalk.red.bold(`[${surface}:ERROR]`)} ${message} ${error?.stack || error || ''}\n`);
  }
}

export const logger = new SafeLogger();
