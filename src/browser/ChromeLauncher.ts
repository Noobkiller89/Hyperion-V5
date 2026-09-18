import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { logger } from '../core/Logger.js';
import { profileCloner } from './ProfileCloner.js';

export interface LaunchOptions {
  port?: number;
  userDataDir?: string;
  headless?: boolean;
  urls?: string[];
  timeoutMs?: number;
}

export class ChromeLauncher {
  private static instance: ChromeLauncher;

  public static getInstance(): ChromeLauncher {
    if (!ChromeLauncher.instance) {
      ChromeLauncher.instance = new ChromeLauncher();
    }
    return ChromeLauncher.instance;
  }

  public findChromeBinary(): string | null {
    if (process.platform === 'win32') {
      const candidates = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || 'C:\\Users\\Default\\AppData\\Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      ];

      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    } else if (process.platform === 'darwin') {
      const macPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
      if (fs.existsSync(macPath)) return macPath;
    } else {
      const linuxCandidates = ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
      for (const candidate of linuxCandidates) {
        if (fs.existsSync(candidate)) return candidate;
      }
    }
    return null;
  }

  public async isCdpReady(port: number, timeoutMs = 1000): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(
        {
          host: '127.0.0.1',
          port,
          path: '/json/version',
          timeout: timeoutMs,
        },
        (res) => {
          if (res.statusCode === 200) {
            resolve(true);
          } else {
            resolve(false);
          }
          res.resume();
        }
      );

      req.on('error', () => {
        resolve(false);
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  public async launchIsolated(options?: LaunchOptions): Promise<{ port: number; profileDir: string; pid?: number }> {
    const port = options?.port || 9222;
    const timeoutMs = options?.timeoutMs || 8000;

    // 1. Check if Chrome CDP is already listening on this port
    const alreadyReady = await this.isCdpReady(port, 800);
    if (alreadyReady) {
      logger.info('CHROME_LAUNCHER', `Chrome CDP is already active and listening on port ${port}. Zero-Taskkill honored.`);
      return { port, profileDir: profileCloner.getTargetProfilePath(port) };
    }

    // 2. Locate chrome.exe
    const chromePath = this.findChromeBinary();
    if (!chromePath) {
      throw new Error('Google Chrome executable not found on host machine. Please verify Chrome installation.');
    }

    // 3. Seed isolated profile
    const profileDir = options?.userDataDir || profileCloner.seedProfileIfNew(port);

    // 4. Construct isolated arguments
    const args = [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      '--remote-allow-origins=*',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-features=Translate',
      '--disable-popup-blocking',
    ];

    if (options?.headless) {
      args.push('--headless=new');
    }

    if (options?.urls && options.urls.length > 0) {
      args.push(...options.urls);
    }

    logger.info('CHROME_LAUNCHER', `Spawning isolated Chrome on port ${port} from ${chromePath}...`);

    const proc = spawn(chromePath, args, {
      detached: true,
      stdio: 'ignore',
    });

    proc.unref();

    // 5. Poll until CDP /json/version responds
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const ready = await this.isCdpReady(port, 500);
      if (ready) {
        logger.info('CHROME_LAUNCHER', `Chrome CDP successfully established and listening on port ${port} in ${Date.now() - startTime}ms`);
        return { port, profileDir, pid: proc.pid };
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    throw new Error(`Timed out waiting for Chrome CDP on port ${port} after ${timeoutMs}ms`);
  }
}

export const chromeLauncher = ChromeLauncher.getInstance();
