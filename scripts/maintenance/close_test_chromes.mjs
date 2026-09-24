// Gracefully closes leftover headless Chromes started in .hyperion/profiles/port_N (tests, virtual chrome).
// Usage: node scripts/maintenance/close_test_chromes.mjs
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';
const out = execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'hyperion.profiles.port_' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { $_.CommandLine }"], { encoding: 'utf8', windowsHide: true });
const ports = [...new Set([...out.matchAll(/--remote-debugging-port=(\d+)/g)].map((m) => Number(m[1])))];
for (const port of ports) {
  try {
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    await new Promise((res) => { const ws = new WebSocket(v.webSocketDebuggerUrl); ws.on('open', () => { ws.send(JSON.stringify({ id: 1, method: 'Browser.close' })); setTimeout(res, 600); }); ws.on('error', res); });
    console.log('cerrado :' + port);
  } catch { console.log('ya cerrado :' + port); }
}
if (!ports.length) console.log('no hay Chromes de prueba abiertos');
process.exit(0);
