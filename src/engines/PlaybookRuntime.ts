import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../core/Logger.js';
import { playbookEngine, PlaybookManifest } from '../core/PlaybookEngine.js';
import { deltaRepairEngine, RepairContext } from './DeltaRepairEngine.js';
import { agentEventBus } from './AgentEventBus.js';
import { learnedDir } from '../core/StatePaths.js';

export interface PlaybookRunOptions {
  timeoutMs?: number;
  autoRepair?: boolean;
  operator?: string;
  context?: RepairContext;
}

export interface PlaybookRunResult {
  success: boolean;
  playbookName: string;
  elapsedMs: number;
  tokensSaved: number;
  repaired: boolean;
  patchId?: string;
  data?: any;
  error?: string;
}

export interface PlaybookMetadata {
  name: string;
  description: string;
  surface: string;
  tokensSaved: number;
  filePath: string;
  lastModified: number;
  executionCount: number;
}

export interface PlaybookMetrics {
  totalPlaybooks: number;
  totalExecutions: number;
  totalTokensSaved: number;
  averageExecutionMs: number;
  repairedExecutions: number;
}

export class PlaybookRuntime {
  private static instance: PlaybookRuntime;
  private playbooksDir: string;
  private telemetryDir: string;
  private ledgerFile: string;
  private executionStats: Map<string, { count: number; totalMs: number; successCount: number; failCount: number }> = new Map();

  private constructor() {
    this.playbooksDir = learnedDir('playbooks');
    this.telemetryDir = learnedDir('telemetry');
    if (!fs.existsSync(this.playbooksDir)) fs.mkdirSync(this.playbooksDir, { recursive: true });
    if (!fs.existsSync(this.telemetryDir)) fs.mkdirSync(this.telemetryDir, { recursive: true });
    this.ledgerFile = path.join(this.telemetryDir, 'token_savings_ledger.jsonl');
  }

  public static getInstance(): PlaybookRuntime {
    if (!PlaybookRuntime.instance) {
      PlaybookRuntime.instance = new PlaybookRuntime();
    }
    return PlaybookRuntime.instance;
  }

  /**
   * Executes a tactical playbook by name, either from registered in-memory buttons or .ts files on disk.
   */
  public async executePlaybook(
    name: string,
    params: Record<string, any> = {},
    options: PlaybookRunOptions = {}
  ): Promise<PlaybookRunResult> {
    const cleanName = name.replace('.ts', '');
    const startTime = Date.now();
    const timeoutMs = options.timeoutMs ?? 15000;
    const autoRepair = options.autoRepair ?? true;

    logger.info('PLAYBOOK_RUNTIME', `▶️ Executing playbook [${cleanName}] (autoRepair=${autoRepair})`);

    // 1. Check if registered in PlaybookEngine button palette
    const registeredButtons = playbookEngine.listButtons();
    const isBuiltIn = registeredButtons.some((b) => b.name === cleanName);

    if (isBuiltIn) {
      try {
        const result = await playbookEngine.pressButton(cleanName, params);
        const elapsed = Date.now() - startTime;
        this.recordRun(cleanName, elapsed, true, 2800);
        return {
          success: true,
          playbookName: cleanName,
          elapsedMs: elapsed,
          tokensSaved: 2800,
          repaired: false,
          data: result,
        };
      } catch (err: any) {
        const elapsed = Date.now() - startTime;
        this.recordRun(cleanName, elapsed, false, 0);
        return {
          success: false,
          playbookName: cleanName,
          elapsedMs: elapsed,
          tokensSaved: 0,
          repaired: false,
          error: err.message,
        };
      }
    }

    // 1b. JSON playbooks (recorded from flows): portable, text-targeted, run through omni_web
    const jsonFile = this.findJsonPlaybook(cleanName);
    if (jsonFile) {
      return this.runJsonPlaybook(cleanName, jsonFile, params, startTime);
    }

    // 2. Check if exists on disk in .hyperion/learned_skills/playbooks/<name>.ts
    const filePath = path.join(this.playbooksDir, `${cleanName}.ts`);
    if (!fs.existsSync(filePath)) {
      return {
        success: false,
        playbookName: cleanName,
        elapsedMs: 0,
        tokensSaved: 0,
        repaired: false,
        error: `Playbook "${cleanName}" not found on disk or in registered buttons.`,
      };
    }

    let attemptResult: any;
    let didRepair = false;
    let patchId: string | undefined;

    try {
      attemptResult = await this.runWithTimeout(
        () => this.invokeFilePlaybook(filePath, params),
        timeoutMs
      );
    } catch (firstErr: any) {
      logger.warn('PLAYBOOK_RUNTIME', `⚠️ First execution failed for [${cleanName}]: ${firstErr.message}`);

      if (!autoRepair) {
        const elapsed = Date.now() - startTime;
        this.recordRun(cleanName, elapsed, false, 0);
        return {
          success: false,
          playbookName: cleanName,
          elapsedMs: elapsed,
          tokensSaved: 0,
          repaired: false,
          error: firstErr.message,
        };
      }

      // Trigger self-healing via DeltaRepairEngine
      logger.info('PLAYBOOK_RUNTIME', `🔧 Initiating self-healing Delta Repair for [${cleanName}]...`);
      const repairContext: RepairContext = {
        ...options.context,
        errorDetails: firstErr.message,
      };

      const proposal = await deltaRepairEngine.analyzeFailure(cleanName, firstErr, repairContext);
      if (proposal.canRepair) {
        const patchRes = await deltaRepairEngine.applyPatch(cleanName, proposal, options.operator || 'PlaybookRuntime');
        if (patchRes.success) {
          didRepair = true;
          patchId = patchRes.patchId;
          logger.info('PLAYBOOK_RUNTIME', `🔁 Retrying playbook [${cleanName}] post-hotpatch...`);

          try {
            // Re-invoke patched playbook
            attemptResult = await this.runWithTimeout(
              () => this.invokeFilePlaybook(filePath, params, true),
              timeoutMs
            );
          } catch (retryErr: any) {
            logger.error('PLAYBOOK_RUNTIME', `❌ Retried execution failed: ${retryErr.message}`);
            const elapsed = Date.now() - startTime;
            this.recordRun(cleanName, elapsed, false, 0);
            return {
              success: false,
              playbookName: cleanName,
              elapsedMs: elapsed,
              tokensSaved: 0,
              repaired: true,
              patchId,
              error: `Retry post-patch failed: ${retryErr.message}`,
            };
          }
        }
      } else {
        const elapsed = Date.now() - startTime;
        this.recordRun(cleanName, elapsed, false, 0);
        return {
          success: false,
          playbookName: cleanName,
          elapsedMs: elapsed,
          tokensSaved: 0,
          repaired: false,
          error: `Unrepairable: ${firstErr.message}`,
        };
      }
    }

    const elapsed = Date.now() - startTime;
    const tokensSaved = attemptResult?.tokensSaved || 3500;
    this.recordRun(cleanName, elapsed, true, tokensSaved);

    // Record token savings to ledger
    this.logTokenSavings(cleanName, tokensSaved, didRepair);

    // Emit event
    agentEventBus.emit('PLAYBOOK:EXECUTED', {
      playbook: cleanName,
      elapsedMs: elapsed,
      tokensSaved,
      repaired: didRepair,
      timestamp: Date.now(),
    });

    return {
      success: true,
      playbookName: cleanName,
      elapsedMs: elapsed,
      tokensSaved,
      repaired: didRepair,
      patchId,
      data: attemptResult,
    };
  }

  /** JSON playbooks live in .../playbooks/<surface>/<name>.json (older ones may sit at the root). */
  private findJsonPlaybook(name: string): string | null {
    const candidates = [path.join(this.playbooksDir, `${name}.json`)];
    try {
      for (const d of fs.readdirSync(this.playbooksDir, { withFileTypes: true })) {
        if (d.isDirectory()) candidates.push(path.join(this.playbooksDir, d.name, `${name}.json`));
      }
    } catch {
      // no playbooks yet
    }
    return candidates.find((c) => fs.existsSync(c)) || null;
  }

  private listJsonFiles(): string[] {
    const out: string[] = [];
    try {
      for (const d of fs.readdirSync(this.playbooksDir, { withFileTypes: true })) {
        if (d.isFile() && d.name.endsWith('.json')) out.push(path.join(this.playbooksDir, d.name));
        if (d.isDirectory()) {
          for (const f of fs.readdirSync(path.join(this.playbooksDir, d.name))) if (f.endsWith('.json')) out.push(path.join(this.playbooksDir, d.name, f));
        }
      }
    } catch {
      // no playbooks yet
    }
    return out;
  }

  private async runJsonPlaybook(name: string, file: string, params: Record<string, any>, startTime: number): Promise<PlaybookRunResult> {
    const def = JSON.parse(fs.readFileSync(file, 'utf8'));
    const fill = (text: string | undefined): string | undefined => {
      if (text === undefined) return undefined;
      return text.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key) => {
        if (params[key] === undefined) throw new Error(`Missing playbook parameter "${key}". Expected: ${Object.keys(def.parameters || {}).join(', ') || '(none)'}`);
        return String(params[key]);
      });
    };
    const { webAction } = await import('../browser/tools/WebActions.js');
    const report: Array<{ n: number; action: string; target?: string; changed?: boolean }> = [];
    try {
      for (let i = 0; i < def.steps.length; i++) {
        const st = def.steps[i];
        const r: any = await webAction({
          profile: params.profile || def.profile,
          action: st.action,
          target: fill(st.target),
          value: fill(st.value),
          submit: st.submit,
        });
        report.push({ n: i + 1, action: st.action, target: st.target, changed: r.changed });
      }
    } catch (err: any) {
      const elapsed = Date.now() - startTime;
      this.recordRun(name, elapsed, false, 0);
      return { success: false, playbookName: name, elapsedMs: elapsed, tokensSaved: 0, repaired: false, error: `Step ${report.length + 1} (${def.steps[report.length]?.action} ${def.steps[report.length]?.target || ''}) failed: ${err.message}`, data: { completed: report } };
    }
    const elapsed = Date.now() - startTime;
    const tokensSaved = def.steps.length * 800; // rough estimate of the exploratory tokens avoided
    this.recordRun(name, elapsed, true, tokensSaved);
    this.logTokenSavings(name, tokensSaved, false);
    try {
      def.runs = (def.runs || 0) + 1;
      def.lastRunAt = new Date().toISOString();
      fs.writeFileSync(file, JSON.stringify(def, null, 2));
    } catch {
      // the run succeeded even if the counter could not be saved
    }
    const unchanged = report.filter((r) => r.changed === false).length;
    return { success: true, playbookName: name, elapsedMs: elapsed, tokensSaved, repaired: false, data: { steps: report, ...(unchanged ? { warning: `${unchanged} step(s) changed nothing on the page` } : {}) } };
  }

  private async invokeFilePlaybook(filePath: string, params: Record<string, any>, cacheBust = false): Promise<any> {
    const normalizedPath = filePath.replace(/\\/g, '/');
    const importTarget = cacheBust ? `${normalizedPath}?ts=${Date.now()}` : normalizedPath;
    const module = await import(importTarget);
    const playbook = module.playbook || module.default;

    if (!playbook || typeof playbook.execute !== 'function') {
      throw new Error(`Invalid playbook format in ${filePath}. Missing "playbook.execute" export.`);
    }

    return await playbook.execute(params);
  }

  private runWithTimeout<T>(fn: () => Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Playbook step timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      fn()
        .then((res) => {
          clearTimeout(timer);
          resolve(res);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  private recordRun(name: string, elapsedMs: number, success: boolean, _tokensSaved: number) {
    const stats = this.executionStats.get(name) || { count: 0, totalMs: 0, successCount: 0, failCount: 0 };
    stats.count++;
    stats.totalMs += elapsedMs;
    if (success) stats.successCount++;
    else stats.failCount++;
    this.executionStats.set(name, stats);
  }

  private logTokenSavings(playbookName: string, tokensSaved: number, repaired: boolean) {
    try {
      const entry = {
        timestamp: Date.now(),
        playbook: playbookName,
        tokensSaved,
        repaired,
        type: 'PUSH_BUTTON_ZERO_TOKEN',
      };
      fs.appendFileSync(this.ledgerFile, JSON.stringify(entry) + '\n', 'utf8');
    } catch {}
  }

  /**
   * Lists all available playbooks from disk and built-ins.
   */
  public listPlaybooks(): PlaybookMetadata[] {
    const results: PlaybookMetadata[] = [];

    // Built-in buttons
    for (const b of playbookEngine.listButtons()) {
      const stats = this.executionStats.get(b.name);
      results.push({
        name: b.name,
        description: b.description,
        surface: b.surface,
        tokensSaved: 2800,
        filePath: 'builtin:memory',
        lastModified: Date.now(),
        executionCount: stats ? stats.count : 0,
      });
    }

    // JSON playbooks recorded from flows (memory of repetitive tasks, grouped per surface folder)
    for (const full of this.listJsonFiles()) {
      try {
        const def = JSON.parse(fs.readFileSync(full, 'utf8'));
        const name = path.basename(full, '.json');
        const stats = this.executionStats.get(name);
        results.push({ name, description: def.description || 'Recorded playbook', surface: def.surface || 'web', tokensSaved: (def.steps?.length || 1) * 800, filePath: full, lastModified: fs.statSync(full).mtimeMs, executionCount: (stats ? stats.count : 0) + (def.runs || 0) });
      } catch {
        // a corrupt playbook file must not hide the others
      }
    }

    // Disk playbooks
    if (fs.existsSync(this.playbooksDir)) {
      const files = fs.readdirSync(this.playbooksDir).filter((f) => f.endsWith('.ts') && !f.includes('.bak'));
      for (const file of files) {
        const fullPath = path.join(this.playbooksDir, file);
        const stat = fs.statSync(fullPath);
        const name = file.replace('.ts', '');
        const stats = this.executionStats.get(name);

        results.push({
          name,
          description: `Compiled autonomous playbook (${file})`,
          surface: 'trinity',
          tokensSaved: 3500,
          filePath: fullPath,
          lastModified: stat.mtimeMs,
          executionCount: stats ? stats.count : 0,
        });
      }
    }

    return results;
  }

  /**
   * Retrieves runtime metrics across all playbooks.
   */
  public getMetrics(): PlaybookMetrics {
    let totalExecutions = 0;
    let totalMs = 0;
    let totalTokens = 0;

    for (const [, s] of this.executionStats) {
      totalExecutions += s.count;
      totalMs += s.totalMs;
      totalTokens += s.successCount * 3200;
    }

    // Check ledger file for historical tokens
    if (fs.existsSync(this.ledgerFile)) {
      try {
        const lines = fs.readFileSync(this.ledgerFile, 'utf8').split('\n').filter(Boolean);
        for (const l of lines) {
          const entry = JSON.parse(l);
          if (entry.tokensSaved) totalTokens += entry.tokensSaved;
        }
      } catch {}
    }

    const repairs = deltaRepairEngine.getRepairHistory().filter((r) => r.success).length;

    return {
      totalPlaybooks: this.listPlaybooks().length,
      totalExecutions,
      totalTokensSaved: totalTokens,
      averageExecutionMs: totalExecutions > 0 ? Math.round(totalMs / totalExecutions) : 0,
      repairedExecutions: repairs,
    };
  }
}

export const playbookRuntime = PlaybookRuntime.getInstance();
