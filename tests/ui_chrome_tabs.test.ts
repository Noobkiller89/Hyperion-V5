import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { missionControlServer } from '../src/ui/MissionControlServer.js';
import { chromeLauncher } from '../src/browser/ChromeLauncher.js';

/**
 * The CDP card's tab selector was rebuilt every 4 s, which threw away the user's choice: pick a
 * tab, take more than 4 s to press the button, and the FIRST tab was sent instead.
 */
function findChromium(): string | null {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const found = chromeLauncher.findChromeBinary();
  if (found) return found;
  // Playwright's bundled Chromium (Linux containers); on other systems that path is not a usable binary.
  const pw = '/opt/pw-browsers';
  if (process.platform !== 'linux' || !fs.existsSync(pw)) return null;
  for (const d of fs.readdirSync(pw).filter((n) => /^chromium-\d+$/.test(n))) {
    const bin = path.join(pw, d, 'chrome-linux', 'chrome');
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}
const chromium = findChromium();

let port: number;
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
  await missionControlServer.stop();
});

describe.skipIf(!chromium)('CDP card tab selector', () => {
  it('keeps the chosen tab across refreshes, shows the active one and switches it', async () => {
    const { chromium: pw } = await import('playwright');
    const browser = await pw.launch({ executablePath: chromium!, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
    try {
      const page = await browser.newPage();
      let active = 't1';
      const switched: string[] = [];
      await page.route('**/api/browser/tabs', (route) =>
        route.fulfill({
          json: {
            success: true,
            activeId: active,
            tabs: [
              { id: 't1', title: 'Inbox', url: 'https://a.example' },
              { id: 't2', title: 'Invoices', url: 'https://b.example' },
              { id: 't3', title: 'Reports', url: 'https://c.example' },
            ],
          },
        })
      );
      await page.route('**/api/browser/switch-tab', async (route) => {
        const { targetId } = JSON.parse(route.request().postData() || '{}');
        switched.push(targetId);
        active = targetId;
        await route.fulfill({ json: { success: true, targetId } });
      });
      await page.goto(`http://127.0.0.1:${port}/`);
      const select = page.locator('#select-chrome-tabs');
      await expect.poll(() => select.locator('option').count()).toBe(3);
      // The active tab is the one shown as selected.
      expect(await select.inputValue()).toBe('t1');

      // Choosing a tab switches to it (no second step needed)...
      await select.selectOption('t3');
      await expect.poll(() => switched).toEqual(['t3']);
      // ...and survives the periodic refresh (every 4 s).
      await page.waitForTimeout(5000);
      expect(await select.inputValue()).toBe('t3');

      // The button still works and sends what is selected.
      await select.selectOption('t2');
      await page.waitForTimeout(4500);
      await page.click('#btn-switch-chrome-tab');
      await expect.poll(() => switched.at(-1)).toBe('t2');
    } finally {
      await browser.close();
    }
  }, 60000);
});
