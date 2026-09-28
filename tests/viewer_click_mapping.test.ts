import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import sharp from 'sharp';
import axios from 'axios';
import { missionControlServer } from '../src/ui/MissionControlServer.js';
import { framebufferStreamer } from '../src/ui/services/FramebufferStreamer.js';
import { artemisSuperpowers } from '../src/mobile/ArtemisSuperpowers.js';
import { chromeLauncher } from '../src/browser/ChromeLauncher.js';

/**
 * The live viewer used to turn a click into coordinates with a hard-coded 1920x1080 / 1080x2400 /
 * 1280x720 and normalised against the whole card, ignoring the empty bands object-fit: contain
 * leaves around a portrait phone screen. Now it sends 0..1 of the picture and the server converts
 * it with the surface's real size.
 */
let port: number;
const api = () =>
  axios.create({ baseURL: `http://127.0.0.1:${port}`, headers: { 'X-Hyperion-Token': missionControlServer.getAccessToken() }, validateStatus: () => true });

beforeAll(async () => {
  port = await new Promise<number>((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(p));
    });
  });
  port = await missionControlServer.start(port);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await missionControlServer.stop();
});

describe('Live viewer clicks', () => {
  it('converts a 0..1 click with the real size of the phone screen', async () => {
    vi.spyOn(framebufferStreamer, 'lastSize').mockReturnValue({ width: 1080, height: 2340 });
    const tap = vi.spyOn(artemisSuperpowers, 'click').mockResolvedValue(true);
    const res = await api().post('/api/stream/click', { surface: 'mobile', nx: 0.5, ny: 0.25 });
    expect(res.status).toBe(200);
    expect(tap).toHaveBeenCalledWith({ coordinates: { x: 540, y: 585 } });
  });

  it('rejects out-of-range normalised clicks', async () => {
    const res = await api().post('/api/stream/click', { surface: 'mobile', nx: 1.5, ny: 0.2 });
    expect(res.status).toBe(400);
  });
});

function findChromium(): string | null {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const found = chromeLauncher.findChromeBinary();
  if (found) return found;
  // Playwright's bundled Chromium (Linux containers); on other systems that path is not a usable binary.
  const pw = '/opt/pw-browsers';
  if (process.platform !== 'linux') return null;
  if (!fs.existsSync(pw)) return null;
  for (const d of fs.readdirSync(pw).filter((n) => /^chromium-\d+$/.test(n))) {
    const bin = path.join(pw, d, 'chrome-linux', 'chrome');
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}
const chromium = findChromium();

describe.skipIf(!chromium)('Live viewer in a real browser', () => {
  it('maps the click to the picture, not to the empty bands around a portrait screen', async () => {
    const { chromium: pw } = await import('playwright');
    const browser = await pw.launch({ executablePath: chromium!, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
    try {
      const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
      const sent: any[] = [];
      await page.route('**/api/stream/click', async (route) => {
        sent.push(JSON.parse(route.request().postData() || '{}'));
        await route.fulfill({ json: { success: true, x: 0, y: 0 } });
      });
      await page.goto(`http://127.0.0.1:${port}/`);
      // A 1080x2340 phone screenshot in the mobile card.
      const png = await sharp({ create: { width: 1080, height: 2340, channels: 3, background: '#0a0' } }).png().toBuffer();
      await page.evaluate(async (src) => {
        const img = document.getElementById('img-mobile') as HTMLImageElement;
        img.closest('[style*="display: none"]')?.removeAttribute('style');
        await new Promise((r) => { img.onload = r; img.src = src; });
      }, `data:image/png;base64,${png.toString('base64')}`);

      const geo = await page.evaluate(() => {
        const img = document.getElementById('img-mobile') as HTMLImageElement;
        const box = img.getBoundingClientRect();
        const s = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
        const w = img.naturalWidth * s;
        const h = img.naturalHeight * s;
        return { left: box.left + (box.width - w) / 2, top: box.top + (box.height - h) / 2, w, h, boxLeft: box.left, boxTop: box.top, boxH: box.height };
      });
      expect(geo.w, 'a portrait screen leaves side bands in the card').toBeGreaterThan(0);

      // Click at 50% x 25% of the PICTURE.
      await page.mouse.click(geo.left + geo.w * 0.5, geo.top + geo.h * 0.25);
      // Click on the empty band to the left of the picture: nothing must be sent.
      if (geo.left - geo.boxLeft > 4) await page.mouse.click(geo.boxLeft + 2, geo.top + geo.h / 2);
      await page.waitForTimeout(300);

      expect(sent).toHaveLength(1);
      expect(sent[0].surface).toBe('mobile');
      expect(sent[0].nx).toBeCloseTo(0.5, 2);
      expect(sent[0].ny).toBeCloseTo(0.25, 2);
      expect(sent[0].x).toBeUndefined();
    } finally {
      await browser.close();
    }
  }, 60000);
});
