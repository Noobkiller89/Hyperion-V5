/**
 * 🧼 ProcessJanitorExecutor.ts
 * ============================================================================
 * Desktop Executor (Level 3 Tactical Layer).
 * Sanitizes terminal ANSI codes, reaps zombie processes, truncates buffers.
 * Implements ITacticalExecutor.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { processJanitorEngine, JanitorReport } from '../../../engines/ProcessJanitorEngine.js';
import { logger } from '../../../core/Logger.js';

export class ProcessJanitorExecutor implements ITacticalExecutor {
  public readonly id = 'ProcessJanitorExecutor';
  public readonly domain = 'desktop' as const;
  public readonly description = 'Reaps zombie background processes, cleans terminal buffers, and strips ANSI artifacts';
  public readonly capabilities = ['clean_processes', 'sanitize_ansi', 'run_maintenance'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'clean_processes' || action === 'run_maintenance') {
        const report = await this.cleanZombiesAndBuffers();
        return {
          success: true,
          data: report,
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'sanitize_ansi') {
        const clean = this.sanitizeAnsi(params.text || '');
        return {
          success: true,
          data: { cleanText: clean },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for ProcessJanitorExecutor`,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async validate(_context: ExecutionContext): Promise<boolean> {
    return true;
  }

  // Domain-specific convenience methods
  public sanitizeAnsi(text: string): string {
    return processJanitorEngine.sanitizeOutput(text);
  }

  public async cleanZombiesAndBuffers(): Promise<JanitorReport> {
    logger.info('EXECUTOR:JANITOR', 'Executing system hygiene, buffer truncation and zombie hunting');
    return processJanitorEngine.runMaintenance();
  }
}

export const processJanitorExecutor = new ProcessJanitorExecutor();
