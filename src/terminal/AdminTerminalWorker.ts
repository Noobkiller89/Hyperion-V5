/**
 * 🛡️ AdminTerminalWorker.ts
 * ============================================================================
 * Elevated UAC Administrator Terminal Worker & UIPI Bypass Service for Hyperion V5.
 * 
 * Runs on Power-Grid Port ~9904 (dynamic cascade).
 * Bypasses Windows UIPI (User Interface Privilege Isolation) to enable interaction
 * with elevated system applications, Task Manager, and administrative installers.
 * Authenticated locally via high-entropy token generated in DynamicCredentialManager.
 * ============================================================================
 */

import { safeEnv } from '../core/SafeEnv.js';
import http from 'node:http';
import { exec, execSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';

export interface AdminExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  elevated: boolean;
  durationMs: number;
}

export class AdminTerminalWorker {
  private static instance: AdminTerminalWorker;
  private server: http.Server | null = null;
  private authToken: string;
  private port = dynamicPortManager.getAllocatedPort('terminal_admin');
  private isRunning = false;

  private constructor() {
    this.authToken = crypto.randomBytes(24).toString('hex');
  }

  public static getInstance(): AdminTerminalWorker {
    if (!AdminTerminalWorker.instance) {
      AdminTerminalWorker.instance = new AdminTerminalWorker();
    }
    return AdminTerminalWorker.instance;
  }

  public getAuthToken(): string {
    return this.authToken;
  }

  public getPort(): number {
    return this.port;
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Check if the current process has administrative / elevated privileges.
   * On Windows, fltmc or 'net session' exits with 0 only if running elevated.
   */
  public isProcessElevated(): boolean {
    if (process.platform !== 'win32') {
      return process.getuid ? process.getuid() === 0 : false;
    }
    try {
      execSync('fltmc.exe', { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Start the HTTP Admin Terminal Worker on the terminal_admin port.
   */
  public async start(port = dynamicPortManager.getAllocatedPort('terminal_admin')): Promise<boolean> {
    if (this.isRunning && this.server) {
      return true;
    }

    this.port = port;

    return new Promise((resolve) => {
      this.server = http.createServer((req, res) => {
        const url = req.url || '';
        const authHeader = req.headers['x-hyperion-admin-token'] || req.headers['authorization'];

        // CORS & headers
        res.setHeader('Access-Control-Allow-Origin', '127.0.0.1');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Hyperion-Admin-Token, Authorization');
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'OPTIONS') {
          res.writeHead(200);
          res.end();
          return;
        }

        if (url === '/health' && req.method === 'GET') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              status: 'ok',
              port: this.port,
              elevated: this.isProcessElevated(),
              version: '5.0.0',
            })
          );
          return;
        }

        // Validate security token for all privileged endpoints
        const tokenMatches =
          authHeader === this.authToken ||
          authHeader === `Bearer ${this.authToken}`;

        if (!tokenMatches) {
          res.writeHead(401);
          res.end(JSON.stringify({ error: 'Unauthorized: Invalid Admin Token' }));
          return;
        }

        if (url === '/elevation' && req.method === 'GET') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              elevated: this.isProcessElevated(),
              integrityLevel: this.isProcessElevated() ? 'High / Administrator' : 'Medium / Standard User',
              uipiBypassCapable: this.isProcessElevated(),
            })
          );
          return;
        }

        if (url === '/exec' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });

          req.on('end', async () => {
            try {
              const payload = JSON.parse(body || '{}');
              const command = payload.command;
              const cwd = payload.cwd || process.cwd();

              if (!command) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'Missing command' }));
                return;
              }

              const result = await this.executeCommand(command, cwd);
              res.writeHead(200);
              res.end(JSON.stringify(result));
            } catch (parseErr: any) {
              res.writeHead(400);
              res.end(JSON.stringify({ error: parseErr.message }));
            }
          });
          return;
        }

        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not Found' }));
      });

      this.server.on('error', (err: any) => {
        logger.warn('TERMINAL', `AdminTerminalWorker error on port ${this.port}: ${err.message}`);
        this.isRunning = false;
        resolve(false);
      });

      this.server.listen(this.port, '127.0.0.1', () => {
        this.isRunning = true;
        logger.info('TERMINAL', `AdminTerminalWorker online on http://127.0.0.1:${this.port} (UIPI Bypass Ready)`);
        resolve(true);
      });
    });
  }

  /**
   * Stop the Admin Terminal Worker HTTP server.
   */
  public async stop(): Promise<void> {
    if (!this.server) {
      this.isRunning = false;
      return;
    }

    return new Promise((resolve) => {
      this.server?.close(() => {
        this.isRunning = false;
        this.server = null;
        logger.info('TERMINAL', 'AdminTerminalWorker offline');
        resolve();
      });
    });
  }

  /**
   * Internal command executor with elevation and duration tracking.
   */
  public executeCommand(command: string, cwd = process.cwd(), shell: 'cmd' | 'powershell' = 'cmd'): Promise<AdminExecutionResult> {
    const startTime = Date.now();
    const isElevated = this.isProcessElevated();

    return new Promise((resolve) => {
      exec(
        command,
        {
          cwd,
          shell: process.platform === 'win32' ? (shell === 'powershell' ? 'powershell.exe' : 'cmd.exe') : '/bin/bash',
          env: safeEnv({ PYTHONIOENCODING: 'utf-8' }),
          timeout: 30000,
        },
        (error, stdout, stderr) => {
          resolve({
            stdout: stdout ? stdout.toString() : '',
            stderr: stderr ? stderr.toString() : (error ? error.message : ''),
            exitCode: error && typeof error.code === 'number' ? error.code : (error ? 1 : 0),
            elevated: isElevated,
            durationMs: Date.now() - startTime,
          });
        }
      );
    });
  }
}

export const adminTerminalWorker = AdminTerminalWorker.getInstance();
