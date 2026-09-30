import express, { Express } from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import cors from 'cors';
import { Server as SocketIoServer } from 'socket.io';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { logger } from '../core/Logger.js';
import { telemetryBroadcaster } from './services/TelemetryBroadcaster.js';
import { framebufferStreamer } from './services/FramebufferStreamer.js';
import { StreamController } from './controllers/StreamController.js';
import { PortsController } from './controllers/PortsController.js';
import { MacroController } from './controllers/MacroController.js';
import { VaultController } from './controllers/VaultController.js';
import { CredentialsController } from './controllers/CredentialsController.js';
import { DesktopController } from './controllers/DesktopController.js';
import { BrowserController } from './controllers/BrowserController.js';
import { getAgentLogs, subscribeAgentLogs } from './services/AgentConsole.js';
import { MobileController } from './controllers/MobileController.js';
import { visionController } from './controllers/VisionController.js';
import { SwarmController } from './controllers/SwarmController.js';
import { PlaybookController } from './controllers/PlaybookController.js';
import { TemplateController } from './controllers/TemplateController.js';
import { ServerUiController } from './controllers/ServerUiController.js';
import { agentEventBus } from '../engines/AgentEventBus.js';
import { SurfaceType } from './types/MissionControlTypes.js';
import { terminalSocketBridge } from './services/TerminalSocketBridge.js';
import { AccessGuard } from './services/AccessGuard.js';

export class MissionControlServer {
  private static instance: MissionControlServer;
  private app: Express;
  private server?: http.Server;
  private io?: SocketIoServer;
  private activePort = 0;
  private isRunning = false;
  private readonly guard = new AccessGuard();

  private constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  public static getInstance(): MissionControlServer {
    if (!MissionControlServer.instance) {
      MissionControlServer.instance = new MissionControlServer();
    }
    return MissionControlServer.instance;
  }

  private setupMiddleware(): void {
    // Host + Origin first: a foreign website or a DNS-rebound name never reaches a handler.
    this.app.use((req, res, next) => {
      if (!this.guard.isAllowedHost(req.headers.host) || !this.guard.isAllowedOrigin(req.headers.origin)) {
        logger.warn('MISSION_CONTROL', `Blocked request from host=${req.headers.host} origin=${req.headers.origin ?? '-'} to ${req.method} ${req.path}`);
        res.status(403).json({ error: 'Forbidden: Mission Control only answers its own dashboard.' });
        return;
      }
      next();
    });
    this.app.use(cors({ origin: (origin, cb) => cb(null, this.guard.isAllowedOrigin(origin)), credentials: true }));

    // Hand the dashboard its session cookie when the page loads. On this machine that is automatic;
    // another device (LAN mode only) has to open the printed ?t=<token> URL once.
    this.app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        if (this.guard.isLoopbackAddress(req.socket.remoteAddress) || this.guard.matches(req.query.t)) {
          res.setHeader('Set-Cookie', this.guard.cookieHeader());
        }
      }
      next();
    });
    this.app.use(express.json());

    // Resolve public static directory (works in tsx src/ and compiled dist/)
    let publicDir = path.resolve(process.cwd(), 'src', 'ui', 'public');
    if (!fs.existsSync(publicDir)) {
      publicDir = path.resolve(process.cwd(), 'dist', 'ui', 'public');
    }
    this.app.use(express.static(publicDir));
  }

  private setupRoutes(): void {
    // Every API route but the health probe needs the session token (cookie, header or Bearer).
    this.app.use('/api', (req, res, next) => {
      if (req.path === '/health' || this.guard.hasValidToken(req.headers)) {
        next();
        return;
      }
      res.status(401).json({ error: 'Unauthorized: missing or invalid Mission Control session token.' });
    });

    // Health & Telemetry
    this.app.get('/api/health', (_req, res) => {
      res.json({ status: 'ok', name: 'Hyperion V5 Mission Control', version: config.version, uptime: process.uptime() });
    });

    this.app.get('/api/telemetry', async (_req, res) => {
      try {
        const data = await telemetryBroadcaster.gatherTelemetry();
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    // Global Tools Catalog Discovery (140+ tools across all domains)
    this.app.get('/api/tools', async (req, res) => {
      try {
        const { getToolsCatalog } = await import('../mcp/McpMenuRegistry.js');
        const domain = (req.query.domain as string) || 'all';
        const query = (req.query.query as string) || undefined;
        const includeSchemas = req.query.schemas === 'true';
        const catalog = await getToolsCatalog(domain, query, includeSchemas);
        res.json(catalog);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    // Real-Time Token Telemetry by Agent / Subchief
    this.app.get('/api/agents/logs', (req, res) => {
      const limit = Math.min(Number(req.query.limit) || 200, 1000);
      res.json({ success: true, logs: getAgentLogs(String(req.query.agent || 'all'), limit) });
    });
    this.app.get('/api/tokens/usage', async (_req, res) => {
      try {
        const { agentTokenTracker } = await import('../engines/AgentTokenTracker.js');
        res.json(agentTokenTracker.getSummary());
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    this.app.post('/api/tokens/reset', async (_req, res) => {
      try {
        const { agentTokenTracker } = await import('../engines/AgentTokenTracker.js');
        agentTokenTracker.reset();
        res.json({ success: true, message: 'Token telemetry reset successfully' });
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    // Viewport Streaming & Interaction
    this.app.get('/api/stream/frame/:surface', StreamController.getFrame);
    this.app.post('/api/stream/click', StreamController.handleClick);
    this.app.post('/api/stream/type', StreamController.handleType);

    // Browser Tabs & Manus Overlay
    this.app.get('/api/browser/tabs', BrowserController.getTabs);
    this.app.get('/api/browser/profiles', BrowserController.getProfiles);
    this.app.get('/api/agent-profiles', BrowserController.agentProfiles);
    this.app.post('/api/agent-profiles', BrowserController.agentProfiles);
    this.app.get('/api/flows', BrowserController.flows);
    this.app.get('/api/flows/:id', BrowserController.flows);
    this.app.get('/api/flows/:id/:file', BrowserController.flows);
    this.app.post('/api/browser/switch-tab', BrowserController.switchTab);
    this.app.post('/api/browser/overlay/inject', BrowserController.injectOverlay);
    this.app.post('/api/browser/overlay/kill', BrowserController.killOverlay);
    this.app.post('/api/browser/overlay/pause', BrowserController.pauseOverlay);
    this.app.post('/api/browser/overlay/resume', BrowserController.resumeOverlay);

    // Server Management, Health & Preflight Toolchain (Fase 10)
    this.app.get('/api/server/status', ServerUiController.getServerStatus);
    this.app.get('/api/server/toolchain', ServerUiController.getToolchainStatus);
    this.app.post('/api/server/toolchain/install', ServerUiController.installToolchain);
    this.app.get('/api/server/ports/status', ServerUiController.getPortsStatus);
    this.app.post('/api/server/ports/mode', ServerUiController.updatePortsMode);
    this.app.get('/api/server/clients', ServerUiController.getClients);
    this.app.post('/api/server/shutdown', ServerUiController.shutdown);

    // Port Management
    this.app.get('/api/ports', PortsController.getPorts);
    this.app.post('/api/ports/scan', PortsController.scanRange);
    this.app.post('/api/ports/update', PortsController.updatePort);

    // Tactical Macros & Playbook Studio (Fase 8 Push-Button Engine)
    this.app.get('/api/macros', MacroController.getCatalog);
    this.app.post('/api/macros/execute', MacroController.executeMacro);
    this.app.post('/api/macros/compile', PlaybookController.compilePlaybook);
    this.app.get('/api/playbooks', PlaybookController.listPlaybooks);
    this.app.post('/api/playbooks/run', PlaybookController.runPlaybook);
    this.app.post('/api/playbooks/repair', PlaybookController.repairPlaybook);
    this.app.get('/api/playbooks/metrics', PlaybookController.getMetrics);
    this.app.get('/api/playbooks/history', PlaybookController.getHistory);
    this.app.get('/api/playbooks/source', PlaybookController.getPlaybookSource);
    this.app.post('/api/playbooks/rollback', PlaybookController.rollbackPlaybook);
    this.app.post('/api/playbooks/simulate-drift', PlaybookController.simulateDrift);

    // Asset & Workflow Vault
    this.app.get('/api/vault/assets', VaultController.getAssets);
    this.app.get('/api/vault/journal', VaultController.getJournal);
    this.app.get('/api/vault/digest', VaultController.getDigest);

    // Dynamic Credentials
    this.app.get('/api/credentials', CredentialsController.getCredentials);
    this.app.post('/api/credentials', CredentialsController.setCredential);
    this.app.post('/api/credentials/delete', CredentialsController.deleteCredential);
    this.app.post('/api/credentials/test', CredentialsController.testCredential);

    // Semantic Vector Vision & Foveated Vision (SOM-V)
    this.app.get('/api/vision/vector/:surface', (req, res) => visionController.getVectorSnapshot(req, res));
    this.app.get('/api/vision/svg/:surface', (req, res) => visionController.getSvgWireframe(req, res));
    this.app.get('/api/vision/foveated/:surface', (req, res) => visionController.getFoveated(req, res));

    // Win32 Desktop & Virtual Desktops (Fase 5 Suprema)
    this.app.get('/api/desktop/desktops', DesktopController.getDesktops);
    this.app.post('/api/desktop/switch', DesktopController.switchDesktop);
    this.app.post('/api/desktop/scancode', DesktopController.sendScancode);
    this.app.get('/api/desktop/windows', DesktopController.listWindows);
    this.app.post('/api/desktop/focus-window', DesktopController.focusWindow);
    this.app.post('/api/desktop/admin-exec', DesktopController.adminExec);

    // Android Artemis & Banking Shield (Fase 6 Suprema)
    this.app.get('/api/mobile/devices', MobileController.getDevices);
    this.app.post('/api/mobile/pair', MobileController.pairDevice);
    this.app.get('/api/mobile/shield', MobileController.getShieldStatus);
    this.app.post('/api/mobile/shield', MobileController.setShield);
    this.app.post('/api/mobile/pull-voucher', MobileController.pullLatestVoucher);
    this.app.get('/api/mobile/otp', MobileController.getLatestOtp);

    // Multi-Agent Swarm & AI Dedicated Sandbox (Fase 7 Suprema)
    this.app.get('/api/swarm/status', SwarmController.getStatus);
    this.app.get('/api/swarm/events', SwarmController.getEvents);
    this.app.post('/api/swarm/orchestrate', SwarmController.orchestrateGoal);
    this.app.post('/api/swarm/reap-overlays', SwarmController.reapOverlays);
    this.app.post('/api/swarm/virtual-chrome', SwarmController.toggleVirtualChrome);

    // Email Templates Engine (Outlook & Odoo - Fase 9)
    this.app.get('/api/templates', TemplateController.list);
    this.app.get('/api/templates/:id', TemplateController.get);
    this.app.post('/api/templates/render', TemplateController.render);
    this.app.post('/api/templates/save', TemplateController.save);
    this.app.delete('/api/templates/:id', TemplateController.delete);

    // Fallback SPA route
    this.app.get('*', (_req, res) => {
      let indexPath = path.resolve(process.cwd(), 'src', 'ui', 'public', 'index.html');
      if (!fs.existsSync(indexPath)) {
        indexPath = path.resolve(process.cwd(), 'dist', 'ui', 'public', 'index.html');
      }
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.send('<h1>Hyperion V5 Mission Control</h1><p>Static bundle initializing...</p>');
      }
    });
  }

  /**
   * @param opts.lan listen on every interface instead of loopback only (still token-protected).
   *        Also enabled by HYPERION_UI_LAN=1.
   */
  public async start(portOverride?: number, opts: { lan?: boolean } = {}): Promise<number> {
    if (this.isRunning && this.server) {
      return this.activePort;
    }

    const preferred = portOverride ?? dynamicPortManager.getAllocatedPort('mission_control') ?? config.ports.mission_control_primary;
    let resolvedPort = await dynamicPortManager.resolvePort('mission_control', preferred);

    // Auto-shift to free port if busy to prevent EADDRINUSE crash
    const isFree = await dynamicPortManager.isPortAvailable(resolvedPort);
    if (!isFree) {
      resolvedPort = await dynamicPortManager.findAvailablePort(resolvedPort, [9900, 9990]);
      logger.info('MISSION_CONTROL', `Port ${preferred} busy, shifted to available port ${resolvedPort}`);
    }

    return new Promise((resolve, reject) => {
      this.server = http.createServer(this.app);
      const lan = opts.lan ?? process.env.HYPERION_UI_LAN === '1';
      this.guard.configure({ port: resolvedPort, lan });
      this.io = new SocketIoServer(this.server, {
        cors: { origin: (origin, cb) => cb(null, this.guard.isAllowedOrigin(origin)), credentials: true },
        // The socket drives the terminal and the REPL, so it gets the same three checks as /api.
        allowRequest: (req, cb) => {
          const ok = this.guard.isAllowedHost(req.headers.host) && this.guard.isAllowedOrigin(req.headers.origin) && this.guard.hasValidToken(req.headers);
          cb(ok ? null : 'Unauthorized', ok);
        },
      });

      this.setupSocketIo(this.io);
      telemetryBroadcaster.setSocketServer(this.io);
      telemetryBroadcaster.start(2500);

      this.server.listen(resolvedPort, lan ? '0.0.0.0' : '127.0.0.1', () => {
        this.activePort = resolvedPort;
        this.isRunning = true;
        dynamicPortManager.setAllocatedPort('mission_control', resolvedPort);
        logger.info('MISSION_CONTROL', `🚀 Pilot UI Dashboard ONLINE at http://localhost:${resolvedPort}`);
        if (lan) {
          logger.warn('MISSION_CONTROL', `LAN mode: reachable from other devices. Open http://<this-pc-ip>:${resolvedPort}/?t=${this.guard.token} on them.`);
        }
        resolve(resolvedPort);
      });

      this.server.on('error', (err) => {
        logger.error('MISSION_CONTROL', `Failed to bind HTTP server on port ${resolvedPort}: ${err.message}`);
        reject(err);
      });
    });
  }

  private setupSocketIo(io: SocketIoServer): void {
    // Inter-Agent Event Bus real-time stream
    agentEventBus.onAny((event) => {
      try {
        io.emit('swarm:event', event);
      } catch {}
    });

    // Per-agent console stream: every log line, classified by owning agent
    subscribeAgentLogs((entry) => {
      try {
        io.emit('agent:log', entry);
      } catch {}
    });

    io.on('connection', (socket) => {
      logger.debug('SOCKET_IO', `Client connected to Mission Control: ${socket.id}`);

      // Send immediate telemetry on connection
      telemetryBroadcaster.gatherTelemetry().then((t) => {
        socket.emit('telemetry:update', t);
      }).catch(() => {});

      // Register interactive terminal events
      terminalSocketBridge.registerSocketEvents(io, socket);

      // Stream frame request
      socket.on('stream:request', async (data: { surface: SurfaceType }) => {
        try {
          const frame = await framebufferStreamer.captureFrame(data.surface || 'chrome');
          socket.emit(`stream:frame:${data.surface}`, frame);
        } catch (err: any) {
          socket.emit('error', { message: err.message });
        }
      });

      // Interactive badge click
      socket.on('action:click_badge', async (data: { sid: number }) => {
        try {
          const { StreamController } = await import('./controllers/StreamController.js');
          const mockReq: any = { body: { surface: 'chrome', sid: data.sid } };
          const mockRes: any = {
            json: (val: any) => socket.emit('action:result', val),
            status: () => mockRes,
          };
          await StreamController.handleClick(mockReq, mockRes);
        } catch (err: any) {
          socket.emit('action:result', { success: false, error: err.message });
        }
      });

      // Disconnect
      socket.on('disconnect', () => {
        logger.debug('SOCKET_IO', `Client disconnected: ${socket.id}`);
      });
    });
  }

  public async stop(): Promise<void> {
    if (!this.isRunning || !this.server) {
      return;
    }

    telemetryBroadcaster.stop();

    return new Promise((resolve) => {
      if (this.io) {
        this.io.close();
      }
      this.server!.close(() => {
        this.isRunning = false;
        logger.info('MISSION_CONTROL', 'Pilot UI Dashboard cleanly stopped');
        resolve();
      });
    });
  }

  public getActivePort(): number {
    return this.activePort;
  }

  public isServerRunning(): boolean {
    return this.isRunning;
  }

  /** Session token for local scripts and tests (send it as X-Hyperion-Token). */
  public getAccessToken(): string {
    return this.guard.token;
  }

  public getExpressApp(): Express {
    return this.app;
  }
}

export const missionControlServer = MissionControlServer.getInstance();
