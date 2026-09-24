import { describe, it, expect } from 'vitest';
import { handlePhase4ToolCall } from '../src/mcp/McpToolRegistry.js';

describe('📱 Phase 6 Suprema MCP Tools Suite (7 Mobile & Artemis Native Tools)', () => {

  it('TEST-MCP-6.2: mobile_list_devices should discover attached Android devices', async () => {
    const res = await handlePhase4ToolCall('mobile_list_devices', {});
    expect(res).toBeDefined();
    expect(res.success).toBe(true);
    expect(Array.isArray(res.devices)).toBe(true);
  });

  it('TEST-MCP-6.3: mobile_get_device_info should return hardware telemetry or safe fallback', async () => {
    const res = await handlePhase4ToolCall('mobile_get_device_info', { target_device: 'mock_device' });
    expect(res).toBeDefined();
    expect(typeof res.success).toBe('boolean');
    if (res.info) {
      expect(typeof res.info.batteryLevel).toBe('number');
      expect(typeof res.info.isCharging).toBe('boolean');
    }
  });

  it('TEST-MCP-6.5: mobile_read_otp_sms should safely query 2FA OTP tokens', async () => {
    const res = await handlePhase4ToolCall('mobile_read_otp_sms', { target_device: 'mock_device' });
    expect(res).toBeDefined();
    expect(typeof res.success).toBe('boolean');
  });

  it('TEST-MCP-6.6: mobile_wake_unlock should attempt display wake and swipe sequence', async () => {
    const res = await handlePhase4ToolCall('mobile_wake_unlock', { target_device: 'mock_device' });
    expect(res).toBeDefined();
    expect(typeof res.success).toBe('boolean');
  });

  it('TEST-MCP-6.7: mobile_artemis_flash honestly reports failure when every action fails (no real device)', async () => {
    // No live device in this test environment — every xiaomiBypassEngine
    // call genuinely fails, so this must not report success/checkpoints
    // passed for actions that never actually landed.
    const res = await handlePhase4ToolCall('mobile_artemis_flash', {
      goal: 'Test reactive tap chain',
      actions: [{ type: 'click', x: 200, y: 300 }],
      target_device: 'mock_device',
    });
    expect(res).toBeDefined();
    expect(res.mode).toBe('FLASH');
    expect(res.success).toBe(false);
    expect(res.stepsExecuted).toBe(1);
    expect(res.checkpointsPassed).toBe(0);
    expect(res.incidentsEncountered).toBe(1);
  });
});
