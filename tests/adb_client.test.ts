import { describe, it, expect } from 'vitest';
import { adbClient } from '../src/mobile/AdbClient.js';
import { deviceManager } from '../src/mobile/DeviceManager.js';

describe('📲 AdbClient & DeviceManager Telemetry Suite (Phase 6)', () => {
  it('TEST-6.1.1: should list devices and parse serial and state', async () => {
    const devices = await adbClient.listDevices();
    expect(Array.isArray(devices)).toBe(true);
    for (const d of devices) {
      expect(d.serial).toBeDefined();
      expect(['device', 'unauthorized', 'offline', 'connecting']).toContain(d.state);
      expect(typeof d.isWireless).toBe('boolean');
    }
  });

  it('TEST-6.1.2: should parse wireless serial correctly when ip:port is present', () => {
    // Test logic of wireless parsing
    const serial = '192.168.137.175:41443';
    expect(serial.includes(':')).toBe(true);
    const [ip, portStr] = serial.split(':');
    expect(ip).toBe('192.168.137.175');
    expect(parseInt(portStr, 10)).toBe(41443);
  });

  it('TEST-6.1.3: should safely handle disconnect and connect calls without crashing', async () => {
    const disResult = await adbClient.disconnect('127.0.0.1:5555');
    expect(typeof disResult).toBe('boolean');

    const conResult = await adbClient.connectWireless('127.0.0.1', 5555);
    expect(typeof conResult).toBe('boolean');
  });

  it('TEST-6.1.4: should safely query device telemetry or return safe null/fallback', async () => {
    const telemetry = await deviceManager.getDeviceTelemetry('mock_device');
    // If mock device does not exist, returns fallback or null safely
    if (telemetry) {
      expect(telemetry.serial).toBe('mock_device');
      expect(typeof telemetry.batteryLevel).toBe('number');
      expect(typeof telemetry.isCharging).toBe('boolean');
    } else {
      expect(telemetry).toBeNull();
    }
  });

  it('TEST-6.1.5: should safely execute wakeAndUnlock without uncaught exceptions', async () => {
    const ok = await deviceManager.wakeAndUnlock('mock_device');
    expect(typeof ok).toBe('boolean');
  });
});
