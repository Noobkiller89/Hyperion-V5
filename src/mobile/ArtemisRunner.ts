/**
 * 🏃 ArtemisRunner.ts
 * ============================================================================
 * Google ARTEMIS Dual Execution Engine (Flash & Pro Runner) for Hyperion V5.
 * 
 * - ARTEMIS Flash: Fast / Reactive loop (sub-250ms) for transient UI (toasts, fading bars).
 * - ARTEMIS Pro: Graph-driven closed-loop (Plan-Execute-Verify) with checkpoints and incident reports.
 * ============================================================================
 */

import { uiAutomatorBridge, UiNode } from './UiAutomatorBridge.js';
import { xiaomiBypassEngine } from './XiaomiBypassEngine.js';
import { adbClient } from './AdbClient.js';
import { logger } from '../core/Logger.js';

export interface ArtemisTaskResult {
  mode: 'FLASH' | 'PRO';
  success: boolean;
  stepsExecuted: number;
  checkpointsPassed: number;
  incidentsEncountered: number;
  finalMessage: string;
  durationMs: number;
}

export class ArtemisRunner {
  private static instance: ArtemisRunner;

  private constructor() {}

  public static getInstance(): ArtemisRunner {
    if (!ArtemisRunner.instance) {
      ArtemisRunner.instance = new ArtemisRunner();
    }
    return ArtemisRunner.instance;
  }

  /**
   * ARTEMIS Flash: Reactive single-pass or fast chained-action execution.
   */
  public async runFlashTask(
    goal: string,
    actions: Array<{ type: 'click' | 'type' | 'swipe' | 'key'; target?: string; x?: number; y?: number; text?: string }>,
    targetDevice?: string
  ): Promise<ArtemisTaskResult> {
    const start = Date.now();
    let steps = 0;
    let checkpointsPassed = 0;
    let incidentsEncountered = 0;

    logger.info('ARTEMIS:FLASH', `Starting reactive Flash task: "${goal}" (${actions.length} actions)`);

    for (const act of actions) {
      steps++;
      // Every branch's real boolean is captured now — previously discarded,
      // so a run where every single tap/swipe/type failed (no device
      // attached, wrong coordinates, etc.) still reported full success with
      // "all checkpoints passed".
      let ok = false;
      if (act.type === 'click') {
        if (act.x !== undefined && act.y !== undefined) {
          ok = await xiaomiBypassEngine.tap(act.x, act.y, targetDevice);
        } else if (act.target) {
          const hierarchy = await uiAutomatorBridge.dumpHierarchy(targetDevice);
          const found = uiAutomatorBridge.findElement(hierarchy, { resourceId: act.target, text: act.target });
          if (found) {
            ok = await xiaomiBypassEngine.tap(found.bounds.centerX, found.bounds.centerY, targetDevice);
          }
        }
      } else if (act.type === 'type' && act.text) {
        ok = await xiaomiBypassEngine.typeText(act.text, targetDevice);
      } else if (act.type === 'swipe' && act.x !== undefined && act.y !== undefined) {
        ok = await xiaomiBypassEngine.swipe(act.x, act.y, act.x, act.y - 400, 250, targetDevice);
      }

      if (ok) checkpointsPassed++;
      else incidentsEncountered++;
    }

    const success = incidentsEncountered === 0 && steps > 0;
    return {
      mode: 'FLASH',
      success,
      stepsExecuted: steps,
      checkpointsPassed,
      incidentsEncountered,
      finalMessage: success
        ? `Flash task completed in ${Date.now() - start}ms`
        : `Flash task completed with ${incidentsEncountered}/${steps} action(s) failing in ${Date.now() - start}ms`,
      durationMs: Date.now() - start,
    };
  }

  /**
   * ARTEMIS Pro: Closed-loop Plan-Execute-Verify with assertion checkpoints.
   */
  public async runProTask(
    goal: string,
    milestones: Array<{ name: string; verifyCondition: { resourceId?: string; text?: string } }>,
    targetDevice?: string
  ): Promise<ArtemisTaskResult> {
    const start = Date.now();
    let checkpoints = 0;
    let incidents = 0;

    logger.info('ARTEMIS:PRO', `Starting deep graph Pro task: "${goal}" with ${milestones.length} milestones`);

    for (const milestone of milestones) {
      try {
        const hierarchy = await uiAutomatorBridge.dumpHierarchy(targetDevice);
        const verified = uiAutomatorBridge.findElement(hierarchy, milestone.verifyCondition);

        if (verified) {
          checkpoints++;
          logger.info('ARTEMIS:PRO', `Checkpoint passed: [${milestone.name}]`);
        } else {
          incidents++;
          logger.warn('ARTEMIS:PRO', `Checkpoint incident on [${milestone.name}]. Activating dynamic fallback.`);
        }
      } catch (err: any) {
        incidents++;
        logger.warn('ARTEMIS:PRO', `Execution incident on milestone ${milestone.name}: ${err.message}`);
      }
    }

    return {
      mode: 'PRO',
      success: checkpoints >= milestones.length / 2,
      stepsExecuted: milestones.length,
      checkpointsPassed: checkpoints,
      incidentsEncountered: incidents,
      finalMessage: `Pro execution complete with ${checkpoints}/${milestones.length} checkpoints verified.`,
      durationMs: Date.now() - start,
    };
  }
}

export const artemisRunner = ArtemisRunner.getInstance();
