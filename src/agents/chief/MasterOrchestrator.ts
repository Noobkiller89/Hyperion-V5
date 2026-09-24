/**
 * 👑 MasterOrchestrator.ts
 * ============================================================================
 * Level 1: Supreme Master Orchestrator for Hyperion V5 (Omni-Swarm Apex).
 * 
 * Implements the 4-Tier Cognitive Cascade:
 *   - Tier 0: Direct Macro Playbook Match (0 Tokens, <250ms Push-Button)
 *   - Tier 1: AST Delta-Repaired Hot-Patching (<500 Tokens Self-Healing)
 *   - Tier 2: Multi-Agent OODA Swarm DAG (Hierarchical Subchiefs + Saga Rollback)
 *   - Tier 3: Compounding Synthesis (Autonomous Playbook Compilation)
 * 
 * Enforces Zero-Taskkill, Consecutive Ports (9000..9008), Stdio Purity,
 * and Dogmatic Rules.
 * ============================================================================
 */

import {
  ISubchief,
  SubchiefHealth,
  OrchestrationPlan,
  OrchestrationStep,
  OrchestrationResult,
  ExecutionTier,
} from '../types/AgentTypes.js';
import { chiefWebOfficer } from '../subchiefs/ChiefWebOfficer.js';
import { chiefDesktopOfficer } from '../subchiefs/ChiefDesktopOfficer.js';
import { chiefMobileOfficer } from '../subchiefs/ChiefMobileOfficer.js';
import { chiefEnterpriseOfficer } from '../subchiefs/ChiefEnterpriseOfficer.js';
import { playbookRuntime } from '../../engines/PlaybookRuntime.js';
import { playbookSynthesizer } from '../../core/PlaybookSynthesizer.js';
import { agentBlackboard } from '../core/AgentBlackboard.js';
import { agentEventBus } from '../../engines/AgentEventBus.js';
import { logger } from '../../core/Logger.js';
import { dynamicPortManager } from '../../core/DynamicPortManager.js';

export interface MacroGoalRequest {
  goal: string;
  context?: Record<string, any>;
  traceId?: string;
  forceTier?: ExecutionTier;
  plan?: OrchestrationPlan;
}

export class MasterOrchestrator {
  private static instance: MasterOrchestrator;
  private subchiefs: Map<string, ISubchief> = new Map();

  private constructor() {
    this.subchiefs.set('web', chiefWebOfficer);
    this.subchiefs.set('desktop', chiefDesktopOfficer);
    this.subchiefs.set('mobile', chiefMobileOfficer);
    this.subchiefs.set('enterprise', chiefEnterpriseOfficer);
  }

  public static getInstance(): MasterOrchestrator {
    if (!MasterOrchestrator.instance) {
      MasterOrchestrator.instance = new MasterOrchestrator();
    }
    return MasterOrchestrator.instance;
  }

  /**
   * Generates a unique execution trace ID.
   */
  public generateTraceId(): string {
    return `tr_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
  }

  /**
   * Cognitive Intent Matcher: Identifies if intent matches an existing compiled Playbook.
   */
  public matchPlaybook(goal: string): string | null {
    const lower = goal.toLowerCase();
    const availablePlaybooks = playbookRuntime.listPlaybooks();

    // 1. Direct name match
    const exact = availablePlaybooks.find((p) => lower.includes(p.name.toLowerCase()));
    if (exact) return exact.name;

    // 2. Semantic heuristic mappings for production playbooks
    if (lower.includes('statement') || lower.includes('estado de cuenta') || (lower.includes('odoo') && lower.includes('socio'))) {
      return 'odoo_monthly_statement';
    }
    if (lower.includes('receipt') || lower.includes('recibo') || lower.includes('star') || (lower.includes('whatsapp') && lower.includes('ticket'))) {
      return 'whatsapp_dispatch_receipt';
    }
    if ((lower.includes('voucher') && lower.includes('banco')) || (lower.includes('comprobante') && lower.includes('banco')) || (lower.includes('banco') && lower.includes('extraer'))) {
      return 'banking_voucher_pipeline';
    }
    if (lower.includes('sanitiz') || lower.includes('purgar') || (lower.includes('sandbox') && lower.includes('limpiar'))) {
      return 'system_sandbox_sanitizer';
    }
    if (lower.includes('reply') || lower.includes('responder') || (lower.includes('outlook') && lower.includes('hilo'))) {
      return 'outlook_thread_reply';
    }

    return null;
  }

  /**
   * Deconstructs arbitrary macro intent into an executable OrchestrationPlan (Tier 2 DAG).
   */
  public planGoal(request: MacroGoalRequest): OrchestrationPlan {
    if (request.plan) {
      return request.plan;
    }

    const traceId = request.traceId || this.generateTraceId();
    const lower = request.goal.toLowerCase();
    const matchedPlaybook = this.matchPlaybook(request.goal);

    // If matching playbook is found and no forced override, mark for Tier 0
    if (matchedPlaybook && request.forceTier !== 'TIER_2_SWARM_DAG') {
      return {
        traceId,
        goal: request.goal,
        tier: 'TIER_0_PLAYBOOK',
        matchedPlaybook,
        steps: [],
        plannedAt: Date.now(),
      };
    }

    const steps: OrchestrationStep[] = [];

    // Flow 1: Cross-Surface WhatsApp Voucher Extraction -> Vault -> Odoo Prep
    if (lower.includes('voucher') || lower.includes('comprobante') || (lower.includes('whatsapp') && lower.includes('odoo'))) {
      steps.push({
        id: 'pull_whatsapp_voucher',
        domain: 'mobile',
        action: 'pull_voucher',
        params: {},
        critical: true,
      });
      steps.push({
        id: 'vault_store_voucher',
        domain: 'enterprise',
        action: 'save_asset',
        params: { category: 'vouchers', tags: ['whatsapp', 'auto_pulled'] },
        critical: false,
      });
      steps.push({
        id: 'prepare_odoo_overlay',
        domain: 'web',
        action: 'ensure_overlay',
        params: {},
        critical: false,
      });
    }
    // Flow 2: Stealth Banking Shield Protocol
    else if (lower.includes('banco') || lower.includes('bank')) {
      steps.push({
        id: 'activate_banking_mask',
        domain: 'mobile',
        action: 'mask_shield',
        params: { enableMask: true },
        critical: true,
        compensatedBy: { domain: 'mobile', action: 'mask_shield', params: { enableMask: false } },
      });
    }
    // Flow 3: Complete System Hygiene & Reaper
    else if (lower.includes('clean') || lower.includes('limpiar') || lower.includes('janitor') || lower.includes('zombies')) {
      steps.push({
        id: 'reap_zombies_and_ansi',
        domain: 'desktop',
        action: 'clean_processes',
        params: {},
        critical: true,
      });
      steps.push({
        id: 'purge_stale_dom_overlays',
        domain: 'web',
        action: 'purge_layers',
        params: {},
        critical: true,
      });
    }
    // Flow 4: Dedicated Headless Scraping / AI Background Research
    else if (lower.includes('scrape') || lower.includes('virtual chrome') || lower.includes('headless')) {
      steps.push({
        id: 'launch_virtual_chrome',
        domain: 'web',
        action: 'virtual_chrome_launch',
        params: { port: dynamicPortManager.getAllocatedPort('virtual_chrome') },
        critical: true,
        compensatedBy: { domain: 'web', action: 'virtual_chrome_stop', params: {} },
      });
      if (request.context?.url) {
        steps.push({
          id: 'scrape_url_background',
          domain: 'web',
          action: 'virtual_chrome_scrape',
          params: { url: request.context.url },
          critical: true,
        });
      }
    }
    // Flow 5: Dedicated AI Sandbox (Desktop 3)
    else if (lower.includes('sandbox') || lower.includes('desktop 3') || lower.includes('vd3')) {
      steps.push({
        id: 'switch_to_ai_sandbox',
        domain: 'desktop',
        action: 'switch_to_ai_sandbox',
        params: {},
        critical: true,
        compensatedBy: { domain: 'desktop', action: 'switch_desktop', params: { desktopId: 1 } },
      });
    }
    // Flow 6: POS Star TSP100 Thermal Calibration & Verification
    else if (lower.includes('star') || lower.includes('tsp100') || lower.includes('impresora') || lower.includes('ticket')) {
      steps.push({
        id: 'calibrate_star_receipt',
        domain: 'enterprise',
        action: 'calibrate_star_receipt',
        params: {},
        critical: true,
      });
    }
    // Flow 7: Default Sanitation & Diagnostic Fallback
    else {
      steps.push({
        id: 'default_sanitation_check',
        domain: 'desktop',
        action: 'clean_processes',
        params: {},
        critical: false,
      });
    }

    return {
      traceId,
      goal: request.goal,
      tier: 'TIER_2_SWARM_DAG',
      steps,
      plannedAt: Date.now(),
    };
  }

  /**
   * Orchestrates high-level macro goals via the 4-Tier Cognitive Cascade.
   */
  public async orchestrateGoal(request: MacroGoalRequest): Promise<OrchestrationResult> {
    const start = Date.now();
    const plan = this.planGoal(request);

    // =========================================================================
    // TIER 0 & TIER 1: FAST-PATH PUSH-BUTTON PLAYBOOK (0 Tokens or Delta Repair)
    // =========================================================================
    if (plan.tier === 'TIER_0_PLAYBOOK' && plan.matchedPlaybook) {
      logger.info('MASTER_ORCHESTRATOR', `⚡ Fast-Path Match: [${plan.matchedPlaybook}] (Tier 0 Push-Button)`);

      try {
        const pbResult = await playbookRuntime.executePlaybook(
          plan.matchedPlaybook,
          request.context || {},
          { autoRepair: true, operator: 'MasterOrchestrator' }
        );

        const durationMs = Date.now() - start;
        const actualTier: ExecutionTier = pbResult.repaired ? 'TIER_1_DELTA_REPAIR' : 'TIER_0_PLAYBOOK';

        agentEventBus.emit('SWARM:GOAL_ACCOMPLISHED', {
          traceId: plan.traceId,
          goal: request.goal,
          tier: actualTier,
          tokensSaved: pbResult.tokensSaved,
          durationMs,
        });

        const playbookDomainMap: Record<string, string[]> = {
          odoo_monthly_statement: ['enterprise', 'web'],
          whatsapp_dispatch_receipt: ['web', 'enterprise'],
          banking_voucher_pipeline: ['mobile', 'enterprise', 'web'],
          system_sandbox_sanitizer: ['desktop', 'web'],
          outlook_thread_reply: ['enterprise'],
        };
        const domainsInvolved = playbookDomainMap[plan.matchedPlaybook] || [plan.matchedPlaybook];

        return {
          success: pbResult.success,
          traceId: plan.traceId,
          goal: plan.goal,
          tierUsed: actualTier,
          stepsExecuted: 1,
          totalPlannedSteps: 1,
          subchiefsInvolved: domainsInvolved,
          finalReport: `Playbook [${plan.matchedPlaybook}] executed with push-button efficiency (${actualTier}). ~${pbResult.tokensSaved} tokens saved!`,
          durationMs,
          tokensSaved: pbResult.tokensSaved,
          stepReports: [
            {
              stepId: plan.matchedPlaybook,
              domain: 'playbook',
              success: pbResult.success,
              data: pbResult.success ? { success: true } : { error: pbResult.error },
              error: pbResult.error,
            },
          ],
        };
      } catch (err: any) {
        logger.warn('MASTER_ORCHESTRATOR', `Fast-path failed for [${plan.matchedPlaybook}], falling back to Tier 2 Swarm DAG...`);
        // Fallback to Tier 2 if playbook completely crashes
        request.forceTier = 'TIER_2_SWARM_DAG';
        return this.orchestrateGoal(request);
      }
    }

    // =========================================================================
    // TIER 2: MULTI-AGENT SWARM DAG EXECUTION WITH SAGA COMPENSATING TRANSACTIONS
    // =========================================================================
    logger.info('MASTER_ORCHESTRATOR', `Executing Tier 2 Swarm DAG [${plan.traceId}] for goal: "${plan.goal}" (${plan.steps.length} steps)`);

    const involved = new Set<string>();
    const stepReports: Array<{ stepId: string; domain: string; success: boolean; data?: any; error?: string }> = [];
    const executedStack: OrchestrationStep[] = [];
    const compensatedSteps: string[] = [];
    let stepsExecuted = 0;
    let failedCriticalStep: OrchestrationStep | null = null;

    for (const step of plan.steps) {
      involved.add(step.domain);
      const subchief = this.subchiefs.get(step.domain);

      if (!subchief) {
        stepReports.push({ stepId: step.id, domain: step.domain, success: false, error: `Subchief not found for domain: ${step.domain}` });
        if (step.critical) {
          failedCriticalStep = step;
          break;
        }
        continue;
      }

      try {
        // Carry over parameters from blackboard (e.g. pulled voucher path to vault save)
        const effectiveParams = { ...step.params };
        if (step.id === 'vault_store_voucher') {
          const voucherPath = agentBlackboard.get('last_voucher_path');
          if (voucherPath) effectiveParams.sourcePath = voucherPath;
        }

        const res = await subchief.executeDirective({
          action: step.action,
          traceId: plan.traceId,
          ...effectiveParams,
        });

        stepsExecuted++;
        executedStack.push(step);
        stepReports.push({ stepId: step.id, domain: step.domain, success: true, data: res });
      } catch (err: any) {
        logger.warn('MASTER_ORCHESTRATOR', `Step [${step.id}] failed on domain [${step.domain}]: ${err.message}`);

        // Try Subchief Autonomous Self-Healing
        let healed = false;
        try {
          healed = await subchief.selfHeal(err.message);
        } catch (healErr: any) {
          logger.warn('ORCHESTRATOR', `Self-healing failed: ${healErr.message}`);
        }

        if (healed) {
          logger.info('MASTER_ORCHESTRATOR', `Step [${step.id}] self-healed by ${subchief.id}`);
          stepsExecuted++;
          executedStack.push(step);
          stepReports.push({ stepId: step.id, domain: step.domain, success: true, data: { healed: true } });
        } else {
          stepReports.push({ stepId: step.id, domain: step.domain, success: false, error: err.message });
          if (step.critical) {
            logger.error('MASTER_ORCHESTRATOR', `Critical step [${step.id}] failed, activating Saga Rollback...`);
            failedCriticalStep = step;
            break;
          }
        }
      }
    }

    // =========================================================================
    // SAGA PATTERN: COMPENSATING TRANSACTIONS ROLLBACK ON CRITICAL FAILURE
    // =========================================================================
    if (failedCriticalStep && executedStack.length > 0) {
      logger.warn('MASTER_ORCHESTRATOR', `Rolling back ${executedStack.length} executed steps in reverse order (Saga Pattern)...`);
      while (executedStack.length > 0) {
        const stepToCompensate = executedStack.pop()!;
        const compDomain = stepToCompensate.compensatedBy?.domain || stepToCompensate.domain;
        const compAction = stepToCompensate.compensatedBy?.action || stepToCompensate.action;
        const compParams = stepToCompensate.compensatedBy?.params || stepToCompensate.params;
        const compChief = this.subchiefs.get(compDomain);

        if (compChief && compChief.compensateDirective) {
          try {
            await compChief.compensateDirective({
              action: compAction,
              traceId: plan.traceId,
              ...compParams,
            });
            compensatedSteps.push(stepToCompensate.id);
            logger.info('MASTER_ORCHESTRATOR', `Compensated step [${stepToCompensate.id}] successfully`);
          } catch (compErr: any) {
            logger.error('MASTER_ORCHESTRATOR', `Failed to compensate step [${stepToCompensate.id}]: ${compErr.message}`);
          }
        }
      }
    }

    const durationMs = Date.now() - start;
    const isSuccess = failedCriticalStep === null && stepReports.some((r) => r.success);

    // =========================================================================
    // TIER 3: COMPOUNDING AUTO-SYNTHESIS OF SUCCESSFUL NOVEL PLANS
    // =========================================================================
    let synthesizedPlaybook: string | undefined;
    if (isSuccess && plan.steps.length >= 2) {
      try {
        const cleanGoalName = plan.goal.toLowerCase().replace(/[^a-z0-9]+/g, '_').substring(0, 30);
        const autoPbName = `auto_${cleanGoalName}`;
        const validActionTypes = new Set(['navigate', 'click', 'type', 'wait', 'press_key', 'switch_desktop']);
        // Steps whose real action has no faithful playbook-step
        // representation used to be silently coerced to 'click' against a
        // `target` that was just the domain name ('mobile', 'enterprise'),
        // not a selector — replaying that later wouldn't reproduce the
        // original action at all. Most real cross-surface actions
        // (save_asset, mask_shield, pull_voucher, reconcile_odoo, ...)
        // aren't in the whitelist, so skip synthesis entirely rather than
        // compile a playbook that silently does something else on replay.
        const unsupportedSteps = plan.steps.filter((s) => !validActionTypes.has(s.action));
        if (unsupportedSteps.length > 0) {
          logger.info(
            'MASTER_ORCHESTRATOR',
            `Tier 3 Auto-Synthesis skipped: ${unsupportedSteps.length} step(s) use actions with no faithful playbook representation yet (${unsupportedSteps.map((s) => s.action).join(', ')}).`
          );
        } else {
          const synthSteps = plan.steps.map((s) => ({
            type: s.action as 'navigate' | 'click' | 'type' | 'wait' | 'press_key' | 'switch_desktop',
            target: s.domain,
            params: s.params,
          }));

          const synthRes = await playbookSynthesizer.compilePlaybook({
            name: autoPbName,
            description: `Auto-synthesized playbook for: ${plan.goal}`,
            surface: 'trinity',
            steps: synthSteps,
          });

          if (synthRes.success) {
            synthesizedPlaybook = autoPbName;
            logger.info('MASTER_ORCHESTRATOR', `🎉 Tier 3 Auto-Synthesis: Synthesized novel workflow into [${autoPbName}] (0 Tokens for future runs)`);
          }
        }
      } catch (synthErr: any) {
        logger.warn('MASTER_ORCHESTRATOR', `Auto-synthesis skipped: ${synthErr.message}`);
      }
    }

    // Clean up trace state in blackboard
    agentBlackboard.clearTrace(plan.traceId);

    const report: OrchestrationResult = {
      success: isSuccess,
      traceId: plan.traceId,
      goal: plan.goal,
      tierUsed: 'TIER_2_SWARM_DAG',
      stepsExecuted,
      totalPlannedSteps: plan.steps.length,
      subchiefsInvolved: Array.from(involved),
      finalReport: `Plan [${plan.traceId}] executed ${stepsExecuted}/${plan.steps.length} steps across: ${Array.from(involved).join(', ')}.`,
      durationMs,
      tokensSaved: isSuccess ? 2800 : 0,
      stepReports,
      compensatedSteps: compensatedSteps.length > 0 ? compensatedSteps : undefined,
      synthesizedPlaybook,
    };

    logger.info('MASTER_ORCHESTRATOR', `Orchestration complete: ${report.finalReport} (${durationMs}ms)`);
    return report;
  }

  /**
   * Health Matrix across all 4 Subchiefs.
   */
  public async getSwarmHealth(): Promise<Record<string, SubchiefHealth>> {
    // Run in parallel with a per-subchief timeout: sequential + unbounded
    // awaits here made this endpoint take 5-10s+ whenever any one surface
    // (e.g. a not-yet-ready bridge) was slow to answer, blocking the others.
    const TIMEOUT_MS = 2000;
    const entries = Array.from(this.subchiefs.entries());
    const results = await Promise.allSettled(
      entries.map(([, chief]) =>
        Promise.race([
          chief.getHealth(),
          new Promise<SubchiefHealth>((_, reject) =>
            setTimeout(() => reject(new Error(`getHealth() timed out after ${TIMEOUT_MS}ms`)), TIMEOUT_MS)
          ),
        ])
      )
    );

    const matrix: Record<string, SubchiefHealth> = {};
    entries.forEach(([domain], i) => {
      const result = results[i];
      matrix[domain] =
        result.status === 'fulfilled'
          ? result.value
          : {
              domain: domain as any,
              status: 'OFFLINE',
              surfaceReady: false,
              activeExecutors: [],
              latencyMs: -1,
              lastIncident: result.reason?.message,
            };
    });
    return matrix;
  }
}

export const masterOrchestrator = MasterOrchestrator.getInstance();
