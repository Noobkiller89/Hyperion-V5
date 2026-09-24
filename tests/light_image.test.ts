import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { lightenImage, approxTokens } from '../src/vision/LightImage.js';

let tmp: string;
let cwd: string;
beforeEach(() => {
  cwd = process.cwd();
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-img-'));
  process.chdir(tmp);
});
afterEach(() => {
  process.chdir(cwd);
  fs.rmSync(tmp, { recursive: true, force: true });
});

const blank = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: '#336699' } }).png().toBuffer();

describe('lightenImage (same logic for browser, desktop and ADB)', () => {
  it('shrinks a desktop screen to 512px and reports a small token cost', async () => {
    const r = await lightenImage(await blank(1920, 1080), { label: 'desktop' });
    expect(r.size).toBe('512x288');
    expect(r.approx_tokens).toBeLessThan(250);
    expect(approxTokens(1920, 1080)).toBeGreaterThan(2500);
    expect(fs.existsSync(r.file)).toBe(true);
  });

  it('handles a portrait phone screen (ADB) keeping the aspect ratio', async () => {
    const r = await lightenImage(await blank(1080, 2400), { label: 'mobile' });
    expect(r.size).toBe('230x512');
    expect(r.source).toBe('1080x2400');
  });

  it('crops a region at readable size instead of shrinking the whole screen', async () => {
    const r = await lightenImage(await blank(1920, 1080), { label: 'crop', region: { x: 100, y: 100, width: 300, height: 200 } });
    expect(r.size).toBe('300x200');
    expect(r.approx_tokens).toBeLessThan(100);
  });

  it('rejects a region outside the image', async () => {
    await expect(lightenImage(await blank(100, 100), { label: 'x', region: { x: 500, y: 500, width: 10, height: 10 } })).rejects.toThrow(/outside/);
  });
});
