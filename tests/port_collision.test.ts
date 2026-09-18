import { describe, it, expect } from 'vitest';
import net from 'node:net';
import { dynamicPortManager } from '../src/core/DynamicPortManager.js';

describe('DynamicPortManager', () => {
  it('should detect when a port is available', async () => {
    // 29999 is likely free
    const isFree = await dynamicPortManager.isPortAvailable(29999);
    expect(isFree).toBe(true);
  });

  it('should detect when a port is occupied', async () => {
    const testPort = 29998;
    const dummyServer = net.createServer();

    await new Promise<void>((resolve) => {
      dummyServer.listen(testPort, '127.0.0.1', () => resolve());
    });

    try {
      const isFree = await dynamicPortManager.isPortAvailable(testPort);
      expect(isFree).toBe(false);
    } finally {
      await new Promise<void>((resolve) => dummyServer.close(() => resolve()));
    }
  });

  it('should find next available port in range when preferred is occupied', async () => {
    const occupiedPort = 29990;
    const freePort = 29991;
    const dummyServer = net.createServer();

    await new Promise<void>((resolve) => {
      dummyServer.listen(occupiedPort, '127.0.0.1', () => resolve());
    });

    try {
      const chosen = await dynamicPortManager.findAvailablePort(occupiedPort, [29990, 29995]);
      expect(chosen).toBe(freePort);
    } finally {
      await new Promise<void>((resolve) => dummyServer.close(() => resolve()));
    }
  });

  it('should allow user custom port override and remember allocation', async () => {
    await dynamicPortManager.setCustomPort('desktop_bridge', 9002);
    expect(dynamicPortManager.getAllocatedPort('desktop_bridge')).toBe(9002);

    // Reset to 9000
    await dynamicPortManager.setCustomPort('desktop_bridge', 9000);
    expect(dynamicPortManager.getAllocatedPort('desktop_bridge')).toBe(9000);
  });
});
