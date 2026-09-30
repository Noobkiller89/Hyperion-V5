/**
 * 🧹 ProcessRegistry.ts
 * ============================================================================
 * Every child process Hyperion spawns detached and does NOT want to outlive
 * it — the two Desktop Bridge Python servers, the headless "Virtual Chrome"
 * AI sandbox, interactive terminal sessions, persistent REPLs — had no
 * tracking at all except the Desktop Bridge servers, which carried their own
 * private copy of this same logic. Windows has no process-group signal
 * propagation: a spawned child keeps running after this process exits unless
 * something explicitly kills it. This is the one place that does that, for
 * every spawn site, on every exit path this process itself can see
 * (SIGINT/SIGTERM/SIGHUP, a normal exit). It also exposes killAll() directly
 * so the dashboard's explicit "close Hyperion" action can run it proactively
 * before this process exits — which matters because a hard kill of THIS
 * process (Task Manager, `Stop-Process -Force`) skips every signal handler,
 * in-process or not, so the only way to guarantee cleanup on that path is to
 * have already run it before the kill lands.
 *
 * Deliberately excluded: AgentProfiles' Chrome windows. Those are meant to
 * survive a Hyperion restart (that is the whole point of a persistent,
 * dedicated profile) and are never registered here.
 * ============================================================================
 */
import { execFileSync } from 'node:child_process';
import { logger } from './Logger.js';

class ProcessRegistry {
  private static instance: ProcessRegistry;
  private pids = new Map<number, string>();
  private handlersInstalled = false;

  public static getInstance(): ProcessRegistry {
    if (!ProcessRegistry.instance) ProcessRegistry.instance = new ProcessRegistry();
    return ProcessRegistry.instance;
  }

  public track(pid: number | undefined, label: string): void {
    if (!pid) return;
    this.pids.set(pid, label);
    this.installHandlers();
  }

  /** Call when a tracked process ends on its own (session closed normally) so shutdown does not try to kill an already-gone or, worse, a reused PID. */
  public untrack(pid: number | undefined): void {
    if (pid) this.pids.delete(pid);
  }

  private installHandlers(): void {
    if (this.handlersInstalled) return;
    this.handlersInstalled = true;
    process.on('exit', () => this.killAll());
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
      process.on(sig, () => {
        this.killAll();
        process.exit(0);
      });
    }
  }

  /** Force-stops every tracked child, and its own children (/T), so a shell wrapper does not leave its grandchild behind. */
  public killAll(): void {
    for (const [pid, label] of this.pids) {
      try {
        if (process.platform === 'win32') {
          execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
        } else {
          process.kill(pid);
        }
        logger.info('PROCESS_REGISTRY', `Stopped ${label} (pid ${pid})`);
      } catch {
        // already gone — fine
      }
    }
    this.pids.clear();
  }

  public list(): { pid: number; label: string }[] {
    return [...this.pids.entries()].map(([pid, label]) => ({ pid, label }));
  }
}

export const processRegistry = ProcessRegistry.getInstance();
