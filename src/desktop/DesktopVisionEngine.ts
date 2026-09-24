import { runPythonScript } from '../core/PythonRunner.js';
import fs from 'node:fs';
import { pyAutoGuiEngine } from './PyAutoGuiEngine.js';
import { terminalEngine } from '../terminal/TerminalEngine.js';
import { logger } from '../core/Logger.js';

export interface TemplateMatchResult {
  found: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  confidence?: number;
}

export interface PixelColorResult {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  hex: string;
}

export class DesktopVisionEngine {
  private static instance: DesktopVisionEngine;

  private constructor() {}

  public static getInstance(): DesktopVisionEngine {
    if (!DesktopVisionEngine.instance) {
      DesktopVisionEngine.instance = new DesktopVisionEngine();
    }
    return DesktopVisionEngine.instance;
  }

  /**
   * Fast screen capture via MSS in memory (sub-15ms latency).
   */
  public async captureScreenFast(): Promise<{ width: number; height: number; base64: string }> {
    return pyAutoGuiEngine.screenshotFast();
  }

  /**
   * Inspect color of a single pixel on screen.
   */
  public async getPixelColor(x: number, y: number): Promise<PixelColorResult> {
    const res = await pyAutoGuiEngine.getPixelColor(x, y);
    return {
      x,
      y,
      r: res.r,
      g: res.g,
      b: res.b,
      hex: res.hex,
    };
  }

  /**
   * Locate an image template on screen using OpenCV template matching (cv2.matchTemplate).
   */
  public async locateOnScreen(
    templatePath: string,
    confidence: number = 0.8,
    grayscale: boolean = false
  ): Promise<TemplateMatchResult> {
    logger.info('DESKTOP_VISION', `Locating template: ${templatePath} (conf: ${confidence})`);

    if (!fs.existsSync(templatePath)) {
      logger.info('DESKTOP_VISION', `Template file does not exist: ${templatePath}`);
      return { found: false, confidence: 0 };
    }

    try {
      const res = await pyAutoGuiEngine.locateImage(templatePath, confidence);
      return {
        found: !!res.found,
        x: res.x,
        y: res.y,
        width: res.width,
        height: res.height,
        confidence: res.confidence,
      };
    } catch (err: any) {
      logger.warn('DESKTOP_VISION', `Template locate failed: ${err.message}`);
      return { found: false, confidence: 0 };
    }
  }

  /**
   * Locate all occurrences of a template on screen exceeding confidence threshold.
   */
  public async locateAllOnScreen(
    templatePath: string,
    confidence: number = 0.8
  ): Promise<Array<{ x: number; y: number; width: number; height: number; confidence: number }>> {
    logger.info('DESKTOP_VISION', `Locating all occurrences of: ${templatePath}`);

    if (!fs.existsSync(templatePath)) {
      logger.info('DESKTOP_VISION', `Template file does not exist: ${templatePath}`);
      return [];
    }

    const pythonScript = `
import cv2, numpy as np, mss, json, sys, os

template_path = r"${templatePath.replace(/"/g, '\\"')}"
template = cv2.imread(template_path)
th, tw = template.shape[:2]

with mss.mss() as sct:
    screenshot = np.array(sct.grab(sct.monitors[1]))
    screen = cv2.cvtColor(screenshot, cv2.COLOR_BGRA2BGR)

result = cv2.matchTemplate(screen, template, cv2.TM_CCOEFF_NORMED)
locs = np.where(result >= ${confidence})

matches = []
seen = []
for pt in zip(*locs[::-1]):
    # Non-maximum suppression cluster
    cx = int(pt[0] + tw / 2)
    cy = int(pt[1] + th / 2)
    if any(abs(cx - s[0]) < 10 and abs(cy - s[1]) < 10 for s in seen):
        continue
    seen.append((cx, cy))
    matches.append({
        "x": cx,
        "y": cy,
        "width": tw,
        "height": th,
        "confidence": float(result[pt[1], pt[0]])
    })

print(json.dumps(matches))
`;

    try {
      const res = await runPythonScript(pythonScript);
      return JSON.parse(res.stdout || '[]');
    } catch {
      return [];
    }
  }
}

export const desktopVisionEngine = DesktopVisionEngine.getInstance();
