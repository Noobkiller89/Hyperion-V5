import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { spawn, spawnSync, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { chromeLauncher } from '../src/browser/ChromeLauncher.js';
import { chromeConnection } from '../src/browser/ChromeConnection.js';
import { agentProfileManager } from '../src/browser/AgentProfiles.js';
import { mcpHandlers, dataHandlers } from '../src/mcp/handlers/web.js';

/**
 * End to end in a real Chromium: the page is SCROLLED (the case that used to produce a blank shot),
 * the AI reads the grid on omni_shot and clicks the cell where it sees the button.
 */
function findChromium(): string | null {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const found = chromeLauncher.findChromeBinary();
  if (found) return found;
  // Playwright's bundled Chromium (Linux containers); on other systems that path is not a usable binary.
  const pw = '/opt/pw-browsers';
  if (process.platform !== 'linux') return null;
  if (fs.existsSync(pw)) {
    for (const d of fs.readdirSync(pw).filter((n) => /^chromium-\d+$/.test(n))) {
      const bin = path.join(pw, d, 'chrome-linux', 'chrome');
      if (fs.existsSync(bin)) return bin;
    }
  }
  return null;
}

const chromium = findChromium();

const PAGE = `<!doctype html><html><body style="margin:0;background:#fff">
<div style="height:1500px"></div>
<button id="b" style="position:absolute;left:400px;top:1500px;width:160px;height:80px;background:rgb(220,0,0);border:0"
  onclick="document.title='clicked'">Buy</button>
<div style="height:2000px"></div></body></html>`;

describe.skipIf(!chromium)('Click matrix on a real browser', () => {
  let proc: ChildProcess;
  let port: number;
  let dir: string;

  beforeAll(async () => {
    port = await new Promise<number>((resolve) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = (s.address() as net.AddressInfo).port;
        s.close(() => resolve(p));
      });
    });
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-matrix-'));
    const args = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1000,700', '--no-first-run', 'about:blank'];
    if (process.getuid?.() === 0) args.unshift('--no-sandbox');
    proc = spawn(chromium!, args, { stdio: 'ignore' });
    proc.on('error', () => {}); // a failed launch shows up as the page target never appearing
    for (let i = 0; i < 100; i++) {
      try {
        const list: any[] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        if (list.some((t) => t.type === 'page')) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    vi.spyOn(agentProfileManager, 'resolveTarget').mockResolvedValue({ profile: 'matrix-test', port });
    // The first load in a brand-new profile can take several seconds on Windows: wait until it is done.
    await chromeConnection.send('Page.navigate', { url: `data:text/html,${encodeURIComponent(PAGE)}` }, port, 60000);
    for (let i = 0; i < 100; i++) {
      const ready = await chromeConnection.send('Runtime.evaluate', { expression: 'document.readyState==="complete"&&!!document.body&&document.body.children.length>0', returnByValue: true }, port).catch(() => null);
      if (ready?.result?.value) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 500));
    await chromeConnection.send('Runtime.evaluate', { expression: 'window.scrollTo(0, 1200)' }, port);
  }, 90000);

  afterAll(async () => {
    vi.restoreAllMocks();
    try {
      await chromeConnection.send('Browser.close', {}, port, 3000);
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
    // Our own child, by PID. On Windows kill() leaves Chrome's child processes holding the profile
    // folder, so take the whole tree down by PID (never by image name).
    if (process.platform === 'win32' && proc?.pid) spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    else proc?.kill();
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      // Windows can hold the temp profile a little longer; it is only a temp folder.
    }
  });

  it('the shot shows what is on screen, with a grid, and a click on the right cell hits the button', async () => {
    const res = await mcpHandlers.omni_shot({ surface: 'web' }, 'omni_shot');
    const shot = JSON.parse(res.content[0].text);
    expect(shot.frame).toMatch(/^web-/);
    expect(shot.grid).toMatch(/columns A-/);

    // The button sits at viewport (400..560, 300..380) after the scroll. Read the image like an AI
    // would: find the red button's pixels, then pick the grid cell over its centre.
    const { data, info } = await sharp(shot.file).raw().toBuffer({ resolveWithObject: true });
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * info.channels;
        if (data[i] > 180 && data[i + 1] < 60 && data[i + 2] < 60) { sx += x; sy += y; n++; }
      }
    }
    expect(n, 'the button must be visible in the shot (a scrolled page used to come out blank)').toBeGreaterThan(50);
    const [cols, rows] = shot.grid.match(/^(\d+)x(\d+)/).slice(1).map(Number);
    const cell = String.fromCharCode(65 + Math.floor((sx / n) / (info.width / cols))) + (Math.floor((sy / n) / (info.height / rows)) + 1);

    const click = await dataHandlers.omni_click({ surface: 'web', at: cell }, 'omni_click');
    expect(click.success).toBe(true);
    await new Promise((r) => setTimeout(r, 300));
    const title = await chromeConnection.send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }, port);
    expect(title.result.value, `clicked cell ${cell} at ${JSON.stringify(click.details)}`).toBe('clicked');
  }, 30000);

  it('a zoomed shot of a region maps its own grid back to the page', async () => {
    await chromeConnection.send('Runtime.evaluate', { expression: "document.title=''" }, port);
    const res = await mcpHandlers.omni_shot({ surface: 'web', region: { x: 350, y: 250, width: 300, height: 200 } }, 'omni_shot');
    const shot = JSON.parse(res.content[0].text);
    expect(shot.maps_to).toContain('x=350 y=250 300x200');
    // Button centre (480,340) is at (130,90) inside the region; as image pixels of this crop:
    const [iw, ih] = shot.size.split('x').map(Number);
    const at = `${Math.round((130 * iw) / 300)},${Math.round((90 * ih) / 200)}`;
    const click = await dataHandlers.omni_click({ surface: 'web', at }, 'omni_click');
    expect(click.details).toMatchObject({ x: 480, y: 340 });
    await new Promise((r) => setTimeout(r, 300));
    const title = await chromeConnection.send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }, port);
    expect(title.result.value).toBe('clicked');
  }, 30000);
});
