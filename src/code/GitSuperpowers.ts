import { terminalEngine } from '../terminal/TerminalEngine.js';
import { logger } from '../core/Logger.js';

export interface GitStatusResult {
  branch: string;
  clean: boolean;
  modified: string[];
  untracked: string[];
  staged: string[];
}

export class GitSuperpowers {
  private static instance: GitSuperpowers;

  public static getInstance(): GitSuperpowers {
    if (!GitSuperpowers.instance) {
      GitSuperpowers.instance = new GitSuperpowers();
    }
    return GitSuperpowers.instance;
  }

  public async getStatus(cwd?: string): Promise<GitStatusResult> {
    const res = await terminalEngine.execCommand('git status --porcelain -b', { cwd });
    if (res.exitCode !== 0) {
      throw new Error(`Git status failed: ${res.stderr || res.stdout}`);
    }

    const lines = res.stdout.split('\n').filter((l) => l.trim().length > 0);
    let branch = 'unknown';
    const modified: string[] = [];
    const untracked: string[] = [];
    const staged: string[] = [];

    for (const line of lines) {
      if (line.startsWith('## ')) {
        branch = line.replace('## ', '').split('...')[0].trim();
      } else if (line.startsWith('?? ')) {
        untracked.push(line.slice(3).trim());
      } else {
        const x = line[0];
        const y = line[1];
        const file = line.slice(3).trim();
        if (x !== ' ' && x !== '?') staged.push(file);
        if (y !== ' ') modified.push(file);
      }
    }

    return {
      branch,
      clean: modified.length === 0 && untracked.length === 0 && staged.length === 0,
      modified,
      untracked,
      staged,
    };
  }

  public async getDiff(cwd?: string, staged = false, filePath?: string): Promise<string> {
    const cmd = `git diff ${staged ? '--staged' : ''} ${filePath ? `"${filePath}"` : ''}`.trim();
    const res = await terminalEngine.execCommand(cmd, { cwd });
    return res.stdout;
  }

  public async getLog(count = 5, cwd?: string): Promise<string> {
    const res = await terminalEngine.execCommand(`git log -n ${count} --oneline`, { cwd });
    return res.stdout;
  }

  public async commit(message: string, all = false, cwd?: string): Promise<string> {
    const addCmd = all ? 'git add -A && ' : '';
    const res = await terminalEngine.execCommand(`${addCmd}git commit -m "${message.replace(/"/g, '\\"')}"`, { cwd });
    if (res.exitCode !== 0) {
      throw new Error(`Git commit failed: ${res.stderr || res.stdout}`);
    }
    logger.info('GIT', `Committed: "${message}"`);
    return res.stdout;
  }
}

export const gitSuperpowers = GitSuperpowers.getInstance();
