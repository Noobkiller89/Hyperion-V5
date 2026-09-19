import { terminalEngine, ExecResult } from './TerminalEngine.js';
import { runtimeToolchain } from '../code/RuntimeToolchain.js';
import { logger } from '../core/Logger.js';

export interface CliAgentRunOptions {
  cwd?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
}

export class CliAgentRunner {
  private static instance: CliAgentRunner;

  public static getInstance(): CliAgentRunner {
    if (!CliAgentRunner.instance) {
      CliAgentRunner.instance = new CliAgentRunner();
    }
    return CliAgentRunner.instance;
  }

  public async runOpenCode(args: string[], options?: CliAgentRunOptions): Promise<ExecResult> {
    const oc = runtimeToolchain.detectBinary('opencode');
    const cmd = oc.installed ? `opencode ${args.join(' ')}` : `npx -y @opencode/opencode ${args.join(' ')}`;
    logger.info('CLI_AGENT', `Running OpenCode: ${cmd}`);
    return terminalEngine.execCommand(cmd, {
      cwd: options?.cwd,
      timeoutMs: options?.timeoutMs || 60000,
      env: options?.env,
    });
  }

  public async runAider(args: string[], options?: CliAgentRunOptions): Promise<ExecResult> {
    const cmd = `aider ${args.join(' ')}`;
    logger.info('CLI_AGENT', `Running Aider: ${cmd}`);
    return terminalEngine.execCommand(cmd, {
      cwd: options?.cwd,
      timeoutMs: options?.timeoutMs || 60000,
      env: options?.env,
    });
  }

  public async runClaudeCode(args: string[], options?: CliAgentRunOptions): Promise<ExecResult> {
    const cmd = `claude ${args.join(' ')}`;
    logger.info('CLI_AGENT', `Running Claude Code CLI: ${cmd}`);
    return terminalEngine.execCommand(cmd, {
      cwd: options?.cwd,
      timeoutMs: options?.timeoutMs || 60000,
      env: options?.env,
    });
  }

  public async runGhCli(args: string[], options?: CliAgentRunOptions): Promise<ExecResult> {
    const cmd = `gh ${args.join(' ')}`;
    return terminalEngine.execCommand(cmd, {
      cwd: options?.cwd,
      timeoutMs: options?.timeoutMs || 30000,
      env: options?.env,
    });
  }
}

export const cliAgentRunner = CliAgentRunner.getInstance();
