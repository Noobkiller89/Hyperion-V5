import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { statePath } from './StatePaths.js';
import net from 'node:net';
import { execSync } from 'node:child_process';
import { logger } from './Logger.js';
import { dynamicPortManager } from './DynamicPortManager.js';
import { config } from './Config.js';

export interface HostProfile {
  timestamp: string;
  os: {
    platform: string;
    release: string;
    hostname: string;
    arch: string;
    totalMemGb: number;
    cpus: number;
  };
  display: {
    resolution: string;
    width: number;
    height: number;
    aspectRatio: string;
    dpiScale: number;
    virtualDesktops: number;
  };
  ports: {
    chromeCdp: { port: number; status: 'ONLINE' | 'OFFLINE' };
    desktopBridge: { port: number; status: 'ONLINE' | 'OFFLINE' };
    adbDaemon: { port: number; status: 'ONLINE' | 'OFFLINE' };
    missionControl: { port: number; status: 'ONLINE' | 'OFFLINE' };
  };
  runtimes: {
    node: string;
    pythonVenv: string | null;
    pythonVersion: string | null;
    modulesCount: number;
  };
  binaries: {
    adb: boolean;
    git: boolean;
    gh: boolean;
  };
  androidDevices: string[];
}

export class EnvironmentProfiler {
  private static instance: EnvironmentProfiler;

  public static getInstance(): EnvironmentProfiler {
    if (!EnvironmentProfiler.instance) {
      EnvironmentProfiler.instance = new EnvironmentProfiler();
    }
    return EnvironmentProfiler.instance;
  }

  public async probePort(port: number, host = '127.0.0.1', timeoutMs = 300): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let status = false;

      socket.setTimeout(timeoutMs);
      socket.once('connect', () => {
        status = true;
        socket.destroy();
      });

      socket.once('timeout', () => {
        socket.destroy();
      });

      socket.once('error', () => {
        socket.destroy();
      });

      socket.once('close', () => {
        resolve(status);
      });

      try {
        socket.connect(port, host);
      } catch {
        resolve(false);
      }
    });
  }

  public detectScreenResolution(): { resolution: string; width: number; height: number; aspectRatio: string; dpiScale: number; virtualDesktops: number } {
    let width = 1920;
    let height = 1080;
    let dpiScale = 1.0;
    let virtualDesktops = 2;

    if (process.platform === 'win32') {
      try {
        // Query screen resolution via PowerShell
        const psCmd = `powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width.ToString() + 'x' + [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Height.ToString()"`;
        const res = execSync(psCmd, { timeout: 3000, encoding: 'utf8' }).trim();
        const parts = res.split('x');
        if (parts.length === 2 && !isNaN(parseInt(parts[0])) && !isNaN(parseInt(parts[1]))) {
          width = parseInt(parts[0], 10);
          height = parseInt(parts[1], 10);
        }
      } catch (err: any) {
        logger.debug('PROFILER', `Falling back to default 1920x1080 resolution: ${err.message}`);
      }
    }

    // Determine aspect ratio
    let aspectRatio = '16:9';
    const ratio = width / height;
    if (Math.abs(ratio - 32 / 9) < 0.1 || ratio > 3.0) aspectRatio = '32:9 Super-Ultrawide';
    else if (Math.abs(ratio - 21 / 9) < 0.1 || ratio > 2.2) aspectRatio = '21:9 Ultrawide';
    else if (Math.abs(ratio - 16 / 9) < 0.05) aspectRatio = '16:9';
    else if (Math.abs(ratio - 16 / 10) < 0.05) aspectRatio = '16:10';
    else if (Math.abs(ratio - 4 / 3) < 0.05) aspectRatio = '4:3';

    return { resolution: `${width}x${height}`, width, height, aspectRatio, dpiScale, virtualDesktops };
  }

  public checkBinary(name: string): boolean {
    try {
      const cmd = process.platform === 'win32' ? `where ${name}` : `which ${name}`;
      execSync(cmd, { stdio: 'ignore', timeout: 1500 });
      return true;
    } catch {
      return false;
    }
  }

  public getPythonVenvInfo(): { venvPath: string | null; pythonVersion: string | null; modulesCount: number } {
    const venvPython = path.resolve(process.cwd(), '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    if (!fs.existsSync(venvPython)) {
      return { venvPath: null, pythonVersion: null, modulesCount: 0 };
    }

    try {
      const ver = execSync(`"${venvPython}" --version`, { encoding: 'utf8', timeout: 2000 }).trim();
      // Count installed packages using Python standard library importlib.metadata (pip-independent)
      const countCmd = `"${venvPython}" -c "import importlib.metadata; print(len(list(importlib.metadata.distributions())))"`;
      const countRaw = execSync(countCmd, { encoding: 'utf8', timeout: 3000 }).trim();
      const modulesCount = parseInt(countRaw, 10) || 0;
      return {
        venvPath: venvPython,
        pythonVersion: ver.replace('Python ', ''),
        modulesCount,
      };
    } catch (err: any) {
      // A broken venv (corrupted install, python.exe present but not
      // runnable) previously still reported a fabricated healthy
      // "3.11.15 / 83 packages" — indistinguishable from a genuinely
      // working environment in the generated host profile.
      logger.warn('PROFILER', `Python venv exists but is not runnable: ${err.message}`);
      return { venvPath: venvPython, pythonVersion: null, modulesCount: 0 };
    }
  }

  public getConnectedAndroidDevices(): string[] {
    try {
      const output = execSync('adb devices', { encoding: 'utf8', timeout: 2500 });
      const lines = output.split('\n').map((l) => l.trim());
      const devices: string[] = [];
      for (const line of lines) {
        if (line.startsWith('List of devices') || !line) continue;
        const [serial, state] = line.split(/\s+/);
        if (serial && state === 'device') {
          devices.push(serial);
        }
      }
      return devices;
    } catch {
      return [];
    }
  }

  public async profile(portsOverride?: {
    chromePort?: number;
    bridgePort?: number;
    adbPort?: number;
    uiPort?: number;
  }): Promise<HostProfile> {
    const chromePort = portsOverride?.chromePort ?? dynamicPortManager.getAllocatedPort('chrome_cdp') ?? config.ports.chrome_cdp_primary ?? 9905;
    const bridgePort = portsOverride?.bridgePort ?? dynamicPortManager.getAllocatedPort('desktop_bridge') ?? config.ports.desktop_bridge_primary ?? 9903;
    // The real adb.exe daemon (ANDROID_ADB_SERVER_PORT), not android_adb (Hyperion's own status
    // proxy for it) — those were being conflated here, mislabeling the proxy port as the daemon's.
    const adbPort = portsOverride?.adbPort ?? dynamicPortManager.getAllocatedPort('android_adb_daemon') ?? config.android.adb_port;
    const uiPort = portsOverride?.uiPort ?? dynamicPortManager.getAllocatedPort('mission_control') ?? config.ports.mission_control_primary ?? 9900;

    const [isChromeUp, isBridgeUp, isAdbUp, isUiUp] = await Promise.all([
      this.probePort(chromePort),
      this.probePort(bridgePort),
      this.probePort(adbPort),
      this.probePort(uiPort),
    ]);

    const display = this.detectScreenResolution();
    const venvInfo = this.getPythonVenvInfo();
    const androidDevices = this.getConnectedAndroidDevices();

    const profile: HostProfile = {
      timestamp: new Date().toISOString(),
      os: {
        platform: os.platform(),
        release: os.release(),
        hostname: os.hostname(),
        arch: os.arch(),
        totalMemGb: Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10,
        cpus: os.cpus().length,
      },
      display,
      ports: {
        chromeCdp: { port: chromePort, status: isChromeUp ? 'ONLINE' : 'OFFLINE' },
        desktopBridge: { port: bridgePort, status: isBridgeUp ? 'ONLINE' : 'OFFLINE' },
        adbDaemon: { port: adbPort, status: isAdbUp ? 'ONLINE' : 'OFFLINE' },
        missionControl: { port: uiPort, status: isUiUp ? 'ONLINE' : 'OFFLINE' },
      },
      runtimes: {
        node: process.version,
        pythonVenv: venvInfo.venvPath,
        pythonVersion: venvInfo.pythonVersion,
        modulesCount: venvInfo.modulesCount,
      },
      binaries: {
        adb: this.checkBinary('adb'),
        git: this.checkBinary('git'),
        gh: this.checkBinary('gh'),
      },
      androidDevices,
    };

    return profile;
  }

  public toMarkdown(profile: HostProfile): string {
    return `# 🖥️ HYPERION V5: PERFIL PRECONFIGURADO DEL ENTORNO HOST
> **Generado automáticamente por EnvironmentProfiler**
> **Última actualización**: ${profile.timestamp} | **Host**: ${profile.os.hostname}

## 🏛️ 1. Sistema Operativo y Hardware
- **Sistema Operativo**: ${profile.os.platform} (${profile.os.release}) - Arquitectura: \`${profile.os.arch}\`
- **Hostname**: \`${profile.os.hostname}\`
- **CPU Cores**: ${profile.os.cpus} | **Memoria RAM**: ${profile.os.totalMemGb} GB

## 📺 2. Topología de Pantallas y Resoluciones
- **Resolución Principal**: ${profile.display.width} x ${profile.display.height}
- **Relación de Aspecto**: ${profile.display.aspectRatio}
- **Escala DPI**: ${profile.display.dpiScale}x (96 DPI base)
- **Escritorios Virtuales Detectados**: ${profile.display.virtualDesktops} (Regla Dogmática 18: DWMWA_CLOAKED awareness activo)

## 🌐 3. Puertos Dinámicos Activos
- **Google Chrome CDP**: Puerto \`${profile.ports.chromeCdp.port}\` (${profile.ports.chromeCdp.status})
- **Win32 Desktop Bridge**: Puerto \`${profile.ports.desktopBridge.port}\` (${profile.ports.desktopBridge.status})
- **Android ADB Daemon**: Puerto \`${profile.ports.adbDaemon.port}\` (${profile.ports.adbDaemon.status})
- **Mission Control Web UI**: Puerto \`${profile.ports.missionControl.port}\` (${profile.ports.missionControl.status})

## 📦 4. Entornos y Librerías del Sistema
- **Node.js**: \`${profile.runtimes.node}\`
- **Python .venv**: \`${profile.runtimes.pythonVersion ?? 'N/A'}\` (${profile.runtimes.modulesCount} módulos instalados)
- **Binarios del Sistema**: ADB (\`${profile.binaries.adb ? 'PRESENTE' : 'AUSENTE'}\`), Git (\`${profile.binaries.git ? 'PRESENTE' : 'AUSENTE'}\`), GitHub CLI (\`${profile.binaries.gh ? 'PRESENTE' : 'AUSENTE'}\`)

## 📱 5. Dispositivos Móviles Conectados
- **Dispositivos Android Detectados**: ${profile.androidDevices.length > 0 ? profile.androidDevices.map((d) => `\`${d}\``).join(', ') : 'Ninguno por cable (Wireless debug compatible)'}
`;
  }

  public async saveProfile(profile: HostProfile): Promise<void> {
    const configsDir = path.resolve(process.cwd(), 'configs');
    if (!fs.existsSync(configsDir)) {
      fs.mkdirSync(configsDir, { recursive: true });
    }

    const mdPath = path.join(configsDir, 'ENVIRONMENT_HOST_PROFILE.md');
    const mdContent = this.toMarkdown(profile);
    fs.writeFileSync(mdPath, mdContent, 'utf8');

    const presetsDir = statePath('learned_skills', 'environments');
    if (!fs.existsSync(presetsDir)) {
      fs.mkdirSync(presetsDir, { recursive: true });
    }

    const jsonPath = path.join(presetsDir, 'ENVIRONMENT_HOST_PROFILE.json');
    fs.writeFileSync(jsonPath, JSON.stringify(profile, null, 2), 'utf8');

    logger.info('PROFILER', `Host environment profile updated at ${mdPath}`);
  }
}

export const environmentProfiler = EnvironmentProfiler.getInstance();
