import fs from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { logger } from '../core/Logger.js';

export interface MousePosResult {
  x: number;
  y: number;
}

export interface LocateImageResult {
  found: boolean;
  confidence: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface PixelColorResult {
  r: number;
  g: number;
  b: number;
  hex: string;
}

export class PyAutoGuiEngine {
  private static instance: PyAutoGuiEngine;
  private workerScript: string;
  private pythonExe: string;

  private constructor() {
    this.workerScript = path.resolve(process.cwd(), 'src', 'desktop', 'py_bridge', 'pyautogui_worker.py');
    // Prefer .venv python if available
    const venvPython = path.resolve(process.cwd(), '.venv', 'Scripts', 'python.exe');
    this.pythonExe = fs.existsSync(venvPython) ? venvPython : process.platform === 'win32' ? 'python' : 'python3';
  }

  public static getInstance(): PyAutoGuiEngine {
    if (!PyAutoGuiEngine.instance) {
      PyAutoGuiEngine.instance = new PyAutoGuiEngine();
    }
    return PyAutoGuiEngine.instance;
  }

  private async executeWorkerCommand(action: string, params: Record<string, any> = {}): Promise<any> {
    return new Promise((resolve, reject) => {
      const child = spawn(this.pythonExe, [this.workerScript], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });

      let stdout = '';
      let stderr = '';

      // A missing interpreter or a hung worker must fail fast with a clear error, never hang the caller.
      child.on('error', (err) => reject(new Error(`Could not start the Python worker (${this.pythonExe}): ${err.message}. Run "npm run setup" to install the Python environment.`)));
      const guard = setTimeout(() => {
        child.kill();
        reject(new Error(`PyAutoGUI worker timed out running "${action}"`));
      }, 30000);
      child.on('close', () => clearTimeout(guard));

      child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
      child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });

      child.on('close', (code) => {
        if (code !== 0 && !stdout) {
          logger.warn('PYAUTOGUI', `Worker error: ${stderr}`);
          reject(new Error(`PyAutoGUI worker exited with code ${code}: ${stderr}`));
          return;
        }
        try {
          const lines = stdout.split('\n').map(l => l.trim()).filter(l => l.startsWith('{'));
          const jsonLine = lines.length > 0 ? lines[lines.length - 1] : stdout.trim();
          const res = JSON.parse(jsonLine);
          if (res.status === 'error') {
            reject(new Error(res.message));
          } else {
            resolve(res);
          }
        } catch (e: any) {
          reject(new Error(`Failed to parse worker output: ${stdout || stderr}`));
        }
      });

      const payload = JSON.stringify({ action, params });
      child.stdin.write(payload);
      child.stdin.end();
    });
  }

  public async getMousePosition(): Promise<MousePosResult> {
    const res = await this.executeWorkerCommand('mouse_pos');
    return { x: res.x, y: res.y };
  }

  public async mouseMove(x: number, y: number, duration = 0.25, smooth = true): Promise<{ x: number; y: number }> {
    logger.info('PYAUTOGUI', `Moving mouse to (${x}, ${y}) [smooth=${smooth}, duration=${duration}s]`);
    return this.executeWorkerCommand('mouse_move', { x, y, duration, smooth });
  }

  public async mouseClick(
    x?: number,
    y?: number,
    button: 'left' | 'right' | 'middle' = 'left',
    clicks = 1,
    interval = 0.05
  ): Promise<boolean> {
    logger.info('PYAUTOGUI', `Mouse click ${button} x${clicks} at (${x ?? 'cur'}, ${y ?? 'cur'})`);
    await this.executeWorkerCommand('mouse_click', { x, y, button, clicks, interval });
    return true;
  }

  public async mouseDrag(fromX: number, fromY: number, toX: number, toY: number, duration = 0.4): Promise<boolean> {
    logger.info('PYAUTOGUI', `Dragging mouse from (${fromX}, ${fromY}) to (${toX}, ${toY})`);
    await this.executeWorkerCommand('mouse_drag', { from_x: fromX, from_y: fromY, to_x: toX, to_y: toY, duration });
    return true;
  }

  public async mouseScroll(clicks: number, x?: number, y?: number): Promise<boolean> {
    await this.executeWorkerCommand('mouse_scroll', { clicks, x, y });
    return true;
  }

  public async keyboardType(text: string, interval = 0.04): Promise<boolean> {
    await this.executeWorkerCommand('type_text', { text, interval });
    return true;
  }

  public async keyboardHotkey(keys: string[]): Promise<boolean> {
    logger.info('PYAUTOGUI', `Pressing hotkey: [${keys.join(' + ')}]`);
    await this.executeWorkerCommand('hotkey', { keys });
    return true;
  }

  public async locateImage(templatePath: string, confidence = 0.8, region?: [number, number, number, number]): Promise<LocateImageResult> {
    logger.info('VISION', `Locating template: ${templatePath} [confidence=${confidence}]`);
    return this.executeWorkerCommand('locate_image', { template_path: templatePath, confidence, region });
  }

  public async getPixelColor(x: number, y: number): Promise<PixelColorResult> {
    return this.executeWorkerCommand('pixel_color', { x, y });
  }

  public async screenshotFast(): Promise<{ width: number; height: number; base64: string }> {
    return this.executeWorkerCommand('screenshot_fast');
  }

  public async windowControl(hwnd: number, subaction: 'minimize' | 'maximize' | 'restore' | 'close' | 'focus'): Promise<boolean> {
    await this.executeWorkerCommand('window_control', { hwnd, subaction });
    return true;
  }
}

export const pyAutoGuiEngine = PyAutoGuiEngine.getInstance();
