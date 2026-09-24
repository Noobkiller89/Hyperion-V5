import { describe, it, expect, beforeEach, vi } from 'vitest';
import { agentBlackboard } from '../src/agents/core/AgentBlackboard.js';
import { masterOrchestrator } from '../src/agents/chief/MasterOrchestrator.js';
import { chiefWebOfficer } from '../src/agents/subchiefs/ChiefWebOfficer.js';
import { chiefDesktopOfficer } from '../src/agents/subchiefs/ChiefDesktopOfficer.js';

import { odooAccountingExecutor } from '../src/agents/executors/enterprise/OdooAccountingExecutor.js';

import { playbookRuntime } from '../src/engines/PlaybookRuntime.js';
import { dynamicPortManager } from '../src/core/DynamicPortManager.js';

describe('Multi-Agent Swarm Foundational Evolution (Phase 1 to Phase 8)', () => {
  beforeEach(() => {
    agentBlackboard.clear();
  });

  describe('2. Subchiefs and Standardized 16 Tactical Executors (4x4 Symmetry)', () => {

    it('ChiefDesktopOfficer commands exactly 4 tactical executors', () => {
      const executors = chiefDesktopOfficer.getExecutors();
      expect(executors).toHaveLength(4);
      expect(chiefDesktopOfficer.getExecutor('VirtualDesktopExecutor')).toBeDefined();
      expect(chiefDesktopOfficer.getExecutor('DirectInputExecutor')).toBeDefined();
      expect(chiefDesktopOfficer.getExecutor('MultiScaleVisionExecutor')).toBeDefined();
      expect(chiefDesktopOfficer.getExecutor('ProcessJanitorExecutor')).toBeDefined();
    });
  });

  describe('3. Dogmatic Rules Verification in Executors', () => {

    it('OdooAccountingExecutor enforces Rule 14 (Excludes departed members)', async () => {
      const martiniCheck = await odooAccountingExecutor.execute({
        domain: 'enterprise',
        action: 'validate_not_departed',
        params: { partnerName: 'John Martini' },
        traceId: 'test_martini_trace',
      });
      expect(martiniCheck.success).toBe(false);
      expect(martiniCheck.error).toContain('Rule 14 Violation');

      const slepskiCheck = await odooAccountingExecutor.execute({
        domain: 'enterprise',
        action: 'validate_not_departed',
        params: { partnerName: 'Mark Slepski' },
        traceId: 'test_slepski_trace',
      });
      expect(slepskiCheck.success).toBe(false);

      const petroniCheck = await odooAccountingExecutor.execute({
        domain: 'enterprise',
        action: 'validate_not_departed',
        params: { partnerName: 'Marco Petroni' },
        traceId: 'test_petroni_trace',
      });
      expect(petroniCheck.success).toBe(true);
    });
  });

  describe('4. MasterOrchestrator 4-Tier Cognitive Cascade & Saga Compensation', () => {
    it('Tier 0: matches registered playbook for 0-token instant execution', async () => {
      const pbSpy = vi.spyOn(playbookRuntime, 'executePlaybook').mockResolvedValue({
        success: true,
        playbookName: 'whatsapp_dispatch_receipt',
        elapsedMs: 120,
        tokensSaved: 950,
        repaired: false,
      });

      const result = await masterOrchestrator.orchestrateGoal({
        goal: 'Generate and send star receipt for order',
        context: { orderId: 'ORD-99' },
      });

      expect(result.success).toBe(true);
      expect(result.tierUsed).toBe('TIER_0_PLAYBOOK');
      expect(result.tokensSaved).toBe(950);

      pbSpy.mockRestore();
    });

    it('Tier 2: executes cross-surface DAG and executes Saga compensation on failure', async () => {
      const compensateSpy = vi.spyOn(chiefWebOfficer, 'compensateDirective').mockResolvedValue(true);

      const result = await masterOrchestrator.orchestrateGoal({
        goal: 'Custom complex flow with intentional failure',
        forceTier: 'TIER_2_SWARM_DAG',
        plan: {
          traceId: 'trace_saga_test_01',
          goal: 'Custom complex flow with intentional failure',
          tier: 'TIER_2_SWARM_DAG',
          plannedAt: Date.now(),
          steps: [
            {
              id: 'step_1_web',
              domain: 'web',
              action: 'purge_layers',
              params: {},
            },
            {
              id: 'step_2_failing',
              domain: 'desktop',
              action: 'unknown_failing_action',
              params: {},
              critical: true,
            },
          ],
        },
      });

      expect(result.success).toBe(false);
      expect(result.tierUsed).toBe('TIER_2_SWARM_DAG');
      expect(result.compensatedSteps).toBeDefined();
      expect(result.compensatedSteps?.length).toBeGreaterThan(0);
      expect(result.compensatedSteps).toContain('step_1_web');

      compensateSpy.mockRestore();
    });
  });

  describe('5. Consecutive Ports Power-Grid (9000..9011)', () => {
    it('verifies dynamicPortManager defines strictly consecutive ports 9000 to 9011', async () => {
      await dynamicPortManager.setCascadeMode(9000);
      const grid = dynamicPortManager.getPowerGridOverview();
      const ports = Object.values(grid).map((g) => g.port);

      // Verify range 9000..9010
      expect(Math.min(...ports)).toBe(9000);
      expect(Math.max(...ports)).toBe(9011);

      // Verify consecutive (no gaps)
      const sorted = [...new Set(ports)].sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) {
        expect(sorted[i + 1] - sorted[i]).toBe(1);
      }
    });
  });
});
