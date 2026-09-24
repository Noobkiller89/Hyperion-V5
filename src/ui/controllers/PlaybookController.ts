import { Request, Response } from 'express';
import { playbookRuntime } from '../../engines/PlaybookRuntime.js';
import { deltaRepairEngine } from '../../engines/DeltaRepairEngine.js';
import { playbookSynthesizer } from '../../core/PlaybookSynthesizer.js';
import { logger } from '../../core/Logger.js';

export class PlaybookController {
  /**
   * GET /api/playbooks
   * Lists all available playbooks (disk + built-in buttons).
   */
  public static async listPlaybooks(_req: Request, res: Response): Promise<void> {
    try {
      const playbooks = playbookRuntime.listPlaybooks();
      res.json({ success: true, count: playbooks.length, playbooks });
    } catch (err: any) {
      logger.error('PLAYBOOK_CTRL', `Failed to list playbooks: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/playbooks/run
   * Executes a tactical playbook by name with 0-token push-button speed.
   */
  public static async runPlaybook(req: Request, res: Response): Promise<void> {
    const { name, params, autoRepair, timeoutMs } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: 'Playbook name is required.' });
      return;
    }

    try {
      const result = await playbookRuntime.executePlaybook(name, params || {}, {
        autoRepair: autoRepair !== false,
        timeoutMs: timeoutMs ? Number(timeoutMs) : undefined,
        operator: 'MissionControlUI',
      });
      res.json(result);
    } catch (err: any) {
      logger.error('PLAYBOOK_CTRL', `Error running playbook ${name}: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/playbooks/repair
   * Triggers surgical delta-repair on a playbook.
   */
  public static async repairPlaybook(req: Request, res: Response): Promise<void> {
    const { name, error, context } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: 'Playbook name is required.' });
      return;
    }

    try {
      const proposal = await deltaRepairEngine.analyzeFailure(name, error || 'Manual repair triggered', context || {});
      if (!proposal.canRepair) {
        res.json({ success: false, reason: proposal.reason, proposal });
        return;
      }

      const patchResult = await deltaRepairEngine.applyPatch(name, proposal, 'MissionControlUI');
      res.json({ success: patchResult.success, proposal, patchResult });
    } catch (err: any) {
      logger.error('PLAYBOOK_CTRL', `Error repairing playbook ${name}: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/playbooks/metrics
   * Retrieves runtime metrics (tokens saved, total executions, repairs).
   */
  public static async getMetrics(_req: Request, res: Response): Promise<void> {
    try {
      const metrics = playbookRuntime.getMetrics();
      res.json({ success: true, metrics });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/playbooks/history
   * Retrieves repair audit trail with formatted unified diffs and semantic version lineage.
   */
  public static async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const playbookName = req.query.name as string | undefined;
      const history = deltaRepairEngine.getRepairHistory(playbookName);
      const lineage = playbookName ? deltaRepairEngine.getPlaybookLineage(playbookName) : [];

      const enrichedHistory = history.map((entry) => {
        let diffFormatted = '';
        if (entry.patchDetails?.originalSnippet && entry.patchDetails?.replacementSnippet) {
          diffFormatted = deltaRepairEngine.formatUnifiedDiff(
            entry.patchDetails.originalSnippet,
            entry.patchDetails.replacementSnippet,
            `${entry.playbookName}.ts`
          );
        }
        return {
          ...entry,
          diffFormatted,
        };
      });

      res.json({ success: true, count: enrichedHistory.length, history: enrichedHistory, lineage });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/playbooks/source
   * Reads raw source code of a playbook for the UI code inspector.
   */
  public static async getPlaybookSource(req: Request, res: Response): Promise<void> {
    const name = req.query.name as string;
    if (!name) {
      res.status(400).json({ success: false, error: 'Playbook name is required.' });
      return;
    }

    try {
      const playbooks = playbookRuntime.listPlaybooks();
      const target = playbooks.find((p) => p.name === name || p.name.replace('.ts', '') === name.replace('.ts', ''));
      if (!target || !target.filePath) {
        res.status(404).json({ success: false, error: `Playbook [${name}] not found or is in-memory only.` });
        return;
      }

      const fs = await import('fs');
      if (!fs.existsSync(target.filePath)) {
        res.status(404).json({ success: false, error: `File not found at ${target.filePath}` });
        return;
      }

      const content = fs.readFileSync(target.filePath, 'utf8');
      res.json({ success: true, name: target.name, filePath: target.filePath, source: content });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/playbooks/simulate-drift
   * Simulates a realistic DOM mutation/drift and triggers on-the-fly AST Delta Repair.
   */
  public static async simulateDrift(req: Request, res: Response): Promise<void> {
    const { name, scenario } = req.body;
    const targetName = name || 'odoo_monthly_statement';
    const driftScenario = scenario || 'selector_outdated';

    try {
      logger.info('PLAYBOOK_CTRL', `Simulating drift [${driftScenario}] on playbook [${targetName}]`);

      let errorMsg = `Element matching selector "#btn-confirm-statement" was not found in active DOM.`;
      let context: any = {
        lastFailedAction: 'click',
        currentUrl: 'https://erp.example.com/web#action=account.action_move_out_invoice_type',
        failedSelector: '#btn-confirm-statement',
        badges: [
          { sid: 42, role: 'button', text: 'Enviar Estado de Cuenta (AMS)', selector: 'button.btn-ams-send-v2' },
        ],
      };

      if (driftScenario === 'modal_backdrop') {
        errorMsg = 'Click intercepted: element <div class="o_dialog_container"> is obscuring the target button';
        context = {
          lastFailedAction: 'click',
          currentUrl: 'https://erp.example.com',
          failedSelector: 'button.btn-primary',
          badges: [
            { sid: 10, role: 'button', text: 'Entendido / Descartar', selector: '.modal-footer button.btn-secondary' },
          ],
        };
      } else if (driftScenario === 'shadow_dom') {
        errorMsg = 'Target element is inside closed or nested shadow root #shadow-root (open)';
        context = {
          lastFailedAction: 'click',
          currentUrl: 'https://web.whatsapp.com',
          failedSelector: 'button[aria-label="Send"]',
          badges: [
            { sid: 88, role: 'button', text: 'Send Message', selector: 'div[role="textbox"]' },
          ],
        };
      }

      const proposal = await deltaRepairEngine.analyzeFailure(targetName, errorMsg, context);
      if (!proposal.canRepair) {
        res.json({
          success: false,
          scenario: driftScenario,
          reason: proposal.reason,
          proposal,
        });
        return;
      }

      const diffFormatted = deltaRepairEngine.formatUnifiedDiff(
        proposal.proposedDiff.originalCodeSnippet,
        proposal.proposedDiff.replacementCodeSnippet,
        `${targetName}.ts`
      );

      res.json({
        success: true,
        scenario: driftScenario,
        playbook: targetName,
        proposal,
        diffFormatted,
        simulated: true,
        message: `Drift simulated successfully: strategy ${proposal.strategy} proposed (<${proposal.proposedDiff.estimatedTokenCost} tokens spent vs ~4,200 tokens re-exploration).`,
      });
    } catch (err: any) {
      logger.error('PLAYBOOK_CTRL', `Drift simulation error: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/playbooks/rollback
   * Restores a playbook from its latest backup file.
   */
  public static async rollbackPlaybook(req: Request, res: Response): Promise<void> {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: 'Playbook name is required.' });
      return;
    }

    try {
      const ok = deltaRepairEngine.rollbackPatch(name);
      res.json({ success: ok });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * POST /api/playbooks/compile
   * Synthesizes new playbook from steps.
   */
  public static async compilePlaybook(req: Request, res: Response): Promise<void> {
    const { name, description, surface, steps, parameters } = req.body;
    try {
      const parsedSteps = typeof steps === 'string' ? JSON.parse(steps) : steps;
      const result = await playbookSynthesizer.compilePlaybook({
        name,
        description,
        surface,
        steps: parsedSteps,
        parameters,
      });
      res.json(result);
    } catch (err: any) {
      logger.error('PLAYBOOK_CTRL', `Playbook compilation failed: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }
}
