import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminTerminalWorker } from '../src/terminal/AdminTerminalWorker.js';
import axios from 'axios';

describe('🛡️ AdminTerminalWorker — Elevated UAC & UIPI Bypass Service (Port 9004)', () => {
  const testPort = 9004;

  beforeAll(async () => {
    await adminTerminalWorker.start(testPort);
  });

  afterAll(async () => {
    await adminTerminalWorker.stop();
  });

  it('TEST-5.8.1: should report active status and health check', async () => {
    expect(adminTerminalWorker.isActive()).toBe(true);

    const res = await axios.get(`http://127.0.0.1:${testPort}/health`);
    expect(res.status).toBe(200);
    expect(res.data.status).toBe('ok');
    expect(res.data.port).toBe(testPort);
    expect(typeof res.data.elevated).toBe('boolean');
  });

  it('TEST-5.8.2: should reject unauthorized requests without valid security token', async () => {
    try {
      await axios.get(`http://127.0.0.1:${testPort}/elevation`);
      expect.fail('Should have rejected request with 401');
    } catch (err: any) {
      expect(err.response?.status).toBe(401);
    }
  });

  it('TEST-5.8.3: should return elevation details when authorized', async () => {
    const token = adminTerminalWorker.getAuthToken();
    const res = await axios.get(`http://127.0.0.1:${testPort}/elevation`, {
      headers: {
        'X-Hyperion-Admin-Token': token,
      },
    });

    expect(res.status).toBe(200);
    expect(typeof res.data.elevated).toBe('boolean');
    expect(res.data.integrityLevel).toBeDefined();
  });

  it('TEST-5.8.4: should execute shell command via authenticated endpoint', async () => {
    const token = adminTerminalWorker.getAuthToken();
    const res = await axios.post(
      `http://127.0.0.1:${testPort}/exec`,
      {
        command: 'echo "Hyperion Phase 5 UAC Test"',
      },
      {
        headers: {
          'X-Hyperion-Admin-Token': token,
        },
      }
    );

    expect(res.status).toBe(200);
    expect(res.data.exitCode).toBe(0);
    expect(res.data.stdout).toContain('Hyperion Phase 5 UAC Test');
    expect(res.data.durationMs).toBeGreaterThan(0);
  });
});
