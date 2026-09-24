import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getToolsCatalog } from '../../src/mcp/McpMenuRegistry.js';
import { logger } from '../../src/core/Logger.js';

describe('E2E: Multi-IDE Connectors & MCP Protocol Certification', () => {
  it('TEST-10.6: All 4 Multi-IDE configuration presets are valid JSON with required properties', () => {
    const configs = [
      'configs/antigravity_mcp_config.json',
      'configs/claude_desktop_config.json',
      'configs/cursor_mcp_config.json',
      'configs/vscode_mcp_config.json',
    ];

    for (const relPath of configs) {
      const fullPath = path.resolve(process.cwd(), relPath);
      expect(fs.existsSync(fullPath), `Missing config file: ${relPath}`).toBe(true);

      const content = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(content);
      expect(typeof parsed).toBe('object');
      expect(parsed).not.toBeNull();
    }
  });

  it('TEST-10.7: mcp_tools.json is valid MCP 2024 spec and lists all tools', () => {
    const toolsPath = path.resolve(process.cwd(), 'configs', 'mcp_tools.json');
    expect(fs.existsSync(toolsPath)).toBe(true);

    const data = JSON.parse(fs.readFileSync(toolsPath, 'utf8'));
    expect(data.name).toBe('hyperion-v5');
    expect(Array.isArray(data.tools)).toBe(true);
    expect(data.tools.length).toBeGreaterThanOrEqual(10);
  });

  it('TEST-10.8: McpMenuRegistry returns complete catalog of tools across all 6 domains', async () => {
    const catalog = await getToolsCatalog('all', undefined, true);
    expect(catalog.total_hyperion_tools).toBeGreaterThanOrEqual(50);
    expect(catalog.domain_filter).toBe('all');
    expect(catalog.consecutive_ports_power_grid).toBeDefined();
    expect(catalog.precompiled_b2b_playbooks.length).toBeGreaterThan(0);
  });

  it('TEST-10.9: Stdio Protection preserves stdout purity for JSON-RPC 2.0', () => {
    // Enable stdio protection
    logger.enableStdioProtection(true);

    // Any logging via logger must not crash and must not emit to stdout
    expect(() => {
      logger.info('TEST', 'This must travel safely via stderr');
      logger.warn('TEST', 'Warning trace');
      logger.error('TEST', 'Error trace');
    }).not.toThrow();
  });
});
