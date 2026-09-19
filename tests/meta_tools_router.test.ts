import { describe, it, expect } from 'vitest';
import { surfaceRouter } from '../src/core/SurfaceRouter.js';
import { crossSurfacePipeline } from '../src/core/CrossSurfacePipeline.js';
import { playbookSynthesizer } from '../src/core/PlaybookSynthesizer.js';
import { b2bEnterpriseEngine } from '../src/enterprise/B2bEnterpriseEngine.js';

describe('Omni-Surface Meta-Routing & Synthesizer Suite', () => {
  it('should intelligently route clicks based on target heuristics', async () => {
    // 1. Coordinate object -> desktop
    const resDesktop = await surfaceRouter.routeClick({ x: 500, y: 500 });
    expect(resDesktop.surface).toBe('desktop');
    expect(resDesktop.targetType).toBe('coordinate');

    // 2. Comma separated string -> desktop
    const resCoords = await surfaceRouter.routeClick('600,400');
    expect(resCoords.surface).toBe('desktop');

    // 3. Android resource id -> mobile
    const resMobile = await surfaceRouter.routeClick('com.example.app:id/submit_btn');
    expect(resMobile.surface).toBe('mobile');
    expect(resMobile.targetType).toBe('android_id');
  });

  it('should compile an AST trace into an executable TypeScript playbook and ledger', async () => {
    const playbookName = 'test_auto_workflow';
    const trace = [
      { type: 'navigate', value: 'https://example.com' },
      { type: 'click', surface: 'web', target: 5 },
      { type: 'type', surface: 'web', text: 'Auto test prompt' },
    ];

    const result = await playbookSynthesizer.compilePlaybook({
      name: playbookName,
      steps: trace as any,
      surface: 'trinity',
    });
    expect(result.success).toBe(true);
    expect(result.name).toBe(playbookName);
    expect(result.filePath).toContain('test_auto_workflow.ts');
    expect(result.tokensSavedPerRun).toBeGreaterThan(0);

    const list = playbookSynthesizer.listPlaybooks();
    expect(list.some((p) => p.name === playbookName)).toBe(true);
  });

  it('should strictly audit Star TSP100 receipt printing specifications', () => {
    // Compliant receipt (72mm x Receipt, continuous roll)
    const valid = b2bEnterpriseEngine.auditThermalReceiptSpecs({
      paperSize: '72mm x Receipt',
      cutFeed: '12mm',
      ruc: '1791845986001',
      isSingleJob: true,
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors.length).toBe(0);

    // Non-compliant receipt (72mm x 200mm, 2 print calls)
    const invalid = b2bEnterpriseEngine.auditThermalReceiptSpecs({
      paperSize: '72mm x 200mm',
      cutFeed: '2mm',
      ruc: '9999999999001',
      isSingleJob: false,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);
  });
});
