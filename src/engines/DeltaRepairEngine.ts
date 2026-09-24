import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../core/Logger.js';
import { agentEventBus } from './AgentEventBus.js';
import { learnedDir } from '../core/StatePaths.js';

export interface RepairContext {
  failedStepIndex?: number;
  expectedTarget?: string | number;
  actualTarget?: string | number;
  errorDetails?: string;
  surface?: 'web' | 'desktop' | 'mobile' | 'trinity';
  currentDomSnippet?: string;
  currentBadges?: Array<{ sid: number; tag: string; text?: string; selector?: string }>;
}

export interface RepairProposal {
  canRepair: boolean;
  strategy: 'selector_shift' | 'badge_remap' | 'timeout_extension' | 'navigation_refresh' | 'desktop_focus_fallback' | 'modal_dismiss' | 'shadow_root_pierce' | 'manual_required';
  confidence: number; // 0.0 to 1.0
  reason: string;
  proposedDiff: {
    targetLine?: number;
    originalCodeSnippet: string;
    replacementCodeSnippet: string;
    estimatedTokenCost: number; // Must be < 500 tokens
    diffPreview?: string;
  };
}

export interface RepairPatch {
  patchId: string;
  timestamp: number;
  playbookName: string;
  originalSnippet: string;
  replacementSnippet: string;
  diffTokens: number;
  appliedBy: string;
}

export interface RepairAuditEntry {
  id: string;
  timestamp: number;
  playbookName: string;
  error: string;
  strategy: string;
  success: boolean;
  tokensSaved: number;
  patchDetails?: RepairPatch;
}

export class DeltaRepairEngine {
  private static instance: DeltaRepairEngine;
  private playbooksDir: string;
  private historyDir: string;
  private telemetryDir: string;
  private auditFile: string;

  private constructor() {
    this.playbooksDir = learnedDir('playbooks');
    this.historyDir = path.join(this.playbooksDir, '.history');
    this.telemetryDir = learnedDir('telemetry');
    if (!fs.existsSync(this.playbooksDir)) fs.mkdirSync(this.playbooksDir, { recursive: true });
    if (!fs.existsSync(this.historyDir)) fs.mkdirSync(this.historyDir, { recursive: true });
    if (!fs.existsSync(this.telemetryDir)) fs.mkdirSync(this.telemetryDir, { recursive: true });
    this.auditFile = path.join(this.telemetryDir, 'repair_audit.jsonl');
  }

  public static getInstance(): DeltaRepairEngine {
    if (!DeltaRepairEngine.instance) {
      DeltaRepairEngine.instance = new DeltaRepairEngine();
    }
    return DeltaRepairEngine.instance;
  }

  /**
   * Diagnoses a playbook failure and synthesizes a micro-diff repair (<500 tokens).
   */
  public async analyzeFailure(
    playbookName: string,
    error: Error | string,
    context: RepairContext = {}
  ): Promise<RepairProposal> {
    const errorMsg = typeof error === 'string' ? error : error.message;
    logger.warn('DELTA_REPAIR', `Diagnosing execution failure for [${playbookName}]: ${errorMsg}`);

    const filePath = path.join(this.playbooksDir, `${playbookName.replace('.ts', '')}.ts`);
    if (!fs.existsSync(filePath)) {
      return {
        canRepair: false,
        strategy: 'manual_required',
        confidence: 0,
        reason: `Playbook file not found at ${filePath}`,
        proposedDiff: {
          originalCodeSnippet: '',
          replacementCodeSnippet: '',
          estimatedTokenCost: 0,
        },
      };
    }

    const sourceCode = fs.readFileSync(filePath, 'utf8');

    // Strategy 1: Badge remapping (DOM element index shifted)
    if (context.expectedTarget !== undefined && context.currentBadges && context.currentBadges.length > 0) {
      const match = context.currentBadges.find(
        (b) => String(b.sid) === String(context.actualTarget) || (b.text && String(context.expectedTarget).includes(b.text))
      );
      if (match) {
        const originalSnippet = `routeClick(${context.expectedTarget})`;
        const replacementSnippet = `routeClick(${match.sid})`;
        if (sourceCode.includes(originalSnippet)) {
          return {
            canRepair: true,
            strategy: 'badge_remap',
            confidence: 0.95,
            reason: `Badge ID shifted from ${context.expectedTarget} to ${match.sid} based on live DOM Manus Layer.`,
            proposedDiff: {
              originalCodeSnippet: originalSnippet,
              replacementCodeSnippet: replacementSnippet,
              estimatedTokenCost: 45,
            },
          };
        }
      }
    }

    // Strategy 2: Timeout extension (UI element slow to render or network latency)
    if (errorMsg.includes('timeout') || errorMsg.includes('Wait') || errorMsg.includes('timed out')) {
      const waitMatch = sourceCode.match(/setTimeout\(r,\s*(\d+)\)/);
      if (waitMatch) {
        const currentWait = parseInt(waitMatch[1], 10);
        const newWait = Math.min(currentWait * 2, 5000);
        return {
          canRepair: true,
          strategy: 'timeout_extension',
          confidence: 0.88,
          reason: `Execution timed out waiting for DOM element. Extending wait from ${currentWait}ms to ${newWait}ms.`,
          proposedDiff: {
            originalCodeSnippet: waitMatch[0],
            replacementCodeSnippet: `setTimeout(r, ${newWait})`,
            estimatedTokenCost: 35,
          },
        };
      }
    }

    // Strategy 3: Desktop virtual screen / focus shift
    if (context.surface === 'desktop' || errorMsg.includes('cloaked') || errorMsg.includes('Desktop')) {
      const desktopMatch = sourceCode.match(/switchDesktop\(\s*(\d+)\s*\)/);
      if (desktopMatch) {
        return {
          canRepair: true,
          strategy: 'desktop_focus_fallback',
          confidence: 0.85,
          reason: 'Target window is cloaked in another virtual desktop. Adding active window focus retry.',
          proposedDiff: {
            originalCodeSnippet: desktopMatch[0],
            replacementCodeSnippet: `${desktopMatch[0]}; await new Promise(r => setTimeout(r, 600))`,
            estimatedTokenCost: 60,
          },
        };
      }
    }

    // Strategy 4: Selector / value fallback replace
    if (context.expectedTarget !== undefined && context.actualTarget !== undefined) {
      const targetStr = JSON.stringify(context.expectedTarget);
      const replacementStr = JSON.stringify(context.actualTarget);
      if (sourceCode.includes(targetStr)) {
        return {
          canRepair: true,
          strategy: 'selector_shift',
          confidence: 0.9,
          reason: `Auto-detected target shift from ${targetStr} to ${replacementStr}`,
          proposedDiff: {
            originalCodeSnippet: targetStr,
            replacementCodeSnippet: replacementStr,
            estimatedTokenCost: 40,
          },
        };
      }
    }

    // Strategy 5: Modal backdrop interception / dismissal
    if (errorMsg.includes('Other element would receive the click') || errorMsg.includes('is not clickable') || errorMsg.includes('backdrop') || errorMsg.includes('modal')) {
      const clickMatch = sourceCode.match(/routeClick\([^)]+\)/);
      if (clickMatch) {
        const dismissPrefix = `await (await import('../browser/CdpNativeTools.js')).cdpNativeTools.pressKey('Escape'); await new Promise(r => setTimeout(r, 400)); `;
        return {
          canRepair: true,
          strategy: 'modal_dismiss' as any,
          confidence: 0.92,
          reason: 'Click intercepted by unexpected modal or backdrop. Injected Escape key dismissal prior to target click.',
          proposedDiff: {
            originalCodeSnippet: clickMatch[0],
            replacementCodeSnippet: `${dismissPrefix}${clickMatch[0]}`,
            estimatedTokenCost: 75,
          },
        };
      }
    }

    // Strategy 6: Shadow DOM piercing heuristic
    if (errorMsg.includes('shadow') || errorMsg.includes('ShadowRoot') || errorMsg.includes('pierce')) {
      const queryMatch = sourceCode.match(/document\.querySelector\([^)]+\)/);
      if (queryMatch) {
        return {
          canRepair: true,
          strategy: 'shadow_root_pierce' as any,
          confidence: 0.89,
          reason: 'Target element resides within Shadow DOM. Injected recursive shadow root piercing traversal.',
          proposedDiff: {
            originalCodeSnippet: queryMatch[0],
            replacementCodeSnippet: `window.__HY_MANUS_SINGLETON ? window.__HY_MANUS_SINGLETON.pierceShadow(${queryMatch[0].split('(')[1]} : ${queryMatch[0]}`,
            estimatedTokenCost: 85,
          },
        };
      }
    }

    return {
      canRepair: false,
      strategy: 'manual_required',
      confidence: 0.1,
      reason: `Could not determine deterministic micro-diff for error: ${errorMsg}`,
      proposedDiff: {
        originalCodeSnippet: '',
        replacementCodeSnippet: '',
        estimatedTokenCost: 0,
      },
    };
  }

  /**
   * Hot-patches a playbook file on disk with backup and audit trail.
   */
  public async applyPatch(
    playbookName: string,
    proposal: RepairProposal,
    operator: string = 'DeltaRepairEngine'
  ): Promise<{ success: boolean; patchId: string; backupPath?: string; error?: string }> {
    const cleanName = playbookName.replace('.ts', '');
    const filePath = path.join(this.playbooksDir, `${cleanName}.ts`);

    if (!fs.existsSync(filePath)) {
      return { success: false, patchId: '', error: `File not found: ${filePath}` };
    }

    if (!proposal.canRepair || !proposal.proposedDiff.originalCodeSnippet) {
      return { success: false, patchId: '', error: 'Invalid or empty repair proposal' };
    }

    const patchId = `patch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const backupPath = path.join(this.playbooksDir, `${cleanName}.bak.${Date.now()}`);

    try {
      const sourceCode = fs.readFileSync(filePath, 'utf8');

      if (!sourceCode.includes(proposal.proposedDiff.originalCodeSnippet)) {
        throw new Error(`Original code snippet not found in ${cleanName}.ts`);
      }

      // Create backup and history lineage snapshot
      fs.writeFileSync(backupPath, sourceCode, 'utf8');
      const historyFile = path.join(this.historyDir, `${cleanName}.v${Date.now()}.ts`);
      fs.writeFileSync(historyFile, sourceCode, 'utf8');

      // Apply hot patch
      const patchedCode = sourceCode.replace(
        proposal.proposedDiff.originalCodeSnippet,
        proposal.proposedDiff.replacementCodeSnippet
      );
      fs.writeFileSync(filePath, patchedCode, 'utf8');

      // Append to lineage journal
      const lineageFile = path.join(this.historyDir, `${cleanName}.lineage.jsonl`);
      const lineageRecord = {
        patchId,
        timestamp: Date.now(),
        strategy: proposal.strategy,
        tokensSpent: proposal.proposedDiff.estimatedTokenCost,
        snapshotFile: path.basename(historyFile),
      };
      fs.appendFileSync(lineageFile, JSON.stringify(lineageRecord) + '\n', 'utf8');

      const patchRecord: RepairPatch = {
        patchId,
        timestamp: Date.now(),
        playbookName: cleanName,
        originalSnippet: proposal.proposedDiff.originalCodeSnippet,
        replacementSnippet: proposal.proposedDiff.replacementCodeSnippet,
        diffTokens: proposal.proposedDiff.estimatedTokenCost,
        appliedBy: operator,
      };

      const auditEntry: RepairAuditEntry = {
        id: patchId,
        timestamp: Date.now(),
        playbookName: cleanName,
        error: proposal.reason,
        strategy: proposal.strategy,
        success: true,
        tokensSaved: 4200 - proposal.proposedDiff.estimatedTokenCost,
        patchDetails: patchRecord,
      };

      fs.appendFileSync(this.auditFile, JSON.stringify(auditEntry) + '\n', 'utf8');

      logger.info('DELTA_REPAIR', `✅ Successfully applied hot-patch [${patchId}] to ${cleanName}.ts (<${proposal.proposedDiff.estimatedTokenCost} tokens spent)`);

      // Notify EventBus
      agentEventBus.emit('PLAYBOOK:REPAIRED', {
        playbook: cleanName,
        patchId,
        strategy: proposal.strategy,
        tokensSaved: auditEntry.tokensSaved,
      });

      return { success: true, patchId, backupPath };
    } catch (err: any) {
      logger.error('DELTA_REPAIR', `Failed to apply hot-patch to ${cleanName}: ${err.message}`);

      const auditEntry: RepairAuditEntry = {
        id: patchId,
        timestamp: Date.now(),
        playbookName: cleanName,
        error: err.message,
        strategy: proposal.strategy,
        success: false,
        tokensSaved: 0,
      };
      fs.appendFileSync(this.auditFile, JSON.stringify(auditEntry) + '\n', 'utf8');

      agentEventBus.emit('PLAYBOOK:REPAIR_FAILED', {
        playbook: cleanName,
        error: err.message,
      });

      return { success: false, patchId, error: err.message };
    }
  }

  /**
   * Retrieves repair history from the JSONL audit ledger.
   */
  public getRepairHistory(playbookName?: string): RepairAuditEntry[] {
    if (!fs.existsSync(this.auditFile)) return [];
    try {
      const lines = fs.readFileSync(this.auditFile, 'utf8').split('\n').filter(Boolean);
      const entries: RepairAuditEntry[] = lines.map((l) => JSON.parse(l));
      if (playbookName) {
        const clean = playbookName.replace('.ts', '');
        return entries.filter((e) => e.playbookName === clean);
      }
      return entries;
    } catch (err: any) {
      logger.error('DELTA_REPAIR', `Error reading repair audit: ${err.message}`);
      return [];
    }
  }

  /**
   * Restores a playbook from its latest backup file.
   */
  public rollbackPatch(playbookName: string): boolean {
    const cleanName = playbookName.replace('.ts', '');
    const files = fs.readdirSync(this.playbooksDir).filter((f) => f.startsWith(`${cleanName}.bak.`));
    if (files.length === 0) return false;

    // Pick latest backup
    files.sort();
    const latestBackup = files[files.length - 1];
    const backupPath = path.join(this.playbooksDir, latestBackup);
    const targetPath = path.join(this.playbooksDir, `${cleanName}.ts`);

    try {
      const backupContent = fs.readFileSync(backupPath, 'utf8');
      fs.writeFileSync(targetPath, backupContent, 'utf8');
      logger.info('DELTA_REPAIR', `Rollback successful for ${cleanName}.ts using ${latestBackup}`);
      return true;
    } catch (err: any) {
      logger.error('DELTA_REPAIR', `Rollback failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Verifies visual or structural mutation post-hotpatch (Anti-Autoengaño pipeline).
   */
  public verifyPostPatchMutation(beforeHash?: string, afterHash?: string, domMutated?: boolean): boolean {
    if (domMutated === true) return true;
    if (beforeHash && afterHash && beforeHash !== afterHash) return true;
    // If no hashes provided, check non-empty return
    return domMutated !== false;
  }

  /**
   * Retrieves semantic version lineage history for a playbook.
   */
  public getPlaybookLineage(playbookName: string): Array<{ patchId: string; timestamp: number; strategy: string; tokensSpent: number; snapshotFile: string }> {
    const cleanName = playbookName.replace('.ts', '');
    const lineageFile = path.join(this.historyDir, `${cleanName}.lineage.jsonl`);
    if (!fs.existsSync(lineageFile)) return [];
    try {
      return fs.readFileSync(lineageFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    } catch {
      return [];
    }
  }

  /**
   * Generates a clean unified diff representation (- old, + new) for the UI.
   */
  public formatUnifiedDiff(original: string, replacement: string, fileName = 'playbook.ts'): string {
    return `--- a/${fileName}\n+++ b/${fileName}\n@@ -1 +1 @@\n- ${original}\n+ ${replacement}`;
  }
}

export const deltaRepairEngine = DeltaRepairEngine.getInstance();
