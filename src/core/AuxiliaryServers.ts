/**
 * 🔌 AuxiliaryServers.ts
 * ============================================================================
 * Real, dedicated HTTP listeners for the Power-Grid surfaces that used to be
 * port-number labels with nothing actually listening: backend_core,
 * master_orchestrator, android_adb, sse, cli_bridge. Each one is a genuine, separately
 * bound http.Server (not an alias of Mission Control's own routes), so any
 * AI agent or tool that queries one of these ports directly gets a real
 * response instead of a connection refusal — no more ambiguity about which
 * port does what.
 *
 * Deliberately minimal: no new framework dependency, no invented data —
 * every endpoint wraps an existing, already-tested engine
 * (MasterOrchestrator, AdbClient, AgentEventBus, process.* metrics).
 * ============================================================================
 */
import http from 'node:http';
import { dynamicPortManager } from './DynamicPortManager.js';
import { logger } from './Logger.js';

function jsonServer(
  name: string,
  handlers: Record<string, (req: http.IncomingMessage, res: http.ServerResponse) => void | Promise<void>>
): http.Server {
  return http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '127.0.0.1');
    res.setHeader('Content-Type', 'application/json');
    const path = (req.url || '/').split('?')[0];
    const handler = handlers[path];
    if (!handler) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not Found', surface: name, path }));
      return;
    }
    try {
      await handler(req, res);
    } catch (err: any) {
      if (!res.headersSent) res.writeHead(500);
      res.end(JSON.stringify({ error: err.message }));
    }
  });
}

function listen(server: http.Server, port: number, name: string): Promise<void> {
  return new Promise((resolve) => {
    server.on('error', (err: any) => {
      logger.warn('AUX_SERVERS', `${name} failed to bind port ${port}: ${err.message}`);
      resolve();
    });
    server.listen(port, '127.0.0.1', () => {
      logger.info('AUX_SERVERS', `${name} online on http://127.0.0.1:${port}`);
      resolve();
    });
  });
}

/** backend_core (default ~9901): generic process health/status, no domain logic of its own. */
async function startBackendCore(port: number): Promise<void> {
  const server = jsonServer('backend_core', {
    '/health': (_req, res) => {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', surface: 'backend_core', port }));
    },
    '/status': (_req, res) => {
      const mem = process.memoryUsage();
      res.writeHead(200);
      res.end(
        JSON.stringify({
          surface: 'backend_core',
          uptimeSeconds: Math.floor(process.uptime()),
          memory: {
            rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
            heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
          },
          pid: process.pid,
          nodeVersion: process.version,
        })
      );
    },
  });
  await listen(server, port, 'BackendCoreAPI');
}

/** master_orchestrator (default ~9902): real swarm health, wraps MasterOrchestrator.getSwarmHealth(). */
async function startMasterOrchestrator(port: number): Promise<void> {
  const { masterOrchestrator } = await import('../agents/chief/MasterOrchestrator.js');
  const server = jsonServer('master_orchestrator', {
    '/health': (_req, res) => {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', surface: 'master_orchestrator', port }));
    },
    '/status': async (_req, res) => {
      const health = await masterOrchestrator.getSwarmHealth();
      res.writeHead(200);
      res.end(JSON.stringify({ surface: 'master_orchestrator', subchiefs: health }));
    },
  });
  await listen(server, port, 'MasterOrchestratorAPI');
}

/** android_adb (default ~9906): real device list, wraps AdbClient — never invents a device. */
async function startAndroidAdbProxy(port: number): Promise<void> {
  const { adbClient } = await import('../mobile/AdbClient.js');
  const server = jsonServer('android_adb', {
    '/health': (_req, res) => {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', surface: 'android_adb', port }));
    },
    '/devices': async (_req, res) => {
      const devices = await adbClient.listDevices().catch(() => []);
      res.writeHead(200);
      res.end(JSON.stringify({ surface: 'android_adb', devices }));
    },
  });
  await listen(server, port, 'AndroidAdbProxy');
}

/** sse (default ~9908): real Server-Sent Events stream off the shared AgentEventBus — did not exist at all before. */
async function startSseStream(port: number): Promise<void> {
  const { agentEventBus } = await import('../engines/AgentEventBus.js');
  const server = http.createServer((req, res) => {
    const path = (req.url || '/').split('?')[0];
    if (path === '/health') {
      res.setHeader('Content-Type', 'application/json');
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', surface: 'sse', port }));
      return;
    }
    if (path !== '/events') {
      res.writeHead(404);
      res.end();
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '127.0.0.1',
    });

    // Backfill recent history so a fresh subscriber isn't starting blind.
    for (const evt of agentEventBus.getRecentHistory(20)) {
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    }

    const unsubscribe = agentEventBus.onAny((evt) => {
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    });

    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });
  await listen(server, port, 'SSEEventStream');
}

/** cli_bridge (default ~9908): real status/version server for bin/hyperion.js, reachable over network by other AI clients — not just as a local spawned process. */
async function startCliBridge(port: number): Promise<void> {
  const { readFileSync } = await import('node:fs');
  const path = await import('node:path');
  let version = 'unknown';
  try {
    const pkg = JSON.parse(readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    version = pkg.version || 'unknown';
  } catch {}

  const server = jsonServer('cli_bridge', {
    '/health': (_req, res) => {
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ok', surface: 'cli_bridge', port }));
    },
    '/status': (_req, res) => {
      res.writeHead(200);
      res.end(
        JSON.stringify({
          surface: 'cli_bridge',
          cliEntrypoint: 'bin/hyperion.js',
          version,
          pid: process.pid,
          uptimeSeconds: Math.floor(process.uptime()),
          platform: process.platform,
          nodeVersion: process.version,
        })
      );
    },
  });
  await listen(server, port, 'CliBridge');
}

/**
 * Starts every auxiliary surface that has real logic behind it today.
 * desktop_bridge (and its virtual-desktop twin) and terminal_admin are
 * handled separately (their own dedicated modules) since they're bigger
 * surfaces in their own right.
 */
export async function startAuxiliaryServers(): Promise<void> {
  // ANDROID_ADB_SERVER_PORT (real adb.exe daemon, not the status proxy below) is set once,
  // unconditionally, right after port allocation in index.ts — this function can be skipped
  // entirely with --no-aux-servers, so it must not be the only place that sets it.
  await Promise.all([
    startBackendCore(dynamicPortManager.getAllocatedPort('backend_core')),
    startMasterOrchestrator(dynamicPortManager.getAllocatedPort('master_orchestrator')),
    startAndroidAdbProxy(dynamicPortManager.getAllocatedPort('android_adb')),
    startSseStream(dynamicPortManager.getAllocatedPort('sse')),
    startCliBridge(dynamicPortManager.getAllocatedPort('cli_bridge')),
  ]);
}
