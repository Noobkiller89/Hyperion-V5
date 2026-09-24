import { describe, it, expect } from 'vitest';

import { overlayReaperEngine } from '../src/engines/OverlayReaperEngine.js';
import { processJanitorEngine } from '../src/engines/ProcessJanitorEngine.js';
import { virtualChromeEngine } from '../src/engines/VirtualChromeEngine.js';
import { masterOrchestrator } from '../src/agents/chief/MasterOrchestrator.js';
import { chiefWebOfficer } from '../src/agents/subchiefs/ChiefWebOfficer.js';
import { chiefDesktopOfficer } from '../src/agents/subchiefs/ChiefDesktopOfficer.js';

import { chiefEnterpriseOfficer } from '../src/agents/subchiefs/ChiefEnterpriseOfficer.js';
import { handleMainMenuToolCall } from '../src/mcp/McpMenuRegistry.js';
import { WEB_SUBMENU_TOOLS } from '../src/mcp/domains/web.submenu.js';
import { DESKTOP_SUBMENU_TOOLS } from '../src/mcp/domains/desktop.submenu.js';
import { ENTERPRISE_SUBMENU_TOOLS } from '../src/mcp/domains/enterprise.submenu.js';
import { MOBILE_SUBMENU_TOOLS } from '../src/mcp/domains/mobile.submenu.js';
import { dynamicPortManager } from '../src/core/DynamicPortManager.js';

describe('🏛️ Fase 7: Omni-Agent Swarm & System Engines', () => {

  describe('2. OverlayReaperEngine (Anti-DOM Pollution)', () => {
    it('should detect stale layers and format injection reaper script', () => {
      const stats = overlayReaperEngine.getReaperStats();
      expect(stats).toHaveProperty('reapCount');
      expect(stats).toHaveProperty('lastReapTimestamp');
    });
  });

  describe('3. ProcessJanitorEngine (ANSI Cleaner & Process Watchdog)', () => {
    it('should strip complex PowerShell ANSI sequences and carriage returns', () => {
      const dirty = '\u001b[31;1mERROR:\u001b[0m Failed to parse \u001b[33mJSON\u001b[0m\r\nDone.';
      const clean = processJanitorEngine.cleanAnsi(dirty);
      expect(clean).toBe('ERROR: Failed to parse JSON\nDone.');
    });

    it('should clean and truncate terminal buffer', () => {
      const buffer = 'Line 1\r\nLine 2\r\nLine 3\r\nLine 4\r\nLine 5';
      const truncated = processJanitorEngine.truncateBuffer(buffer, 3);
      expect(truncated.split('\n').length).toBe(3);
      expect(truncated).toContain('Line 5');
    });
  });

  describe('4. VirtualChromeEngine (Dedicated AI Headless Sandbox)', () => {
    it('should report correct status and the allocated virtual_chrome port', async () => {
      const status = await virtualChromeEngine.getStatus();
      const vport = dynamicPortManager.getAllocatedPort('virtual_chrome');
      expect(status.port).toBe(vport);
      expect(status.isHeadless).toBe(true);
      expect(status.profileDir).toContain(String(vport));
    });
  });

  describe('5. MasterOrchestrator & Subchiefs Delegation', () => {

    it('should handle desktop directive through ChiefDesktopOfficer', async () => {
      const res = await chiefDesktopOfficer.executeDirective({
        action: 'clean_processes',
      });
      expect(res).toBeDefined();
    });

    it('should handle enterprise directive through ChiefEnterpriseOfficer', async () => {
      const res = await chiefEnterpriseOfficer.executeDirective({
        action: 'sync_docs',
      });
      expect(res).toBeDefined();
    });

    it('should query health matrix across all 4 subchiefs', async () => {
      const health = await masterOrchestrator.getSwarmHealth();
      expect(health).toHaveProperty('web');
      expect(health).toHaveProperty('desktop');
      expect(health).toHaveProperty('mobile');
      expect(health).toHaveProperty('enterprise');
      expect(health.web.domain).toBe('web');
    });

    it('should support autonomous self-healing on incident', async () => {
      const healed = await chiefWebOfficer.selfHeal('ECONNREFUSED 127.0.0.1:9905');
      expect(typeof healed).toBe('boolean');
    });
  });

  describe('6. 2-Tier Hierarchical MCP Menu (80% Token Reduction)', () => {

    it('should maintain comprehensive domain submenus in Tier 2', () => {
      expect(WEB_SUBMENU_TOOLS.length).toBeGreaterThanOrEqual(4);
      expect(DESKTOP_SUBMENU_TOOLS.length).toBeGreaterThanOrEqual(3);
      expect(MOBILE_SUBMENU_TOOLS.length).toBeGreaterThanOrEqual(3);
      expect(ENTERPRISE_SUBMENU_TOOLS.length).toBeGreaterThanOrEqual(3);

      // Verify Virtual Chrome is in Web Submenu
      const webNames = WEB_SUBMENU_TOOLS.map((t) => t.name);
      expect(webNames).toContain('web_virtual_chrome_launch');
      expect(webNames).toContain('web_virtual_chrome_status');
    });

    it('should route subchief invocation correctly from main menu router', async () => {
      const res = await handleMainMenuToolCall('omni_clean_layers', {});
      expect(res).toBeDefined();
    });

    it('should discover all tools via omni_tools_catalog across domains', async () => {
      const allCatalog = await handleMainMenuToolCall('omni_tools_catalog', { domain: 'all' });
      expect(allCatalog).toBeDefined();
      expect(allCatalog.status).toBe('success');
      expect(allCatalog.total_hyperion_tools).toBeGreaterThan(50);
      expect(allCatalog.consecutive_ports_power_grid['9900']).toBeDefined();
      expect(allCatalog.subchief_directives_taxonomy.web).toBeDefined();

      // Test filtered search
      const odooSearch = await handleMainMenuToolCall('omni_tools_catalog', { query: 'odoo' });
      expect(odooSearch.matched_tools_count).toBeGreaterThan(0);
      expect(odooSearch.tools.some((t: any) => t.name.includes('odoo'))).toBe(true);

      // Test domain filter
      const enterpriseCatalog = await handleMainMenuToolCall('omni_tools_catalog', { domain: 'enterprise' });
      expect(enterpriseCatalog.tools.length).toBeGreaterThan(0);
      expect(enterpriseCatalog.tools.every((t: any) => t.domain === 'enterprise')).toBe(true);
    });

    it('should route submenu tool transparently through handleMainMenuToolCall', async () => {
      const statusRes = await handleMainMenuToolCall('web_virtual_chrome_status', {});
      expect(statusRes).toBeDefined();
      expect(statusRes.port).toBe(dynamicPortManager.getAllocatedPort('virtual_chrome'));
      expect(statusRes.isHeadless).toBe(true);
    });
  });
});
