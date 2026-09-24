import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { visualDiff, hammingDistance } from '../src/vision/VisualDiff.js';

const gradient = (w: number, h: number, invert = false) => {
  const px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.round((x / (w - 1)) * 255);
      const c = invert ? 255 - v : v;
      const i = (y * w + x) * 3;
      px[i] = px[i + 1] = px[i + 2] = c;
    }
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
};

describe('visualDiff (perceptual hash)', () => {
  it('reports identical images as unchanged', async () => {
    const a = await gradient(200, 100);
    const r = await visualDiff(a, a);
    expect(r.distance).toBe(0);
    expect(r.changed).toBe(false);
    expect(r.similarityPercent).toBe(100);
  });

  it('treats the same picture at another resolution as unchanged', async () => {
    const r = await visualDiff(await gradient(200, 100), await gradient(1000, 500));
    expect(r.changed).toBe(false);
  });

  it('detects a really different screen', async () => {
    const r = await visualDiff(await gradient(200, 100), await gradient(200, 100, true));
    expect(r.changed).toBe(true);
    expect(r.distance).toBeGreaterThan(30);
  });

  it('accepts base64 with a data: prefix', async () => {
    const b64 = (await gradient(50, 50)).toString('base64');
    const r = await visualDiff(`data:image/png;base64,${b64}`, b64);
    expect(r.distance).toBe(0);
  });

  it('hammingDistance counts differing bits', () => {
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hammingDistance('00000000000000ff', '0000000000000000')).toBe(8);
  });
});
