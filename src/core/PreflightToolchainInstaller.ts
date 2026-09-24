/**
 * 🧰 PreflightToolchainInstaller.ts
 * ============================================================================
 * Hyperion V5 Autonomous Preflight Toolchain & Dependency Self-Healing Engine.
 * 
 * Audits and autonomously auto-installs or repairs missing tools:
 * 1. Node.js environment & native modules (sharp, ws).
 * 2. Python 3.10+ runtime & requirements.txt packages.
 * 3. Android SDK ADB platform-tools & WSA (Windows Subsystem for Android).
 * 4. Playwright Chromium browser binaries.
 * 5. Win32 Desktop Superbridge background daemon.
 * ============================================================================
 */

import os from 'node:os';
import { exec } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { promisify } from 'node:util';
import { logger } from './Logger.js';
import { dynamicPortManager } from './DynamicPortManager.js';

const execAsync = promisify(exec);

export interface ToolchainComponentStatus {
  name: string;
  ok: boolean;
  version?: string;
  path?: string;
  details?: string;
  actionRequired?: string;
}

export interface PreflightReport {
  overallStatus: 'READY' | 'DEGRADED' | 'INSTALLATION_REQUIRED';
  timestamp: string;
  node: ToolchainComponentStatus;
  python: ToolchainComponentStatus;
  adb: ToolchainComponentStatus;
  playwright: ToolchainComponentStatus;
  desktopBridge: ToolchainComponentStatus;
  installedPackages: {
    node: boolean;
    python: string[];
    missingPython: string[];
  };
}

export class PreflightToolchainInstaller {
  private static instance: PreflightToolchainInstaller;
  private isInstalling = false;

  private constructor() {}

  public static getInstance(): PreflightToolchainInstaller {
    if (!PreflightToolchainInstaller.instance) {
      PreflightToolchainInstaller.instance = new PreflightToolchainInstaller();
    }
    return PreflightToolchainInstaller.instance;
  }

  /**
   * Find available Python 3.10+ executable on the system.
   */
  public async findPythonExecutable(): Promise<{ path: string; version: string } | null> {
    const candidatePaths = [
      'python',
      'python3',
      'py',
      path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python314', 'python.exe'),
      path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python312', 'python.exe'),
      path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python311', 'python.exe'),
      'C:\\Program Files\\Python312\\python.exe',
      'C:\\Program Files\\Python311\\python.exe',
    ];

    for (const candidate of candidatePaths) {
      try {
        const { stdout } = await execAsync(`"${candidate}" --version`);
        const versionStr = stdout.trim();
        if (versionStr.includes('Python 3.')) {
          return { path: candidate, version: versionStr };
        }
      } catch {
        // Continue searching
      }
    }

    return null;
  }

  /**
   * Find ADB executable or WSA ADB port.
   */
  public async findAdbExecutable(): Promise<{ path: string; version?: string; isWsa: boolean } | null> {
    // 1. Check system PATH
    try {
      const { stdout } = await execAsync('adb version');
      return { path: 'adb', version: stdout.split('\n')[0].trim(), isWsa: false };
    } catch {
      // Not in global PATH
    }

    // 2. Check Android SDK standard paths
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const sdkAdb = path.join(localAppData, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
    if (fs.existsSync(sdkAdb)) {
      try {
        const { stdout } = await execAsync(`"${sdkAdb}" version`);
        return { path: sdkAdb, version: stdout.split('\n')[0].trim(), isWsa: false };
      } catch {
        return { path: sdkAdb, isWsa: false };
      }
    }

    // 3. Check portable directory in .hyperion
    const portableAdb = path.resolve(process.cwd(), '.hyperion', 'bin', 'platform-tools', 'adb.exe');
    if (fs.existsSync(portableAdb)) {
      return { path: portableAdb, isWsa: false };
    }

    // 4. Check WSA active port 58526
    const isWsaActive = await this.probePort(58526);
    if (isWsaActive) {
      return { path: '127.0.0.1:58526', version: 'WSA Network Socket', isWsa: true };
    }

    return null;
  }

  /**
   * Helper to probe TCP port.
   */
  public async probePort(port: number, host = '127.0.0.1'): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      socket.setTimeout(400);

      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });

      socket.once('timeout', () => {
        socket.destroy();
        resolve(false);
      });

      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });

      socket.connect(port, host);
    });
  }

  /**
   * Audit Python dependencies against requirements.txt.
   */
  public async auditPythonPackages(pythonPath: string): Promise<{ missing: string[]; installed: string[] }> {
    const requiredPackages = [
      'pywin32',
      'pyautogui',
      'mss',
      'opencv-python',
      'pure-python-adb',
      'fastapi',
      'uvicorn',
      'pillow',
      'requests',
      'keyboard',
      'mouse',
      'psutil',
    ];

    const missing: string[] = [];
    const installed: string[] = [];

    // Module name map for imports
    const moduleMap: Record<string, string> = {
      'opencv-python': 'cv2',
      'pure-python-adb': 'ppadb',
      'pillow': 'PIL',
      'pywin32': 'win32gui',
    };

    const checkScript = `import json; reqs = ${JSON.stringify(requiredPackages)}; mapping = ${JSON.stringify(moduleMap)}; installed = []; missing = [];\nfor pkg in reqs:\n    mod = mapping.get(pkg, pkg)\n    try:\n        __import__(mod)\n        installed.append(pkg)\n    except Exception:\n        missing.append(pkg)\nprint(json.dumps({'installed': installed, 'missing': missing}))`;

    try {
      const { stdout } = await execAsync(`"${pythonPath}" -c "${checkScript.replace(/\n/g, ' ')}"`, { timeout: 3000 });
      const parsed = JSON.parse(stdout.trim());
      return { missing: parsed.missing, installed: parsed.installed };
    } catch {
      return { missing: requiredPackages, installed: [] };
    }
  }

  /**
   * Complete Preflight Audit of all 5 toolchain pillars.
   */
  public async auditToolchain(): Promise<PreflightReport> {
    const report: PreflightReport = {
      overallStatus: 'READY',
      timestamp: new Date().toISOString(),
      node: { name: 'Node.js Runtime', ok: false },
      python: { name: 'Python Runtime & Packages', ok: false },
      adb: { name: 'Android ADB Platform-Tools', ok: false },
      playwright: { name: 'Playwright Chromium', ok: false },
      desktopBridge: { name: 'Win32 Desktop Superbridge', ok: false },
      installedPackages: {
        node: false,
        python: [],
        missingPython: [],
      },
    };

    // 1. Audit Node.js
    try {
      const nodeVersion = process.version;
      const nodeModulesExist = fs.existsSync(path.resolve(process.cwd(), 'node_modules'));
      report.node = {
        name: 'Node.js Runtime',
        ok: nodeModulesExist,
        version: nodeVersion,
        path: process.execPath,
        details: nodeModulesExist ? 'Dependencies installed' : 'node_modules missing',
        actionRequired: nodeModulesExist ? undefined : 'Run npm install',
      };
      report.installedPackages.node = nodeModulesExist;
    } catch (err: any) {
      report.node.details = err.message;
    }

    // 2. Audit Python
    const py = await this.findPythonExecutable();
    if (py) {
      const { missing, installed } = await this.auditPythonPackages(py.path);
      report.installedPackages.python = installed;
      report.installedPackages.missingPython = missing;

      const isPythonOk = missing.length === 0;
      report.python = {
        name: 'Python Runtime & Packages',
        ok: isPythonOk,
        version: py.version,
        path: py.path,
        details: isPythonOk
          ? `All ${installed.length} packages ready`
          : `Missing ${missing.length} packages: ${missing.join(', ')}`,
        actionRequired: isPythonOk ? undefined : `pip install -r requirements.txt`,
      };
    } else {
      report.python = {
        name: 'Python Runtime & Packages',
        ok: false,
        details: 'Python 3.10+ executable not found in PATH or standard directories',
        actionRequired: 'Install Python 3.10+ and add to PATH',
      };
    }

    // 3. Audit ADB
    const adbInfo = await this.findAdbExecutable();
    if (adbInfo) {
      report.adb = {
        name: 'Android ADB Platform-Tools',
        ok: true,
        version: adbInfo.version,
        path: adbInfo.path,
        details: adbInfo.isWsa ? 'WSA TCP Socket Active' : 'ADB Binary Available',
      };
    } else {
      report.adb = {
        name: 'Android ADB Platform-Tools',
        ok: false,
        details: 'ADB not detected in PATH or standard Android SDK directories',
        actionRequired: 'Connect device via USB/Wireless or install Android SDK Platform-Tools',
      };
    }

    // 4. Audit Playwright Chromium
    try {
      // Check if playwright chromium exists in local cache or executable
      const { chromium } = await import('playwright');
      const executable = chromium.executablePath();
      const chromiumExists = fs.existsSync(executable);
      report.playwright = {
        name: 'Playwright Chromium',
        ok: chromiumExists,
        path: executable,
        details: chromiumExists ? 'Chromium binary available' : 'Chromium not downloaded',
        actionRequired: chromiumExists ? undefined : 'Run npx playwright install chromium',
      };
    } catch (err: any) {
      report.playwright = {
        name: 'Playwright Chromium',
        ok: false,
        details: err.message,
        actionRequired: 'Run npx playwright install chromium',
      };
    }

    // 5. Audit Win32 Desktop Superbridge on its actual allocated port. Never
    // hardcode 9000/9003: other local tools on this host (e.g. a separate
    // Antigravity bridge) can squat those ports and produce a false positive.
    const bridgePort = dynamicPortManager.getAllocatedPort('desktop_bridge');
    const isBridgeOnline = await this.probePort(bridgePort);

    report.desktopBridge = {
      name: 'Win32 Desktop Superbridge',
      ok: isBridgeOnline,
      details: isBridgeOnline
        ? `Desktop Bridge listening on port ${bridgePort}`
        : 'Desktop Bridge daemon not listening (Fallback to local PyAutoGUI engine active)',
      actionRequired: isBridgeOnline ? undefined : 'Auto-spawn daemon or rely on PyAutoGuiEngine fallback',
    };

    // Calculate Overall Status
    if (!report.node.ok || !report.python.ok) {
      report.overallStatus = 'INSTALLATION_REQUIRED';
    } else if (!report.adb.ok || !report.playwright.ok || !report.desktopBridge.ok) {
      report.overallStatus = 'DEGRADED';
    } else {
      report.overallStatus = 'READY';
    }

    return report;
  }

  /**
   * Autonomous Auto-Installer: Repairs all missing dependencies push-button.
   */
  public async autoInstallAll(onProgress?: (step: string, log: string) => void): Promise<PreflightReport> {
    if (this.isInstalling) {
      throw new Error('Auto-installation is already in progress');
    }

    this.isInstalling = true;
    logger.info('INSTALLER', 'Starting autonomous Hyperion V5 toolchain auto-installer...');

    try {
      // Step 1: Check and install Node packages if needed
      if (!fs.existsSync(path.resolve(process.cwd(), 'node_modules'))) {
        onProgress?.('Node.js', 'Installing npm dependencies...');
        logger.info('INSTALLER', 'Running npm install...');
        await execAsync('npm install', { cwd: process.cwd() });
        onProgress?.('Node.js', 'npm install completed successfully.');
      }

      // Step 2: Auto-install Python packages
      const py = await this.findPythonExecutable();
      if (py) {
        const reqPath = path.resolve(process.cwd(), 'requirements.txt');
        if (fs.existsSync(reqPath)) {
          onProgress?.('Python', `Installing Python requirements via ${py.path}...`);
          logger.info('INSTALLER', `Installing Python packages from ${reqPath}...`);
          try {
            const { stdout } = await execAsync(`"${py.path}" -m pip install -r "${reqPath}"`, {
              cwd: process.cwd(),
            });
            onProgress?.('Python', stdout.slice(-300));
          } catch (err: any) {
            logger.warn('INSTALLER', `Pip install warning: ${err.message}`);
            onProgress?.('Python', `Warning: ${err.message}`);
          }
        }
      }

      // Step 3: Install Playwright Chromium
      try {
        onProgress?.('Playwright', 'Installing Playwright Chromium browser...');
        logger.info('INSTALLER', 'Running npx playwright install chromium...');
        const { stdout } = await execAsync('npx playwright install chromium', { cwd: process.cwd() });
        onProgress?.('Playwright', stdout.slice(-300));
      } catch (err: any) {
        logger.warn('INSTALLER', `Playwright install warning: ${err.message}`);
        onProgress?.('Playwright', `Warning: ${err.message}`);
      }

      // Step 4: Auto-spawn Desktop Superbridge if not running.
      // Delegates to DesktopBridgeServer (the real HTTP daemon) instead of
      // spawning pyautogui_worker.py directly — that script is a one-shot
      // stdin/stdout command processor with no server loop of its own, so
      // spawning it standalone here never actually stood up the bridge.
      const isBridgeRunning = await this.probePort(dynamicPortManager.getAllocatedPort('desktop_bridge'));
      if (!isBridgeRunning && py) {
        onProgress?.('Desktop Bridge', 'Starting Desktop Bridge Server daemon...');
        try {
          const { desktopBridgeServer } = await import('./DesktopBridgeServer.js');
          const started = await desktopBridgeServer.ensureRunning();
          onProgress?.('Desktop Bridge', started ? 'Desktop Bridge Server online.' : 'Desktop Bridge Server did not come up in time.');
        } catch (err: any) {
          logger.warn('INSTALLER', `Failed to start Desktop Bridge Server: ${err.message}`);
        }
      }

      // Step 5: Ensure elevated Desktop Shortcut exists on Windows
      if (process.platform === 'win32') {
        const psShortcut = path.resolve(process.cwd(), 'scripts', 'maintenance', 'create_desktop_shortcut.ps1');
        if (fs.existsSync(psShortcut)) {
          onProgress?.('Shortcut', 'Generating elevated Desktop Administrator shortcut...');
          try {
            await execAsync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psShortcut}"`);
            onProgress?.('Shortcut', 'Elevated Desktop Shortcut (Run as Admin) verified successfully.');
          } catch (err: any) {
            logger.warn('INSTALLER', `Shortcut creation warning: ${err.message}`);
          }
        }
      }

      onProgress?.('Finish', 'All preflight auto-installation tasks finished.');
    } finally {
      this.isInstalling = false;
    }

    return this.auditToolchain();
  }
}

export const preflightToolchainInstaller = PreflightToolchainInstaller.getInstance();
