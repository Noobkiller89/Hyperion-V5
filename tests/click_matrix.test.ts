import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { ClickMatrix, drawGrid, gridFor } from '../src/vision/ClickMatrix.js';
import { lightenImage } from '../src/vision/LightImage.js';

describe('ClickMatrix', () => {
  it('maps a cell of a shrunk screenshot back to real screen pixels', () => {
    const m = new ClickMatrix();
    // 1920x1080 desktop shown as 512x288.
    const f = m.register({ surface: 'desktop', image: { width: 512, height: 288 }, source: { x: 0, y: 0, width: 1920, height: 1080 } });
    expect(f.cols).toBe(14);
    expect(f.rows).toBe(8);
    // A1 centre = half a cell from the corner.
    const a1 = m.resolve(f, 'A1');
    expect(a1.x).toBe(Math.round((1920 / 14) / 2));
    expect(a1.y).toBe(Math.round((1080 / 8) / 2));
    // Last cell is inside the screen.
    const last = m.resolve(f, 'N8');
    expect(last.x).toBeLessThan(1920);
    expect(last.y).toBeLessThan(1080);
    expect(last.x).toBeGreaterThan(1920 - 1920 / 14);
  });

  it('sub-cells follow phone-keypad order (1 top-left, 5 centre, 9 bottom-right)', () => {
    const m = new ClickMatrix();
    const f = m.register({ surface: 'mobile', image: { width: 300, height: 300 }, source: { x: 0, y: 0, width: 900, height: 900 } });
    // 300/36 -> 8 cells of 37.5 image px = 112.5 screen px.
    const c = m.resolve(f, 'B2');
    const c1 = m.resolve(f, 'B2.1');
    const c5 = m.resolve(f, 'B2.5');
    const c9 = m.resolve(f, 'b2.9'); // case-insensitive
    expect(c5).toMatchObject({ x: c.x, y: c.y });
    expect(c1.x).toBeLessThan(c.x);
    expect(c1.y).toBeLessThan(c.y);
    expect(c9.x).toBeGreaterThan(c.x);
    expect(c9.y).toBeGreaterThan(c.y);
  });

  it('maps an image pixel through a zoomed crop with an offset', () => {
    const m = new ClickMatrix();
    // A 400x200 area at (1000,500) of the screen, shown at 384x192.
    const f = m.register({ surface: 'desktop', image: { width: 384, height: 192 }, source: { x: 1000, y: 500, width: 400, height: 200 } });
    expect(m.resolve(f, '0,0')).toMatchObject({ x: 1000, y: 500 });
    expect(m.resolve(f, '192,96')).toMatchObject({ x: 1200, y: 600 });
  });

  it('keeps the latest frame per surface and resolves by frame id', () => {
    const m = new ClickMatrix();
    const web1 = m.register({ surface: 'web', image: { width: 100, height: 100 }, source: { x: 0, y: 0, width: 100, height: 100 }, target: { port: 9222 } });
    const web2 = m.register({ surface: 'web', image: { width: 100, height: 100 }, source: { x: 0, y: 0, width: 200, height: 200 }, target: { port: 9333 } });
    expect(m.pick('web').id).toBe(web2.id);
    expect(m.pick('chrome').id).toBe(web2.id);
    expect(m.pick(undefined, web1.id).target?.port).toBe(9222);
    expect(() => m.pick('mobile')).toThrow(/No omni_shot of the mobile surface/);
    expect(() => m.pick('web', 'nope')).toThrow(/Unknown frame/);
  });

  it('rejects cells and pixels outside the grid instead of clicking somewhere else', () => {
    const m = new ClickMatrix();
    const f = m.register({ surface: 'web', image: { width: 512, height: 288 }, source: { x: 0, y: 0, width: 1280, height: 720 } });
    expect(() => m.resolve(f, 'Z1')).toThrow(/outside the grid/);
    expect(() => m.resolve(f, 'A99')).toThrow(/outside the grid/);
    expect(() => m.resolve(f, '600,10')).toThrow(/outside/);
    expect(() => m.resolve(f, 'click the button')).toThrow(/not a cell/);
  });

  it('grid size scales with the image', () => {
    expect(gridFor(512, 288)).toEqual({ cols: 14, rows: 8 });
    expect(gridFor(288, 512)).toEqual({ cols: 8, rows: 14 });
    expect(gridFor(40, 40)).toEqual({ cols: 2, rows: 2 });
  });

  it('draws the grid without changing the image size', async () => {
    const img = await sharp({ create: { width: 512, height: 288, channels: 3, background: '#336' } }).jpeg().toBuffer();
    const out = await drawGrid(img, 14, 8);
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([512, 288]);
    expect(out.equals(img)).toBe(false);
  });

  it('LightImage reports the exact crop so shots can be mapped back', async () => {
    const img = await sharp({ create: { width: 1920, height: 1080, channels: 3, background: '#fff' } }).png().toBuffer();
    const shot = await lightenImage(img, { label: 'test', region: { x: 100, y: 50, width: 800, height: 400 }, grid: true });
    expect(shot.geometry).toEqual({
      image: { width: 384, height: 192 },
      crop: { x: 100, y: 50, width: 800, height: 400 },
      sourceSize: { width: 1920, height: 1080 },
    });
  });
});
