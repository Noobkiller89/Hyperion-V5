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
import { webAction } from '../src/browser/tools/WebActions.js';

/**
 * The web actions a banking portal needed on a real Chromium page shaped like one: the work area is
 * a same-origin iframe, dropdowns live inside it, a "Print" button builds a print view and calls
 * window.print(), a session-expiry popup appears on its own, an input only reacts to real key
 * events, and the page waits for the user to log in.
 */
function findChromium(): string | null {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const found = chromeLauncher.findChromeBinary();
  if (found) return found;
  const pw = '/opt/pw-browsers';
  if (process.platform !== 'linux' || !fs.existsSync(pw)) return null;
  for (const d of fs.readdirSync(pw).filter((n) => /^chromium-\d+$/.test(n))) {
    const bin = path.join(pw, d, 'chrome-linux', 'chrome');
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}
const chromium = findChromium();

const FRAME = `<body style="margin:0;font:14px sans-serif">
<label for="srv">Servicio</label><select id="srv" name="servicio"><option>P-NOMINA</option><option>P-PAGOS A TERCEROS</option></select>
<select name="banco"><option>BANCO A</option><option>BANCO PICHINCHA</option></select>
<input id="code" name="codigo" placeholder="Código" style="width:200px">
<div id="receipt">RECIBO 000123</div>
<button id="print" onclick="document.body.setAttribute('data-print','1');window.print()">Imprimir</button>
<script>
window.changes=[];document.querySelectorAll('select').forEach(function(s){s.addEventListener('change',function(){changes.push(s.name+'='+s.value)})});
// Only real key events count (like an input directive that filters keystrokes).
window.keyed='';document.getElementById('code').addEventListener('keydown',function(e){if(e.key.length===1)keyed+=e.key});
</script></body>`;

const TOP = `<!doctype html><html><body style="margin:0;font:14px sans-serif">
<div id="side" style="position:absolute;left:0;top:0;width:60px;height:400px;background:#333">MENU</div>
<iframe id="companyFrame" src="/frame" style="position:absolute;left:80px;top:20px;width:500px;height:300px;border:2px solid #999"></iframe>
<div id="modal" style="display:none;position:absolute;left:150px;top:120px;width:260px;height:90px;background:#fff;border:1px solid #000">
 Tu sesión se cerrará en 10 seg.<button onclick="window.extended=(window.extended||0)+1;document.getElementById('modal').style.display='none'">Ampliar sesión</button></div>
<script>setTimeout(function(){document.getElementById('modal').style.display='block'},800)</script>
</body></html>`;

describe.skipIf(!chromium)('web actions for portals with iframes, print views and session popups', () => {
  let proc: ChildProcess;
  let port: number;
  let dir: string;
  let site = 0;
  let server: http.Server;

  beforeAll(async () => {
    server = http.createServer((q, r) => {
      r.setHeader('content-type', 'text/html; charset=utf-8');
      if (q.url === '/frame') return r.end(FRAME);
      if (q.url === '/login') return r.end('<body>login<script>setTimeout(function(){location.href="/app"},1200)</script></body>');
      r.end(TOP);
    });
    site = await new Promise<number>((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as net.AddressInfo).port)));
    port = await new Promise<number>((resolve) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = (s.address() as net.AddressInfo).port;
        s.close(() => resolve(p));
      });
    });
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-webx-'));
    const args = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=800,600', '--no-first-run', 'about:blank'];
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
    vi.spyOn(agentProfileManager, 'resolveTarget').mockResolvedValue({ profile: 'webx-test', port });
  }, 30000);

  afterAll(async () => {
    vi.restoreAllMocks();
    await webAction({ action: 'unguard' }).catch(() => {});
    try {
      await chromeConnection.send('Browser.close', {}, port, 3000);
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
    // Our own child, by PID. On Windows kill() leaves Chrome's child processes holding the profile
    // folder, so take the whole tree down by PID (never by image name).
    if (process.platform === 'win32' && proc?.pid) spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    else proc?.kill();
    server.close();
    // On Windows Chrome keeps the profile folder locked for a moment after it exits.
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      // Windows can hold the temp profile a little longer; it is only a temp folder.
    }
  });

  const frameEval = async (expr: string) =>
    (await chromeConnection.send('Runtime.evaluate', { expression: `document.getElementById('companyFrame').contentWindow.${expr}`, returnByValue: true }, port)).result.value;

  it('wait: returns as soon as the user leaves the login page', async () => {
    // The first load in a brand-new profile can take several seconds (same allowance as goto).
    await chromeConnection.send('Page.navigate', { url: `http://127.0.0.1:${site}/login` }, port, 60000);
    const t0 = Date.now();
    const r: any = await webAction({ action: 'wait', value: '/login', until: 'url_leaves', timeout_ms: 10000 });
    expect(r.done).toBe(true);
    expect(r.url).toMatch(/\/app$/);
    expect(Date.now() - t0).toBeLessThan(6000);
    await new Promise((r) => setTimeout(r, 800));
  }, 90000);

  it('guard: presses "Ampliar sesión" by itself when the popup appears', async () => {
    await webAction({ action: 'guard', value: 'Ampliar sesión' });
    // The popup shows 0.8 s after load; the guard checks every 4 s.
    let extended = 0;
    for (let i = 0; i < 30 && !extended; i++) {
      await new Promise((r) => setTimeout(r, 300));
      extended = (await chromeConnection.send('Runtime.evaluate', { expression: 'window.extended||0', returnByValue: true }, port)).result.value;
    }
    const stop: any = await webAction({ action: 'unguard' });
    expect(extended).toBe(1);
    expect(stop.presses).toBe(1);
  }, 20000);

  it('select: chooses an option inside the iframe and fires change; ambiguous or missing options fail without touching anything', async () => {
    await webAction({ action: 'select', value: 'P-PAGOS A TERCEROS' });
    expect(await frameEval(`document.getElementById('srv').value`)).toBe('P-PAGOS A TERCEROS');
    await webAction({ action: 'select', value: 'banco pichincha', target: 'banco' });
    expect(await frameEval('changes')).toEqual(['servicio=P-PAGOS A TERCEROS', 'banco=BANCO PICHINCHA']);
    await expect(webAction({ action: 'select', value: 'NO EXISTE' })).rejects.toThrow(/No visible select/);
  }, 20000);

  it('type keys:true: sends real key events inside the iframe', async () => {
    const r: any = await webAction({ action: 'type', target: 'Código', value: 'ANA TO LUIS', keys: true });
    expect(await frameEval('keyed')).toBe('ANA TO LUIS');
    expect(r.typed).toBe(true);
  }, 20000);

  it('print_pdf: presses the site Print button, never opens a dialog, and writes the PDF of its print view', async () => {
    const out = path.join(dir, 'recibo.pdf');
    const r: any = await webAction({ action: 'print_pdf', target: 'Imprimir', value: out, hide: ['#side'], pages: '1' });
    expect(r.print_button_used).toBe(true);
    expect(await frameEval(`document.body.getAttribute('data-print')`)).toBe('1');
    const pdf = fs.readFileSync(out);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
    // Everything is put back: the side menu is visible again and print() is the browser's own.
    expect((await chromeConnection.send('Runtime.evaluate', { expression: `getComputedStyle(document.getElementById('side')).display`, returnByValue: true }, port)).result.value).toBe('block');
    expect(await frameEval(`print.toString().includes('native code')`)).toBe(true);
  }, 30000);

  it('downloads: points the profile downloads at a folder', async () => {
    const d = path.join(dir, 'dl');
    const r: any = await webAction({ action: 'downloads', value: d });
    expect(r.downloads).toBe(d);
    expect(fs.existsSync(d)).toBe(true);
  }, 10000);
});
