import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./tests/_setup/globalSetup.ts'],
    // Tests must never write into the real .hyperion state (fake playbook runs inflated the token metrics).
    env: { HYPERION_STATE_DIR: path.join(os.tmpdir(), 'hyperion-vitest-state') },
    // The private pack's tests only run where the pack exists (never in a public clone).
    exclude: ['node_modules/**', 'dist/**', '.hyperion/**', '**/*Archive*/**', 'docs-personal/**', ...(fs.existsSync('src/personal') ? [] : ['tests/personal/**'])],
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
