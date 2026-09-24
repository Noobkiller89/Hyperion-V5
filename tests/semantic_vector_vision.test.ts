import { pythonDesktopReady, insideGitCheckout } from './_helpers/environment.js';
import { describe, it, expect, beforeEach } from 'vitest';
import { SvgWireframeGenerator } from '../src/vision/SvgWireframeGenerator.js';
import { FoveatedVisionPipeline } from '../src/vision/FoveatedVisionPipeline.js';
import { SemanticVectorVisionEngine } from '../src/vision/SemanticVectorVisionEngine.js';
import { SurfaceRouter } from '../src/core/SurfaceRouter.js';
import { VectorElement, RoIBoundingBox } from '../src/vision/types/VectorVisionTypes.js';
import sharp from 'sharp';

describe('Pilar 6: Semantic Vector Vision & Foveated Vision Pipeline (SOM-V)', () => {
  const sampleElements: VectorElement[] = [
    {
      id: 1,
      sid: 1,
      role: 'button',
      text: 'Confirmar Asiento Contable',
      color: '#10B981',
      interactive: true,
      bbox: { x: 100, y: 150, width: 220, height: 44 },
      normalizedBbox: {
        u: 100 / 1920,
        v: 150 / 1080,
        uw: 220 / 1920,
        vh: 44 / 1080,
      },
      surface: 'web',
    },
    {
      id: 2,
      sid: 2,
      role: 'input',
      text: '$1,250.75 USD',
      color: '#3B82F6',
      interactive: true,
      bbox: { x: 100, y: 80, width: 300, height: 40 },
      normalizedBbox: {
        u: 100 / 1920,
        v: 80 / 1080,
        uw: 300 / 1920,
        vh: 40 / 1080,
      },
      surface: 'web',
    },
    {
      id: 3,
      sid: 3,
      role: 'text',
      text: 'Cuenta: 11010105 PETTY CASH QUITO',
      color: '#6B7280',
      interactive: false,
      bbox: { x: 100, y: 40, width: 400, height: 30 },
      normalizedBbox: {
        u: 100 / 1920,
        v: 40 / 1080,
        uw: 400 / 1920,
        vh: 30 / 1080,
      },
      surface: 'web',
    },
  ];

  describe('TEST-4.11: SvgWireframeGenerator', () => {
    it('generates well-formed SVG wireframes with native <text> nodes and [sid] badges', () => {
      const generator = SvgWireframeGenerator.getInstance();
      const result = generator.generate(sampleElements, 1920, 1080);

      expect(result.svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
      expect(result.svg).toContain('viewBox="0 0 1920 1080"');
      expect(result.svg).toContain('Confirmar Asiento Contable');
      expect(result.svg).toContain('11010105 PETTY CASH QUITO');
      expect(result.svg).toContain('[1]');
      expect(result.svg).toContain('[2]');
      expect(result.svg).toContain('[3]');
      expect(result.elementCount).toBe(3);
      expect(result.sizeBytes).toBeGreaterThan(0);
      expect(result.sizeBytes).toBeLessThan(18 * 1024); // Sub-18KB ultra-lightweight
    });

    it('sanitizes XML entities preventing XSS or parse breakage', () => {
      const generator = SvgWireframeGenerator.getInstance();
      const hostileElements: VectorElement[] = [
        {
          id: 99,
          sid: 99,
          role: 'banner',
          text: '<script>alert("hack")</script> & "quotes" & \'single\'',
          color: '#EF4444',
          interactive: false,
          bbox: { x: 10, y: 10, width: 200, height: 50 },
          normalizedBbox: { u: 0.01, v: 0.01, uw: 0.2, vh: 0.05 },
          surface: 'web',
        },
      ];

      const result = generator.generate(hostileElements, 1000, 600);

      expect(result.svg).not.toContain('<script>');
      expect(result.svg).toContain('&lt;script&gt;');
      expect(result.svg).toContain('&amp; &quot;quotes&quot;');
    });
  });

  describe('TEST-4.12: FoveatedVisionPipeline', () => {
    let testImageBuffer: Buffer;

    beforeEach(async () => {
      testImageBuffer = await sharp({
        create: {
          width: 1000,
          height: 800,
          channels: 4,
          background: { r: 15, g: 23, b: 42, alpha: 1 },
        },
      })
        .composite([
          {
            input: Buffer.from(
              '<svg><rect x="100" y="100" width="200" height="100" fill="#10B981"/></svg>'
            ),
            top: 100,
            left: 100,
          },
        ])
        .png()
        .toBuffer();
    });

    it('generates a 512px Macro-Overview thumbnail with significant compression', async () => {
      const pipeline = FoveatedVisionPipeline.getInstance();
      const macro = await pipeline.generateMacroOverview(testImageBuffer, 512);

      expect(macro.width).toBe(512);
      expect(macro.height).toBe(Math.round((800 / 1000) * 512));
      expect(macro.base64).toBeDefined();
    });

    it('extracts a lossless 1:1 Micro-Crop RoI bounding box', async () => {
      const pipeline = FoveatedVisionPipeline.getInstance();
      const roi: RoIBoundingBox = {
        x: 100,
        y: 100,
        width: 200,
        height: 100,
      };

      const micro = await pipeline.extractMicroCrop(testImageBuffer, roi, 5);

      expect(micro.width).toBeGreaterThanOrEqual(200);
      expect(micro.height).toBeGreaterThanOrEqual(100);
      expect(micro.base64).toBeDefined();
    });
  });

  describe('TEST-4.13: SemanticVectorVisionEngine', () => {
    it('reports a tokenSavingsPercent in the documented [10,95] clamp range', async () => {
      // NOTE: tokenSavingsPercent is computed from a fixed formula
      // (rawTokens=1500 constant; vectorTokens from element count), not a
      // real measured before/after LLM token count — this test only
      // verifies the formula's arithmetic behaves as documented, it is NOT
      // a claim that the percentage reflects genuine token savings. See
      // _docs/PLAN_DE_REMEDIACION_FASES.md FASE R7 for the honesty gap.
      const engine = SemanticVectorVisionEngine.getInstance();
      const snapshot = await engine.captureVectorized('web');

      expect(snapshot).toBeDefined();
      expect(snapshot.surface).toBe('web');
      expect(Array.isArray(snapshot.elements)).toBe(true);
      expect(snapshot.tokenSavingsPercent).toBeGreaterThanOrEqual(10);
      expect(snapshot.tokenSavingsPercent).toBeLessThanOrEqual(95);
    });

    it('exports an SVG wireframe from the active surface', async () => {
      const engine = SemanticVectorVisionEngine.getInstance();
      const svgResult = await engine.exportSvg('web');

      expect(svgResult).toBeDefined();
      expect(svgResult.svg).toContain('<svg');
      expect(svgResult.sizeBytes).toBeGreaterThan(0);
    });

    it.skipIf(!pythonDesktopReady)('captures vectorized snapshots for desktop and mobile surfaces', async () => {
      const engine = SemanticVectorVisionEngine.getInstance();

      const desktopSnapshot = await engine.captureVectorized('desktop');
      expect(desktopSnapshot).toBeDefined();
      expect(desktopSnapshot.surface).toBe('desktop');
      expect(desktopSnapshot.tokenSavingsPercent).toBeGreaterThanOrEqual(70);

      const mobileSnapshot = await engine.captureVectorized('mobile');
      expect(mobileSnapshot).toBeDefined();
      expect(mobileSnapshot.surface).toBe('mobile');
      expect(mobileSnapshot.tokenSavingsPercent).toBeGreaterThanOrEqual(70);
    });

    it.skipIf(!pythonDesktopReady)('routes unified vision requests through SurfaceRouter with SOM-V formats', async () => {
      const router = SurfaceRouter.getInstance();

      const vectorRes = await router.routeSee('desktop', { format: 'vector' });
      expect(vectorRes.surface).toBe('desktop');
      expect(vectorRes.vectorSnapshot).toBeDefined();
      expect(vectorRes.vectorSnapshot.elements).toBeDefined();

      const svgRes = await router.routeSee('web', { format: 'svg' });
      expect(svgRes.surface).toBe('web');
      expect(svgRes.svgWireframe).toBeDefined();
      expect(svgRes.svgWireframe.svg).toContain('<svg');
    });
  });
});
