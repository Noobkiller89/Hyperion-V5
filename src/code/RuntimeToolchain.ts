import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { terminalEngine, ExecResult } from '../terminal/TerminalEngine.js';
import { logger } from '../core/Logger.js';

export interface ToolchainBinaryInfo {
  name: string;
  command: string;
  installed: boolean;
  version?: string;
  path?: string;
}

export class RuntimeToolchain {
  private static instance: RuntimeToolchain;

  public static getInstance(): RuntimeToolchain {
    if (!RuntimeToolchain.instance) {
      RuntimeToolchain.instance = new RuntimeToolchain();
    }
    return RuntimeToolchain.instance;
  }

  public detectBinary(cmd: string): ToolchainBinaryInfo {
    try {
      const whichCmd = process.platform === 'win32' ? `where.exe ${cmd}` : `which ${cmd}`;
      const resolvedPath = execSync(whichCmd, { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .split(/\r?\n/)[0]
        .trim();

      let version = 'unknown';
      try {
        const verOut = execSync(`"${resolvedPath}" --version`, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 })
          .toString()
          .trim();
        version = verOut.split(/\r?\n/)[0];
      } catch {}

      return {
        name: cmd,
        command: cmd,
        installed: true,
        version,
        path: resolvedPath,
      };
    } catch {
      return {
        name: cmd,
        command: cmd,
        installed: false,
      };
    }
  }

  public auditAvailableToolchains(): Record<string, ToolchainBinaryInfo> {
    const list = ['python', 'node', 'npm', 'pnpm', 'uv', 'pip', 'cargo', 'docker', 'git', 'opencode'];
    const result: Record<string, ToolchainBinaryInfo> = {};
    for (const item of list) {
      result[item] = this.detectBinary(item);
    }
    return result;
  }

  public async runToolchain(
    tool: string,
    args: string[],
    cwd?: string,
    envOverrides?: Record<string, string>
  ): Promise<ExecResult> {
    const fullCmd = `${tool} ${args.join(' ')}`;
    logger.info('TOOLCHAIN', `Executing: ${fullCmd}`);
    return terminalEngine.execCommand(fullCmd, {
      cwd,
      env: envOverrides,
    });
  }
}

export const runtimeToolchain = RuntimeToolchain.getInstance();
