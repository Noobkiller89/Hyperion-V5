import { describe, it, expect, beforeEach } from 'vitest';
import { dynamicPortManager, DynamicPortManager } from '../../src/core/DynamicPortManager.js';

describe('E2E: Dynamic Port Engine (Cascade vs Manual Mode)', () => {
  beforeEach(async () => {
    // Reset to cascade mode with 9000
    await dynamicPortManager.setCascadeMode(9000, false);
  });

  it('TEST-10.1: Cascade mode allocates strictly 12 contiguous consecutive ports', () => {
    expect(dynamicPortManager.getMode()).toBe('cascade');
    expect(dynamicPortManager.getCascadeBasePort()).toBe(9000);

    const allocations = dynamicPortManager.getAllAllocations();
    const surfaces = DynamicPortManager.SURFACE_ORDER;

    expect(surfaces.length).toBe(12);
    for (let i = 0; i < surfaces.length; i++) {
      const surface = surfaces[i];
      const expectedPort = 9000 + i;
      expect(allocations[surface]).toBe(expectedPort);
    }
  });

  it('TEST-10.2: Cascade mode allows setting custom base port and shifts all 12 ports in lockstep', async () => {
    await dynamicPortManager.setCascadeMode(9100, false);
    expect(dynamicPortManager.getCascadeBasePort()).toBe(9100);

    const allocations = dynamicPortManager.getAllAllocations();
    expect(allocations.mission_control).toBe(9100);
    expect(allocations.backend_core).toBe(9101);
    expect(allocations.master_orchestrator).toBe(9102);
    expect(allocations.desktop_bridge).toBe(9103);
    expect(allocations.desktop_bridge_virtual).toBe(9104);
    expect(allocations.chrome_cdp).toBe(9105);
    expect(allocations.virtual_chrome).toBe(9106);
    expect(allocations.terminal_admin).toBe(9107);
    expect(allocations.cli_bridge).toBe(9108);
    expect(allocations.android_adb).toBe(9109);
    expect(allocations.android_adb_daemon).toBe(9110);
    expect(allocations.sse).toBe(9111);
  });

  it('TEST-10.3: Manual mode allows customizing individual ports freely without forcing cascade', () => {
    dynamicPortManager.setManualMode({
      chrome_cdp: 9222,
      mission_control: 9100,
      desktop_bridge: 9003,
      android_adb: 5037,
    });

    expect(dynamicPortManager.getMode()).toBe('manual');
    const allocations = dynamicPortManager.getAllAllocations();

    expect(allocations.chrome_cdp).toBe(9222);
    expect(allocations.mission_control).toBe(9100);
    expect(allocations.desktop_bridge).toBe(9003);
    expect(allocations.android_adb).toBe(5037);
  });

  it('TEST-10.4: DynamicPortManager emits ports_updated event on hot-reconnect', async () => {
    let eventReceived: any = null;
    const listener = (evt: any) => {
      eventReceived = evt;
    };

    dynamicPortManager.once('ports_updated', listener);
    await dynamicPortManager.setCascadeMode(9000, false);

    expect(eventReceived).not.toBeNull();
    expect(eventReceived.mode).toBe('cascade');
    expect(eventReceived.allocations.mission_control).toBe(9000);
  });

  it('TEST-10.5: scanAllPortsStatus returns live status for all 12 surfaces', async () => {
    const statusList = await dynamicPortManager.scanAllPortsStatus();
    expect(statusList.length).toBe(12);
    for (const item of statusList) {
      expect(typeof item.port).toBe('number');
      expect(typeof item.available).toBe('boolean');
      expect(typeof item.surface).toBe('string');
    }
  });
});
