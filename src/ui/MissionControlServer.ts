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
import { visionController } from './controllers/VisionController.js';
import { SurfaceType } from './types/MissionControlTypes.js';
import { terminalSocketBridge } from './services/TerminalSocketBridge.js';

export class MissionControlServer {
  private static instance: MissionControlServer;
  private app: Express;
  private server?: http.Server;
  private io?: SocketIoServer;
  private activePort = 0;
  private isRunning = false;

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
    this.app.use(cors());
    this.app.use(express.json());

    // Resolve public static directory (works in tsx src/ and compiled dist/)
    let publicDir = path.resolve(process.cwd(), 'src', 'ui', 'public');
    if (!fs.existsSync(publicDir)) {
      publicDir = path.resolve(process.cwd(), 'dist', 'ui', 'public');
    }
    this.app.use(express.static(publicDir));
  }

  private setupRoutes(): void {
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

    // Viewport Streaming & Interaction
    this.app.get('/api/stream/frame/:surface', StreamController.getFrame);
    this.app.post('/api/stream/click', StreamController.handleClick);

    // Port Management
    this.app.get('/api/ports', PortsController.getPorts);
    this.app.post('/api/ports/scan', PortsController.scanRange);
    this.app.post('/api/ports/update', PortsController.updatePort);

    // Tactical Macros & Playbooks
    this.app.get('/api/macros', MacroController.getCatalog);
    this.app.post('/api/macros/execute', MacroController.executeMacro);
    this.app.post('/api/macros/compile', MacroController.compilePlaybook);
    this.app.get('/api/playbooks', MacroController.listPlaybooks);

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

  public async start(portOverride?: number): Promise<number> {
    if (this.isRunning && this.server) {
      return this.activePort;
    }

    const preferred = portOverride ?? dynamicPortManager.getAllocatedPort('mission_control') ?? config.ports.mission_control_primary;
    const resolvedPort = await dynamicPortManager.resolvePort('mission_control', preferred);

    return new Promise((resolve, reject) => {
      this.server = http.createServer(this.app);
      this.io = new SocketIoServer(this.server, {
        cors: { origin: '*' },
      });

      this.setupSocketIo(this.io);
      telemetryBroadcaster.setSocketServer(this.io);
      telemetryBroadcaster.start(2500);

      this.server.listen(resolvedPort, '0.0.0.0', () => {
        this.activePort = resolvedPort;
        this.isRunning = true;
        logger.info('MISSION_CONTROL', `🚀 Pilot UI Dashboard ONLINE at http://localhost:${resolvedPort}`);
        resolve(resolvedPort);
      });

      this.server.on('error', (err) => {
        logger.error('MISSION_CONTROL', `Failed to bind HTTP server on port ${resolvedPort}: ${err.message}`);
        reject(err);
      });
    });
  }

  private setupSocketIo(io: SocketIoServer): void {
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

  public getExpressApp(): Express {
    return this.app;
  }
}

export const missionControlServer = MissionControlServer.getInstance();
