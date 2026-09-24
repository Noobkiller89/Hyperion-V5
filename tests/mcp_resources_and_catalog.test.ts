import { describe, it, expect } from 'vitest';
import { getToolsCatalog } from '../src/mcp/McpMenuRegistry.js';

describe('🔍 MCP Tools Catalog, Resources & Total Discovery Suite', () => {
  it('should list all tools and return comprehensive metadata', async () => {
    const catalog = await getToolsCatalog('all', undefined, false);
    expect(catalog.status).toBe('success');
    expect(catalog.total_hyperion_tools).toBeGreaterThan(60);
    expect(catalog.consecutive_ports_power_grid).toHaveProperty('9900');
    expect(catalog.consecutive_ports_power_grid).toHaveProperty('9905');
    expect(catalog.consecutive_ports_power_grid).toHaveProperty('9907');
    expect(catalog.subchief_directives_taxonomy).toHaveProperty('web');
    expect(catalog.subchief_directives_taxonomy).toHaveProperty('desktop');
    expect(catalog.subchief_directives_taxonomy).toHaveProperty('mobile');
    expect(catalog.subchief_directives_taxonomy).toHaveProperty('enterprise');
    expect(Array.isArray(catalog.tools)).toBe(true);
  });

  it('should filter tools by domain correctly', async () => {
    const webCatalog = await getToolsCatalog('web');
    expect(webCatalog.matched_tools_count).toBeGreaterThan(0);
    expect(webCatalog.tools.every((t) => t.domain === 'web')).toBe(true);

    const desktopCatalog = await getToolsCatalog('desktop');
    expect(desktopCatalog.matched_tools_count).toBeGreaterThan(0);
    expect(desktopCatalog.tools.every((t) => t.domain === 'desktop')).toBe(true);

    const mobileCatalog = await getToolsCatalog('mobile');
    expect(mobileCatalog.matched_tools_count).toBeGreaterThan(0);
    expect(mobileCatalog.tools.every((t) => t.domain === 'mobile')).toBe(true);

    const enterpriseCatalog = await getToolsCatalog('enterprise');
    expect(enterpriseCatalog.matched_tools_count).toBeGreaterThan(0);
    expect(enterpriseCatalog.tools.every((t) => t.domain === 'enterprise')).toBe(true);
  });

  it('should search tools by keyword across names and descriptions', async () => {
    const odooResults = await getToolsCatalog('all', 'odoo');
    expect(odooResults.matched_tools_count).toBeGreaterThan(0);
    expect(odooResults.tools.some((t) => t.name.includes('odoo'))).toBe(true);

    const starResults = await getToolsCatalog('all', 'star');
    expect(starResults.matched_tools_count).toBeGreaterThan(0);

    const overlayResults = await getToolsCatalog('all', 'overlay');
    expect(overlayResults.matched_tools_count).toBeGreaterThan(0);
  });

  it('should include inputSchemas when requested', async () => {
    const schemaCatalog = await getToolsCatalog('tier1_macro', undefined, true);
    expect(schemaCatalog.tools.length).toBeGreaterThan(0);
    for (const tool of schemaCatalog.tools) {
      expect(tool).toHaveProperty('inputSchema');
    }
  });
});
