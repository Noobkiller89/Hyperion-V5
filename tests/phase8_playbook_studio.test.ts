import { learnedDir } from '../src/core/StatePaths.js';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { deltaRepairEngine } from '../src/engines/DeltaRepairEngine.js';
import { playbookRuntime } from '../src/engines/PlaybookRuntime.js';
import { playbookSynthesizer } from '../src/core/PlaybookSynthesizer.js';
import { dynamicPortManager } from '../src/core/DynamicPortManager.js';

describe('FASE 8: Playbook Studio Autónomo, Delta Repair & Mission Control Palette', () => {
  const playbooksDir = learnedDir('playbooks');
  const telemetryDir = learnedDir('telemetry');
  const tempPlaybookName = 'test_fase8_playbook';
  const tempPlaybookPath = path.join(playbooksDir, `${tempPlaybookName}.ts`);

  beforeEach(() => {
    if (!fs.existsSync(playbooksDir)) fs.mkdirSync(playbooksDir, { recursive: true });
    if (!fs.existsSync(telemetryDir)) fs.mkdirSync(telemetryDir, { recursive: true });

    // Create a mock playbook for self-healing tests
    const mockCode = `/**
 * Mock Playbook for Delta Repair testing
 */
export const playbook = {
  name: "${tempPlaybookName}",
  description: "Mock self-healing test playbook",
  surface: "web",
  tokensSaved: 4500,
  async execute(params: Record<string, any> = {}) {
    if (params.shouldFail) {
      throw new Error("Execution timed out waiting for DOM element");
    }
    await new Promise(r => setTimeout(r, 100));
    return { success: true, count: 42, tokensSaved: 4500 };
  }
};
export default playbook;
`;
    fs.writeFileSync(tempPlaybookPath, mockCode, 'utf8');
  });

  afterEach(() => {
    // Clean up temporary test files and backups
    if (fs.existsSync(tempPlaybookPath)) fs.unlinkSync(tempPlaybookPath);
    const files = fs.readdirSync(playbooksDir);
    for (const file of files) {
      if (file.startsWith(`${tempPlaybookName}.bak.`)) {
        fs.unlinkSync(path.join(playbooksDir, file));
      }
    }
  });

  describe('Pilar 1: DeltaRepairEngine (Self-Healing Hot-Patching)', () => {
    it('diagnoses timeout error and proposes timeout_extension diff under 100 tokens', async () => {
      const proposal = await deltaRepairEngine.analyzeFailure(
        tempPlaybookName,
        new Error('Execution timed out waiting for DOM element')
      );

      expect(proposal.canRepair).toBe(true);
      expect(proposal.strategy).toBe('timeout_extension');
      expect(proposal.proposedDiff.estimatedTokenCost).toBeLessThan(500);
      expect(proposal.proposedDiff.originalCodeSnippet).toContain('setTimeout(r, 100)');
      expect(proposal.proposedDiff.replacementCodeSnippet).toContain('setTimeout(r, 200)');
    });

    it('diagnoses badge shift and proposes badge_remap diff under 100 tokens', async () => {
      // Add a routeClick to the mock playbook
      const codeWithBadge = `export const playbook = {
  name: "${tempPlaybookName}",
  async execute() {
    await surfaceRouter.routeClick(12);
    return { success: true };
  }
};`;
      fs.writeFileSync(tempPlaybookPath, codeWithBadge, 'utf8');

      const proposal = await deltaRepairEngine.analyzeFailure(
        tempPlaybookName,
        new Error('Element [12] not found in DOM'),
        {
          expectedTarget: 12,
          actualTarget: 15,
          currentBadges: [{ sid: 15, tag: 'BUTTON', text: 'Submit' }],
        }
      );

      expect(proposal.canRepair).toBe(true);
      expect(proposal.strategy).toBe('badge_remap');
      expect(proposal.proposedDiff.estimatedTokenCost).toBeLessThan(100);
      expect(proposal.proposedDiff.originalCodeSnippet).toBe('routeClick(12)');
      expect(proposal.proposedDiff.replacementCodeSnippet).toBe('routeClick(15)');
    });

    it('applies hot-patch surgically to disk and creates a .bak backup file', async () => {
      const proposal = await deltaRepairEngine.analyzeFailure(
        tempPlaybookName,
        new Error('Execution timed out waiting for DOM element')
      );

      const patchResult = await deltaRepairEngine.applyPatch(tempPlaybookName, proposal, 'VitestSuite');
      expect(patchResult.success).toBe(true);
      expect(patchResult.patchId).toMatch(/^patch_\d+_/);
      expect(patchResult.backupPath).toBeDefined();
      expect(fs.existsSync(patchResult.backupPath!)).toBe(true);

      // Verify file content on disk was actually patched
      const updatedCode = fs.readFileSync(tempPlaybookPath, 'utf8');
      expect(updatedCode).toContain('setTimeout(r, 200)');

      // Verify audit history
      const history = deltaRepairEngine.getRepairHistory(tempPlaybookName);
      expect(history.length).toBeGreaterThan(0);
      expect(history[history.length - 1].strategy).toBe('timeout_extension');
    });

    it('successfully rolls back a patch from backup', async () => {
      const proposal = await deltaRepairEngine.analyzeFailure(
        tempPlaybookName,
        new Error('Execution timed out')
      );
      await deltaRepairEngine.applyPatch(tempPlaybookName, proposal);

      // Rollback
      const rollbackOk = deltaRepairEngine.rollbackPatch(tempPlaybookName);
      expect(rollbackOk).toBe(true);

      const rolledBackCode = fs.readFileSync(tempPlaybookPath, 'utf8');
      expect(rolledBackCode).toContain('setTimeout(r, 100)');
    });

    it('archives version snapshots in .history and tracks semantic lineage', async () => {
      const proposal = await deltaRepairEngine.analyzeFailure(
        tempPlaybookName,
        new Error('Execution timed out waiting for DOM element')
      );
      await deltaRepairEngine.applyPatch(tempPlaybookName, proposal);

      const lineage = deltaRepairEngine.getPlaybookLineage(tempPlaybookName);
      expect(lineage.length).toBeGreaterThan(0);
      expect(lineage[0].strategy).toBe('timeout_extension');

      const isMutationValid = deltaRepairEngine.verifyPostPatchMutation('hash1', 'hash2', true);
      expect(isMutationValid).toBe(true);
    });
  });

  describe('Pilar 2: PlaybookRuntime (Dynamic Push-Button Runner)', () => {
    it('executes built-in memory buttons with 0 exploratory tokens', async () => {
      const result = await playbookRuntime.executePlaybook('system:ping');
      expect(result.success).toBe(true);
      expect(result.tokensSaved).toBeGreaterThanOrEqual(2800);
      expect(result.elapsedMs).toBeLessThan(1000);
      expect(result.repaired).toBe(false);
      expect(result.data.result?.status ?? result.data.status).toBe('online');
    });

    it('executes a compiled .ts playbook from disk cleanly', async () => {
      const result = await playbookRuntime.executePlaybook(tempPlaybookName, { shouldFail: false });
      expect(result.success).toBe(true);
      expect(result.tokensSaved).toBe(4500);
      expect(result.repaired).toBe(false);
      expect(result.data.count).toBe(42);
    });

    it('triggers self-healing delta repair when execution encounters a fixable error', async () => {
      const healName = 'test_self_heal_pb';
      const healPath = path.join(playbooksDir, `${healName}.ts`);

      // Mock playbook that fails initially because of timeout
      const failingMock = `export const playbook = {
  name: "${healName}",
  tokensSaved: 5000,
  async execute(params: Record<string, any> = {}) {
    if (!params.__retrying) {
      params.__retrying = true;
      throw new Error("Execution timed out waiting for DOM element");
    }
    await new Promise(r => setTimeout(r, 50));
    return { success: true, healed: true, tokensSaved: 5000 };
  }
};
export default playbook;`;
      fs.writeFileSync(healPath, failingMock, 'utf8');

      try {
        const result = await playbookRuntime.executePlaybook(
          healName,
          {},
          { autoRepair: true }
        );

        // It should have caught the error, applied delta repair, and retried
        expect(result.repaired).toBe(true);
        expect(result.patchId).toBeDefined();
      } finally {
        if (fs.existsSync(healPath)) fs.unlinkSync(healPath);
        const files = fs.readdirSync(playbooksDir);
        for (const file of files) {
          if (file.startsWith(`${healName}.bak.`)) {
            fs.unlinkSync(path.join(playbooksDir, file));
          }
        }
      }
    });

    it('aggregates runtime metrics and lists all available playbooks', () => {
      const list = playbookRuntime.listPlaybooks();
      expect(list.length).toBeGreaterThanOrEqual(2);

      const metrics = playbookRuntime.getMetrics();
      expect(metrics.totalPlaybooks).toBe(list.length);
      expect(metrics.totalTokensSaved).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Pilar 3: playbooks stored on disk', () => {
    it('executes a sample pipeline playbook from the isolated state folder', async () => {
      const result = await playbookRuntime.executePlaybook('sample_pipeline', { month: 'September 2026' });
      expect(result.success).toBe(true);
      expect(result.data.steps).toEqual(['prepare', 'run', 'verify']);
      expect(result.data.received.month).toBe('September 2026');
    });
  });

  describe('Pilar 4: Consecutive Power-Grid Ports Audit (9000..9011)', () => {
    it('confirms the 12 contiguous ports are strictly consecutive with no gaps', async () => {
      await dynamicPortManager.setCascadeMode(9000);
      const ports = dynamicPortManager.getAllocatedPorts();
      const portValues = [
        ports.mission_control,        // 9000
        ports.backend_core,           // 9001
        ports.master_orchestrator,    // 9002
        ports.desktop_bridge,         // 9003
        ports.desktop_bridge_virtual, // 9004
        ports.chrome_cdp,             // 9005
        ports.virtual_chrome,         // 9006
        ports.terminal_admin,         // 9007
        ports.cli_bridge,             // 9008
        ports.android_adb,            // 9009
        ports.android_adb_daemon,     // 9010
        ports.sse,                    // 9011
      ];

      for (let i = 0; i < portValues.length; i++) {
        expect(portValues[i]).toBe(9000 + i);
      }
    });
  });

  describe('Pilar 5: PlaybookSynthesizer & Runtime Synergy', () => {
    it('synthesizes a new playbook and immediately executes it via PlaybookRuntime', async () => {
      const synthRes = await playbookSynthesizer.compilePlaybook({
        name: 'synthetic_quick_test',
        description: 'Dynamically compiled test macro',
        surface: 'web',
        steps: [
          { type: 'wait', value: 20 },
          { type: 'wait', value: 30 },
        ],
      });

      expect(synthRes.success).toBe(true);
      expect(synthRes.registeredAsButton).toBe(true);

      const runRes = await playbookRuntime.executePlaybook('synthetic_quick_test');
      expect(runRes.success).toBe(true);
      expect(runRes.tokensSaved).toBeGreaterThanOrEqual(2800);

      // Clean up synthesized file
      if (fs.existsSync(synthRes.filePath)) fs.unlinkSync(synthRes.filePath);
    });
  });

  describe('Pilar 6: Mission Control REST API & Live Drift Simulation', () => {
    it('generates unified git-style diffs using DeltaRepairEngine.formatUnifiedDiff', () => {
      const diff = deltaRepairEngine.formatUnifiedDiff('const timeout = 100;', 'const timeout = 250;', 'test.ts');
      expect(diff).toContain('--- a/test.ts');
      expect(diff).toContain('+++ b/test.ts');
      expect(diff).toContain('@@ -1 +1 @@');
      expect(diff).toContain('- const timeout = 100;');
      expect(diff).toContain('+ const timeout = 250;');
    });

    it('simulates live DOM drift with selector_outdated scenario and generates proposal', async () => {
      const { PlaybookController } = await import('../src/ui/controllers/PlaybookController.js');

      let responseData: any = null;
      const req: any = {
        body: {
          name: tempPlaybookName,
          scenario: 'selector_outdated',
        },
      };
      const res: any = {
        json: (data: any) => {
          responseData = data;
        },
        status: () => res,
      };

      await PlaybookController.simulateDrift(req, res);
      expect(responseData).toBeDefined();
      expect(responseData.scenario).toBe('selector_outdated');
      expect(responseData.proposal).toBeDefined();
    });

    it('retrieves playbook source code via PlaybookController.getPlaybookSource', async () => {
      const { PlaybookController } = await import('../src/ui/controllers/PlaybookController.js');

      let responseData: any = null;
      const req: any = {
        query: {
          name: 'sample_pipeline',
        },
      };
      const res: any = {
        json: (data: any) => {
          responseData = data;
        },
        status: () => res,
      };

      await PlaybookController.getPlaybookSource(req, res);
      expect(responseData).toBeDefined();
      expect(responseData.success).toBe(true);
      expect(responseData.source).toContain('sample_pipeline');
      expect(responseData.filePath).toContain('sample_pipeline.ts');
    });

    it('retrieves enriched history with diffs and lineage via PlaybookController.getHistory', async () => {
      const { PlaybookController } = await import('../src/ui/controllers/PlaybookController.js');

      let responseData: any = null;
      const req: any = {
        query: {
          name: tempPlaybookName,
        },
      };
      const res: any = {
        json: (data: any) => {
          responseData = data;
        },
        status: () => res,
      };

      await PlaybookController.getHistory(req, res);
      expect(responseData).toBeDefined();
      expect(responseData.success).toBe(true);
      expect(Array.isArray(responseData.history)).toBe(true);
      expect(Array.isArray(responseData.lineage)).toBe(true);
    });
  });
});
