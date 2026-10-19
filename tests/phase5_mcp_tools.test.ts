import { pythonDesktopReady } from './_helpers/environment.js';
import { describe, it, expect } from 'vitest';
import { handlePhase4ToolCall, PHASE4_TOOLS } from '../src/mcp/McpToolRegistry.js';

describe('⚡ Phase 5 Suprema MCP Tools Suite (8 Desktop Native Tools)', () => {
  it('should have all 8 Phase 5 tools defined in the tool registry schema', () => {
    const toolNames = PHASE4_TOOLS.map((t: any) => t.name);
    expect(toolNames).toContain('desktop_switch_virtual_desktop');
    expect(toolNames).toContain('desktop_list_windows_by_desktop');
    expect(toolNames).toContain('desktop_focus_uncloak');
    expect(toolNames).toContain('desktop_send_scancode');
    expect(toolNames).toContain('desktop_inspect_uia_tree');
    expect(toolNames).toContain('desktop_clipboard_atomic');
    expect(toolNames).toContain('desktop_admin_terminal_exec');
    expect(toolNames).toContain('desktop_bridge_status');
  });

  it('TEST-MCP-5.1: desktop_bridge_status should return bridge heartbeat', async () => {
    const res = await handlePhase4ToolCall('desktop_bridge_status', {});
    expect(res).toBeDefined();
    expect(typeof res.online).toBe('boolean');
    expect(res.mode).toBeDefined();
  });

  it('TEST-MCP-5.2: desktop_switch_virtual_desktop should switch desktop safely', async () => {
    const res = await handlePhase4ToolCall('desktop_switch_virtual_desktop', { desktop_id: 1 });
    expect(res).toBeDefined();
    expect(res.desktop_id).toBe(1);
    expect(res.success).toBe(true);
  });

  it('TEST-MCP-5.3: desktop_list_windows_by_desktop should return window partition', async () => {
    const res = await handlePhase4ToolCall('desktop_list_windows_by_desktop', {});
    expect(res).toBeDefined();
    expect(res.success).toBe(true);
    expect(res.desktops).toBeDefined();
  });

  it.skipIf(!pythonDesktopReady)('TEST-MCP-5.4: desktop_send_scancode should dispatch hardware scancode', async () => {
    const res = await handlePhase4ToolCall('desktop_send_scancode', {
      key_or_chord: 'space',
      action: 'press',
      duration_ms: 30,
    });
    expect(res).toBeDefined();
    expect(res.success).toBe(true);
    expect(res.key).toBe('space');
  });

  // The Windows CI runner has no interactive clipboard session, so it reads back empty there.
  it.skipIf(!!process.env.CI)('TEST-MCP-5.5: desktop_clipboard_atomic should get and set clipboard text', async () => {
    const setRes = await handlePhase4ToolCall('desktop_clipboard_atomic', {
      action: 'set',
      text: 'Phase5-MCP-Clipboard-Test',
    });
    expect(setRes.success).toBe(true);

    const getRes = await handlePhase4ToolCall('desktop_clipboard_atomic', { action: 'get' });
    expect(getRes.success).toBe(true);
    expect(getRes.text).toBe('Phase5-MCP-Clipboard-Test');
  });

  it('TEST-MCP-5.6: desktop_admin_terminal_exec should execute command', async () => {
    const res = await handlePhase4ToolCall('desktop_admin_terminal_exec', {
      command: 'echo "MCP Admin Execution Test"',
    });
    expect(res).toBeDefined();
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('MCP Admin Execution Test');
  });
});
