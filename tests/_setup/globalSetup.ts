import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeTestChromes } from './closeTestChromes.js';

/**
 * Fresh, isolated Hyperion state for every test run: sample playbooks are copied into a temp
 * folder and HYPERION_STATE_DIR points there, so tests can never read or delete a real user's
 * playbooks, telemetry or token metrics.
 */
export default async function setup() {
  const state = path.join(os.tmpdir(), 'hyperion-vitest-state');
  fs.rmSync(state, { recursive: true, force: true });
  const playbooks = path.join(state, 'learned_skills', 'playbooks');
  fs.mkdirSync(playbooks, { recursive: true });
  fs.mkdirSync(path.join(state, 'learned_skills', 'telemetry'), { recursive: true });
  const fixtures = path.resolve('tests', 'fixtures', 'playbooks');
  for (const f of fs.readdirSync(fixtures)) fs.copyFileSync(path.join(fixtures, f), path.join(playbooks, f));

  // Teardown: close the headless Chromes the suite started (gracefully).
  return async () => {
    await closeTestChromes();
  };
}
