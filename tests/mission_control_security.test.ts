import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { io as ioClient } from 'socket.io-client';
import { missionControlServer } from '../src/ui/MissionControlServer.js';

/**
 * Reproduces the attacks found in the security review: before the fix, any website (or any device
 * on the LAN) could POST /api/desktop/admin-exec and run a shell command as the user.
 */
interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

let port: number;

function send(method: string, urlPath: string, headers: Record<string, string> = {}, body?: unknown, host = '127.0.0.1'): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        host,
        port,
        method,
        path: urlPath,
        headers: { Host: `127.0.0.1:${port}`, ...(payload ? { 'Content-Type': 'application/json' } : {}), ...headers },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data }));
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function connectSocket(extraHeaders: Record<string, string>): Promise<'connected' | 'rejected'> {
  return new Promise((resolve) => {
    const socket = ioClient(`http://127.0.0.1:${port}`, { transports: ['polling'], reconnection: false, extraHeaders, timeout: 4000 });
    socket.on('connect', () => {
      socket.close();
      resolve('connected');
    });
    socket.on('connect_error', () => {
      socket.close();
      resolve('rejected');
    });
  });
}

describe('Mission Control access control', () => {
  const marker = path.join(os.tmpdir(), `hyperion-pwned-${process.pid}.txt`);

  beforeAll(async () => {
    // An OS-assigned free port, so this file never races the other Mission Control test for 9900.
    const free = await new Promise<number>((resolve) => {
      const probe = net.createServer().listen(0, '127.0.0.1', () => {
        const p = (probe.address() as net.AddressInfo).port;
        probe.close(() => resolve(p));
      });
    });
    port = await missionControlServer.start(free);
  });

  afterAll(async () => {
    await missionControlServer.stop();
    fs.rmSync(marker, { force: true });
  });

  it('refuses admin-exec without a session token and never runs the command', async () => {
    const res = await send('POST', '/api/desktop/admin-exec', {}, { command: `echo PWNED > "${marker}"` });
    expect(res.status).toBe(401);
    expect(fs.existsSync(marker)).toBe(false);
  });

  it('refuses a foreign website even when the request carries a valid token', async () => {
    const token = missionControlServer.getAccessToken();
    const res = await send('POST', '/api/desktop/admin-exec', { Origin: 'https://evil.example', 'X-Hyperion-Token': token }, { command: `echo PWNED > "${marker}"` });
    expect(res.status).toBe(403);
    expect(fs.existsSync(marker)).toBe(false);
  });

  it('does not grant CORS to a foreign website on preflight', async () => {
    const res = await send('OPTIONS', '/api/desktop/admin-exec', {
      Origin: 'https://evil.example',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    });
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects a DNS-rebinding Host header', async () => {
    const res = await send('GET', '/api/credentials', { Host: `evil.example:${port}`, 'X-Hyperion-Token': missionControlServer.getAccessToken() });
    expect(res.status).toBe(403);
  });

  it('keeps the credential list private', async () => {
    expect((await send('GET', '/api/credentials')).status).toBe(401);
    expect((await send('GET', '/api/credentials', { 'X-Hyperion-Token': 'nope' })).status).toBe(401);
  });

  it('leaves the health probe public', async () => {
    expect((await send('GET', '/api/health')).status).toBe(200);
  });

  it('gives the dashboard page its session cookie, and the cookie opens the API', async () => {
    const page = await send('GET', '/');
    const setCookie = page.headers['set-cookie']?.[0] ?? '';
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Strict/);
    const cookie = setCookie.split(';')[0];
    expect((await send('GET', '/api/credentials', { Cookie: cookie })).status).toBe(200);
    // Same-origin browser calls carry the page's own Origin.
    expect((await send('GET', '/api/credentials', { Cookie: cookie, Origin: `http://127.0.0.1:${port}` })).status).toBe(200);
    expect((await send('GET', '/api/credentials', { Cookie: cookie, Origin: `http://localhost:${port}` })).status).toBe(200);
  });

  it('rejects Socket.IO without a token and accepts it with the cookie', async () => {
    expect(await connectSocket({})).toBe('rejected');
    expect(await connectSocket({ Origin: 'https://evil.example', 'X-Hyperion-Token': missionControlServer.getAccessToken() })).toBe('rejected');
    const cookie = `hyperion_mc_${port}=${missionControlServer.getAccessToken()}`;
    expect(await connectSocket({ Cookie: cookie })).toBe('connected');
  });

  it('listens on loopback only by default', async () => {
    const lanIp = Object.values(os.networkInterfaces())
      .flat()
      .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
    if (!lanIp) return; // no external interface on this runner
    await expect(send('GET', '/api/health', { Host: `${lanIp}:${port}` }, undefined, lanIp)).rejects.toThrow(/ECONNREFUSED/);
  });
});
