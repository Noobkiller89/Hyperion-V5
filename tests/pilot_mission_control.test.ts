import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import axios, { AxiosInstance } from 'axios';
import { missionControlServer } from '../src/ui/MissionControlServer.js';

describe('Trinity Mission Control Pilot UI Tests', () => {
  let baseUrl: string;
  let activePort: number;
  let api: AxiosInstance;

  beforeAll(async () => {
    activePort = await missionControlServer.start();
    baseUrl = `http://127.0.0.1:${activePort}`;
    api = axios.create({ headers: { 'X-Hyperion-Token': missionControlServer.getAccessToken() } });
  });

  afterAll(async () => {
    await missionControlServer.stop();
  });

  it('starts the server and reports isServerRunning = true', () => {
    expect(missionControlServer.isServerRunning()).toBe(true);
    expect(activePort).toBeGreaterThanOrEqual(9000);
  });

  it('GET /api/health returns 200 OK and valid health payload', async () => {
    const res = await api.get(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.data.status).toBe('ok');
    expect(res.data.name).toContain('Mission Control');
  });

  it('GET /api/telemetry returns telemetry data with memory, ports, and surfaces', async () => {
    const res = await api.get(`${baseUrl}/api/telemetry`);
    expect(res.status).toBe(200);
    expect(res.data.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(res.data.memory).toBeDefined();
    expect(res.data.memory.heapUsedMb).toBeGreaterThan(0);
    expect(res.data.ports).toBeDefined();
    expect(res.data.surfaces).toBeDefined();
  });

  it('GET /api/ports returns dynamic port allocations', async () => {
    const res = await api.get(`${baseUrl}/api/ports`);
    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    expect(res.data.allocations.mission_control.port).toBe(activePort);
    expect(res.data.allocations.chrome_cdp).toBeDefined();
    expect(res.data.allocations.desktop_bridge).toBeDefined();
  });

  it('GET /api/macros returns tactical button palette catalog', async () => {
    const res = await api.get(`${baseUrl}/api/macros`);
    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    expect(Array.isArray(res.data.macros)).toBe(true);
    expect(res.data.macros.length).toBeGreaterThan(3);

    const macroIds = res.data.macros.map((m: any) => m.id);
    expect(macroIds).toContain('web_manus_inject');
    expect(macroIds).toContain('desktop_switch_pos');
    expect(macroIds).toContain('enterprise_odoo_sync');
  });

  it('POST /api/macros/execute dispatches a macro and updates telemetry', async () => {
    const res = await api.post(`${baseUrl}/api/macros/execute`, {
      id: 'web_manus_kill',
      params: {},
    });
    expect(res.status).toBe(200);
    expect(res.data.success).toBe(true);
    // No Chrome is attached in the test run: the macro must say so honestly instead of pretending.
    expect(res.data.result.success).toBe(false);
  });

  it('GET /api/stream/frame/:surface returns valid surface frames for all 3 surfaces', async () => {
    for (const surface of ['chrome', 'desktop', 'mobile']) {
      const res = await api.get(`${baseUrl}/api/stream/frame/${surface}`);
      expect(res.status).toBe(200);
      expect(res.data.surface).toBe(surface);
      expect(res.data.dataUrl).toBeDefined();
      expect(res.data.dataUrl.length).toBeGreaterThan(20);
      expect(res.data.width).toBeGreaterThan(0);
      expect(res.data.height).toBeGreaterThan(0);
    }
  });

  it('serves static assets (index.html, css, js) from public directory', async () => {
    const resHtml = await api.get(`${baseUrl}/index.html`);
    expect(resHtml.status).toBe(200);
    expect(resHtml.data).toContain('HYPERION V5 MISSION CONTROL');

    const resCss = await api.get(`${baseUrl}/css/tokens.css`);
    expect(resCss.status).toBe(200);
    expect(resCss.data).toContain('--accent-cyan');
  });
});
