/**
 * 🏛️ ServerUiController.ts
 * ============================================================================
 * Production Server Control, Health, Preflight & Ports REST Controller.
 * ============================================================================
 */

import { Request, Response } from 'express';
import os from 'node:os';
import { dynamicPortManager, PortSurface, PortMode } from '../../core/DynamicPortManager.js';
import { preflightToolchainInstaller } from '../../core/PreflightToolchainInstaller.js';
import { config } from '../../core/Config.js';
import { logger } from '../../core/Logger.js';
import { processRegistry } from '../../core/ProcessRegistry.js';

export class ServerUiController {
  private static mcpClientConnections: Array<{
    id: string;
    clientName: string;
    connectedAt: string;
    lastPing: string;
    requestsCount: number;
  }> = [];

  /**
   * Register or ping an MCP client connection.
   */
  public static registerMcpClient(clientName: string): string {
    const id = `client-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date().toISOString();
    ServerUiController.mcpClientConnections.push({
      id,
      clientName,
      connectedAt: now,
      lastPing: now,
      requestsCount: 0,
    });
    return id;
  }

  public static recordClientRequest(id: string): void {
    const client = ServerUiController.mcpClientConnections.find((c) => c.id === id);
    if (client) {
      client.requestsCount++;
      client.lastPing = new Date().toISOString();
    }
  }

  /**
   * GET /api/server/status
   */
  public static async getServerStatus(_req: Request, res: Response): Promise<void> {
    try {
      const memoryUsage = process.memoryUsage();
      const freeMem = os.freemem();
      const totalMem = os.totalmem();

      res.json({
        status: 'ONLINE',
        name: 'Hyperion V5: Omni-Control Trinity Engine',
        version: config.version,
        uptimeSeconds: Math.floor(process.uptime()),
        pid: process.pid,
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        memory: {
          rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
          heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
          systemFreeMb: Math.round(freeMem / 1024 / 1024),
          systemTotalMb: Math.round(totalMem / 1024 / 1024),
        },
        portMode: dynamicPortManager.getMode(),
        cascadeBasePort: dynamicPortManager.getCascadeBasePort(),
        activeMcpClients: ServerUiController.mcpClientConnections.length,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      logger.error('SERVER_UI', `Error in getServerStatus: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/server/toolchain
   */
  public static async getToolchainStatus(_req: Request, res: Response): Promise<void> {
    try {
      const report = await preflightToolchainInstaller.auditToolchain();
      res.json(report);
    } catch (err: any) {
      logger.error('SERVER_UI', `Error in getToolchainStatus: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * POST /api/server/toolchain/install
   */
  public static async installToolchain(_req: Request, res: Response): Promise<void> {
    try {
      const progressLogs: Array<{ step: string; log: string }> = [];
      const updatedReport = await preflightToolchainInstaller.autoInstallAll((step, log) => {
        progressLogs.push({ step, log });
      });

      res.json({
        success: true,
        report: updatedReport,
        logs: progressLogs,
      });
    } catch (err: any) {
      logger.error('SERVER_UI', `Error in installToolchain: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/server/ports/status
   */
  public static async getPortsStatus(_req: Request, res: Response): Promise<void> {
    try {
      const mode = dynamicPortManager.getMode();
      const basePort = dynamicPortManager.getCascadeBasePort();
      const statusGrid = await dynamicPortManager.scanAllPortsStatus();
      const allocations = dynamicPortManager.getAllAllocations();

      res.json({
        mode,
        cascadeBasePort: basePort,
        grid: statusGrid,
        allocations,
      });
    } catch (err: any) {
      logger.error('SERVER_UI', `Error in getPortsStatus: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * POST /api/server/ports/mode
   */
  public static async updatePortsMode(req: Request, res: Response): Promise<void> {
    try {
      const { mode, basePort, manualPorts, autoScan } = req.body;

      if (mode === 'cascade') {
        const base = typeof basePort === 'number' ? basePort : 9900;
        const resolvedBase = await dynamicPortManager.setCascadeMode(base, Boolean(autoScan));
        const statusGrid = await dynamicPortManager.scanAllPortsStatus();

        res.json({
          success: true,
          mode: 'cascade',
          cascadeBasePort: resolvedBase,
          grid: statusGrid,
          message: `Switched to CASCADE mode on base port ${resolvedBase}`,
        });
      } else if (mode === 'manual') {
        dynamicPortManager.setManualMode(manualPorts);
        const statusGrid = await dynamicPortManager.scanAllPortsStatus();

        res.json({
          success: true,
          mode: 'manual',
          allocations: dynamicPortManager.getAllAllocations(),
          grid: statusGrid,
          message: 'Switched to MANUAL mode with customized ports',
        });
      } else {
        res.status(400).json({ error: "Invalid mode. Must be 'cascade' or 'manual'." });
      }
    } catch (err: any) {
      logger.error('SERVER_UI', `Error in updatePortsMode: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * GET /api/server/clients
   */
  public static getClients(_req: Request, res: Response): void {
    res.json({
      total: ServerUiController.mcpClientConnections.length,
      clients: ServerUiController.mcpClientConnections,
    });
  }

  /**
   * POST /api/server/shutdown
   * A hard kill (Task Manager, Stop-Process -Force) skips every in-process signal handler, so it can
   * never trigger cleanup of the detached children Hyperion spawns (Desktop Bridge Python servers,
   * the headless Virtual Chrome sandbox, terminal sessions, REPLs) — this is the proactive path: it
   * runs the same cleanup BEFORE exiting, so it works no matter how the process is stopped afterward.
   * Deliberately does NOT touch AgentProfiles' Chrome windows — those are meant to survive a restart.
   */
  public static shutdown(_req: Request, res: Response): void {
    const stopped = processRegistry.list();
    logger.info('SERVER_UI', `Shutdown requested — stopping ${stopped.length} tracked child process(es), then exiting.`);
    res.json({ success: true, stopped: stopped.map((s) => s.label) });
    processRegistry.killAll();
    setTimeout(() => process.exit(0), 300); // let the HTTP response flush before the process dies
  }
}
