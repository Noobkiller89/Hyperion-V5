import { describe, it, expect } from 'vitest';
import { artemisRunner } from '../src/mobile/ArtemisRunner.js';

describe('🏃 ArtemisRunner — Dual Execution Engine (Flash & Pro) Suite (Phase 6)', () => {
  it('TEST-6.7: honestly reports failure when every Flash action fails (no real device)', async () => {
    // No live device in this test environment — every xiaomiBypassEngine
    // call genuinely fails, so runFlashTask must not report success/passed
    // checkpoints for actions that never actually landed.
    const result = await artemisRunner.runFlashTask(
      'Open notifications and click top action',
      [
        { type: 'click', x: 500, y: 500 },
        { type: 'type', text: 'Banco Guayaquil' },
        { type: 'key' },
      ],
      'mock_device_serial'
    );

    expect(result.mode).toBe('FLASH');
    expect(result.success).toBe(false);
    expect(result.stepsExecuted).toBe(3);
    expect(result.checkpointsPassed).toBe(0);
    expect(result.incidentsEncountered).toBe(3);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('TEST-6.8: should execute ARTEMIS Pro task and handle verification checkpoints gracefully', async () => {
    const result = await artemisRunner.runProTask(
      'Verify Bank Login Screen',
      [
        { name: 'Check Title', verifyCondition: { text: 'Login' } },
        { name: 'Check Password Field', verifyCondition: { resourceId: 'com.bank:id/password' } },
      ],
      'mock_device_serial'
    );

    expect(result.mode).toBe('PRO');
    expect(result.stepsExecuted).toBe(2);
    expect(typeof result.checkpointsPassed).toBe('number');
    expect(typeof result.incidentsEncountered).toBe('number');
  });
});
