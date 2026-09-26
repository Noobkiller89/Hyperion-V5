import path from 'node:path';

/**
 * Where Hyperion keeps what it learns (playbooks, telemetry). Defaults to <cwd>/.hyperion, but
 * HYPERION_STATE_DIR relocates it — the test suite points it at a temp folder so tests can never
 * write fake executions or token savings into a real user's data.
 */
export function stateRoot(): string {
  return process.env.HYPERION_STATE_DIR ? path.resolve(process.env.HYPERION_STATE_DIR) : path.resolve(process.cwd(), '.hyperion');
}

export const learnedDir = (...parts: string[]): string => path.join(stateRoot(), 'learned_skills', ...parts);

/** Any path under the state root (vault, flows, shots, profiles...). Honors HYPERION_STATE_DIR like everything else here. */
export const statePath = (...parts: string[]): string => path.join(stateRoot(), ...parts);
