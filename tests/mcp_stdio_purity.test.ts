import { describe, it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * Dogmatic rule 1: in MCP mode stdout carries JSON-RPC and nothing else. A single stray
 * console.log at boot corrupts the stream for every client, and until now no test booted the real
 * server to check it.
 */
describe('MCP server stdio', () => {
  it('answers initialize and tools/list with nothing but JSON-RPC on stdout', async () => {
    const child = spawn(process.execPath, [path.resolve('node_modules', 'tsx', 'dist', 'cli.mjs'), 'src/index.ts', '--mcp'], {
      cwd: process.cwd(),
      // VITEST is inherited, so the child never rewrites the port config or the master prompt.
      env: { ...process.env, HYPERION_STATE_DIR: path.join(os.tmpdir(), `hyperion-mcp-stdio-${process.pid}`) },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    child.stdout.on('data', (c) => (stdout += c));
    child.stderr.resume();

    const lines = (): string[] => stdout.split('\n').filter((l) => l.trim());
    const waitFor = (id: number) =>
      new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no reply to id ${id}; stdout so far:\n${stdout.slice(0, 500)}`)), 15000);
        const check = () => {
          if (lines().some((l) => l.includes(`"id":${id}`))) {
            clearTimeout(timer);
            resolve();
          } else setTimeout(check, 50);
        };
        check();
      });
    const send = (msg: object) => child.stdin.write(JSON.stringify(msg) + '\n');

    try {
      send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'vitest', version: '1' } } });
      await waitFor(1);
      send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
      await waitFor(2);
    } finally {
      child.kill();
    }

    const messages = lines().map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        throw new Error(`Non JSON-RPC line on stdout: ${l.slice(0, 200)}`);
      }
    });
    expect(messages.every((m) => m.jsonrpc === '2.0')).toBe(true);
    const list = messages.find((m) => m.id === 2);
    expect(list.result.tools.length).toBeGreaterThan(0);
    expect(list.result.tools.some((t: { name: string }) => t.name === 'hyperion_status')).toBe(true);
  }, 30000);
});
