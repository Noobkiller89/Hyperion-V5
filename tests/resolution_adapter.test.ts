import { describe, it, expect } from 'vitest';
import { ScreenResolutionAdapter } from '../src/desktop/ScreenResolutionAdapter.js';

describe('ScreenResolutionAdapter', () => {
  const adapter1080p = new ScreenResolutionAdapter({ width: 1920, height: 1080 });

  it('should normalize coordinates to 0..1 range accurately', () => {
    const center = adapter1080p.normalizePoint({ x: 960, y: 540 });
    expect(center.u).toBe(0.5);
    expect(center.v).toBe(0.5);

    const topLeft = adapter1080p.normalizePoint({ x: 0, y: 0 });
    expect(topLeft.u).toBe(0.0);
    expect(topLeft.v).toBe(0.0);

    const bottomRight = adapter1080p.normalizePoint({ x: 1920, y: 1080 });
    expect(bottomRight.u).toBe(1.0);
    expect(bottomRight.v).toBe(1.0);
  });

  it('should denormalize 0..1 coordinates to physical screen pixels', () => {
    const pixel = adapter1080p.denormalizePoint({ u: 0.5, v: 0.5 });
    expect(pixel.x).toBe(960);
    expect(pixel.y).toBe(540);
  });

  it('should project normalized coordinates seamlessly across 4K resolution', () => {
    const adapter4K = new ScreenResolutionAdapter({ width: 3840, height: 2160 });
    const pixel4K = adapter4K.denormalizePoint({ u: 0.5, v: 0.5 });
    expect(pixel4K.x).toBe(1920);
    expect(pixel4K.y).toBe(1080);
  });

  it('should normalize and denormalize bounding boxes (Rect)', () => {
    const originalRect = { x: 100, y: 200, width: 400, height: 300 };
    const normRect = adapter1080p.normalizeRect(originalRect);

    expect(normRect.u).toBeCloseTo(100 / 1920, 3);
    expect(normRect.v).toBeCloseTo(200 / 1080, 3);
    expect(normRect.relWidth).toBeCloseTo(400 / 1920, 3);
    expect(normRect.relHeight).toBeCloseTo(300 / 1080, 3);

    const restoredRect = adapter1080p.denormalizeRect(normRect);
    expect(restoredRect.x).toBe(100);
    expect(restoredRect.y).toBe(200);
    expect(restoredRect.width).toBe(400);
    expect(restoredRect.height).toBe(300);
  });

  it('should handle Ultrawide 21:9 and 32:9 aspect ratios correctly', () => {
    const ultrawide = new ScreenResolutionAdapter({ width: 3440, height: 1440 });
    expect(ultrawide.getDimensions().aspectRatio).toBe('21:9');

    const superUltrawide = new ScreenResolutionAdapter({ width: 5120, height: 1440 });
    expect(superUltrawide.getDimensions().aspectRatio).toBe('32:9');
  });

  it('should translate coordinates directly between resolutions', () => {
    const sourceDim = { width: 1280, height: 720 };
    const targetDim = { width: 1920, height: 1080 };

    const mapped = ScreenResolutionAdapter.mapBetweenResolutions(
      { x: 640, y: 360 }, // center of 720p
      sourceDim,
      targetDim
    );

    expect(mapped.x).toBe(960);
    expect(mapped.y).toBe(540);
  });
});
