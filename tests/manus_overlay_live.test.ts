import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { spawn, spawnSync, ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromeLauncher } from '../src/browser/ChromeLauncher.js';
import { chromeConnection } from '../src/browser/ChromeConnection.js';
import { agentProfileManager } from '../src/browser/AgentProfiles.js';
import { manusOverlayEngine } from '../src/overlay/ManusOverlayEngine.js';
import { webAction } from '../src/browser/tools/WebActions.js';

/**
 * The Manus layer on a real Chromium page built from everything it used to miss: shadow DOM,
 * cursor:pointer divs, a covered centre, a half off-screen button, an icon-only button, a
 * same-origin iframe and a cross-site iframe running in another process.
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

const REPORT = `onclick="parent.postMessage('clicked:'+this.textContent.trim(),'*')"`;
const CHILD = `<body style="margin:0"><button ${REPORT} style="position:absolute;left:20px;top:20px;width:110px;height:40px">Pagar</button></body>`;
const SAME = `<body style="margin:0"><button ${REPORT} style="position:absolute;left:20px;top:20px;width:110px;height:40px">Dentro</button></body>`;
const TOP = (childUrl: string) => `<!doctype html><html><body style="margin:0;font:14px sans-serif">
<script>window.clicks=[];addEventListener('message',function(e){clicks.push(String(e.data).replace('clicked:',''))});
function hit(n){clicks.push(n)}</script>
<button onclick="hit('Top')" style="position:absolute;left:10px;top:10px;width:90px;height:32px">Top</button>
<x-card style="position:absolute;left:120px;top:10px"></x-card>
<script>customElements.define('x-card',class extends HTMLElement{constructor(){super();var r=this.attachShadow({mode:'open'});
r.innerHTML='<button style="width:100px;height:32px">Sombra</button>';r.querySelector('button').onclick=function(){hit('Sombra')};}});</script>
<div id="card" style="position:absolute;left:240px;top:10px;width:120px;height:40px;cursor:pointer;background:#eef">Tarjeta</div>
<script>document.getElementById('card').addEventListener('click',function(){hit('Tarjeta')});</script>
<button onclick="hit('Cubierto')" style="position:absolute;left:380px;top:10px;width:140px;height:40px">Cubierto</button>
<span style="position:absolute;left:440px;top:22px;width:20px;height:16px;background:red;border-radius:8px"></span>
<button onclick="hit('Borde')" style="position:absolute;left:-60px;top:70px;width:140px;height:40px">Borde</button>
<button onclick="hit('Cerrar')" style="position:absolute;left:100px;top:70px;width:32px;height:32px"><svg width="16" height="16"><title>Cerrar</title><path d="M2 2L14 14M14 2L2 14" stroke="black"/></svg></button>
<iframe srcdoc="${SAME.replace(/"/g, '&quot;')}" style="position:absolute;left:10px;top:130px;width:200px;height:90px;border:4px solid #999"></iframe>
<iframe src="${childUrl}" style="position:absolute;left:260px;top:130px;width:200px;height:90px;border:0"></iframe>
</body></html>`;

describe.skipIf(!chromium)('Manus layer on a real page', () => {
  let proc: ChildProcess;
  let port: number;
  let dir: string;
  const servers: http.Server[] = [];

  const serve = (html: () => string) =>
    new Promise<number>((resolve) => {
      const s = http.createServer((_q, r) => {
        r.setHeader('content-type', 'text/html');
        r.end(html());
      });
      servers.push(s);
      s.listen(0, '127.0.0.1', () => resolve((s.address() as net.AddressInfo).port));
    });

  beforeAll(async () => {
    const childPort = await serve(() => CHILD);
    // "localhost" vs "127.0.0.1" are different sites: Chrome puts the child in another process.
    const topPort = await serve(() => TOP(`http://localhost:${childPort}/`));
    port = await new Promise<number>((resolve) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = (s.address() as net.AddressInfo).port;
        s.close(() => resolve(p));
      });
    });
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-manus-'));
    const args = ['--headless=new', '--site-per-process', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=800,600', '--no-first-run', 'about:blank'];
    if (process.getuid?.() === 0) args.unshift('--no-sandbox');
    proc = spawn(chromium!, args, { stdio: 'ignore' });
    proc.on('error', () => {});
    for (let i = 0; i < 100; i++) {
      try {
        const list: any[] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        if (list.some((t) => t.type === 'page')) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    vi.spyOn(agentProfileManager, 'resolveTarget').mockResolvedValue({ profile: 'manus-test', port });
    // The first load in a brand-new profile can take several seconds on Windows.
    await chromeConnection.send('Page.navigate', { url: `http://127.0.0.1:${topPort}/` }, port, 60000);
    await new Promise((r) => setTimeout(r, 1500));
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
    servers.forEach((s) => s.close());
    // On Windows Chrome keeps the profile folder locked for a moment after it exits.
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      // Windows can hold the temp profile a little longer; it is only a temp folder.
    }
  });

  const NAMES = ['Top', 'Sombra', 'Tarjeta', 'Cubierto', 'Borde', 'Cerrar', 'Dentro', 'Pagar'];

  it('finds every clickable, including shadow DOM and both kinds of iframe', async () => {
    const { elements } = await manusOverlayEngine.injectOverlay(port);
    const texts = elements.map((e) => e.text);
    for (const name of NAMES) expect(texts, `missing "${name}" in ${JSON.stringify(texts)}`).toContain(name);
    expect(elements.find((e) => e.text === 'Pagar')?.frame).toMatch(/^http:\/\/localhost:/);
    // sids are unique and the page overlay exposes .elements (callers read it).
    expect(new Set(elements.map((e) => e.sid)).size).toBe(elements.length);
    const exposed = await chromeConnection.send('Runtime.evaluate', { expression: 'window.__HY_MANUS_SINGLETON.elements.length', returnByValue: true }, port);
    expect(exposed.result.value).toBe(elements.length);
  }, 30000);

  it('clicks each of them for real, by name', async () => {
    for (const name of NAMES) {
      await webAction({ action: 'click', target: name });
    }
    await new Promise((r) => setTimeout(r, 500));
    const clicks = await chromeConnection.send('Runtime.evaluate', { expression: 'JSON.stringify(window.clicks)', returnByValue: true }, port);
    expect(JSON.parse(clicks.result.value)).toEqual(NAMES);
  }, 60000);
});
