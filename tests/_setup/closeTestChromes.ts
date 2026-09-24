import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';

/**
 * Gracefully closes (Browser.close, never a kill) the headless Chromes that tests started in an
 * isolated `.hyperion/profiles/port_N` folder. Tests launch them through the real launcher and used to
 * leave them running after the suite.
 */
export async function closeTestChromes(): Promise<number> {
  let out = '';
  try {
    out = execFileSync(
      'powershell',
      ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'hyperion.profiles.port_' -and $_.CommandLine -notmatch '--type=' } | ForEach-Object { $_.CommandLine }"],
      { encoding: 'utf8', windowsHide: true, timeout: 20000 }
    );
  } catch {
    return 0;
  }
  const ports = [...out.matchAll(/--remote-debugging-port=(\d+)/g)].map((m) => Number(m[1]));
  let closed = 0;
  for (const port of new Set(ports)) {
    try {
      const v: any = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      await new Promise<void>((resolve) => {
        const ws = new WebSocket(v.webSocketDebuggerUrl);
        ws.on('open', () => {
          ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
          setTimeout(resolve, 600);
        });
        ws.on('error', () => resolve());
      });
      closed++;
    } catch {
      // already gone
    }
  }
  return closed;
}
