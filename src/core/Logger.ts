import pino from 'pino';
import chalk from 'chalk';

/**
 * SafeLogger: Absolute Stdio Purity Engine
 * Ensures that process.stdout is 100% reserved for JSON-RPC MCP messages.
 * All logs, traces, warnings and debug info are redirected exclusively to process.stderr.
 */
class SafeLogger {
  private pinoLogger: pino.Logger;
  private isMcpMode: boolean = false;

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

  public info(surface: 'WEB' | 'DESKTOP' | 'MOBILE' | 'TRINITY' | 'CORE' | 'TOKEN', message: string, meta?: any) {
    const colorMap = {
      WEB: chalk.blue,
      DESKTOP: chalk.green,
      MOBILE: chalk.magenta,
      TRINITY: chalk.yellow.bold,
      CORE: chalk.cyan,
      TOKEN: chalk.greenBright.bold,
    };
    const tag = colorMap[surface](`[${surface}]`);
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${tag} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}\n`);
  }

  public warn(surface: string, message: string, meta?: any) {
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${chalk.yellow(`[${surface}:WARN]`)} ${message}\n`);
  }

  public error(surface: string, message: string, error?: any) {
    process.stderr.write(`${chalk.gray(new Date().toISOString())} ${chalk.red.bold(`[${surface}:ERROR]`)} ${message} ${error?.stack || error || ''}\n`);
  }
}

export const logger = new SafeLogger();
