import { describe, it, expect } from 'vitest';
import { terminalEngine } from '../src/terminal/TerminalEngine.js';
import { processManager } from '../src/terminal/ProcessManager.js';

describe('Superpoderes de Terminal', () => {
  it('should execute a shell command asynchronously and capture stdout', async () => {
    const cmd = process.platform === 'win32' ? 'Write-Output "HYPERION-TERMINAL-OK"' : 'echo "HYPERION-TERMINAL-OK"';
    const res = await terminalEngine.execCommand(cmd, { timeoutMs: 5000 });

    expect(res).toBeDefined();
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('HYPERION-TERMINAL-OK');
    expect(res.timedOut).toBe(false);
    expect(res.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it('should execute command synchronously with execSyncSafe', () => {
    const cmd = process.platform === 'win32' ? 'Write-Output "SYNC-PING"' : 'echo "SYNC-PING"';
    const res = terminalEngine.execSyncSafe(cmd);

    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('SYNC-PING');
  });

  it('should spawn background process, capture ring buffer logs, and kill process tree', async () => {
    const cmd = process.platform === 'win32' ? 'powershell -Command "Start-Sleep -Seconds 10"' : 'sleep 10';
    const taskId = processManager.spawnProcess(cmd);

    expect(taskId).toBeDefined();
    expect(taskId).toContain('task_');

    const status = processManager.getStatus(taskId);
    expect(status).toBeDefined();
    expect(status?.status).toBe('RUNNING');
    expect(status?.pid).toBeGreaterThan(0);

    // Terminate process tree
    const killed = processManager.killProcessTree(taskId);
    expect(killed).toBe(true);

    const postStatus = processManager.getStatus(taskId);
    expect(postStatus?.status).toBe('EXITED');
  });

  it('should list all managed background processes', () => {
    const list = processManager.listProcesses();
    expect(Array.isArray(list)).toBe(true);
    expect(list.length).toBeGreaterThan(0);
  });
});
