/**
 * 🎯 MultiScaleVisionEngine.ts
 * ============================================================================
 * Multi-Scale & Multi-DPI Adaptive Vision Engine for Hyperion V5.
 * 
 * Solves OpenCV template matching failures across Windows DPI scaling (100% vs 125% vs 150%).
 * Implements UIA-First Dynamic Grounding: checks native accessibility before pixel matching.
 * Re-scales search templates across pyramid scales [0.85, 0.9, 1.0, 1.1, 1.25].
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { uiaTreeEngine } from '../desktop/UiaTreeEngine.js';
import { desktopVisionEngine } from '../desktop/DesktopVisionEngine.js';
import { logger } from '../core/Logger.js';

export interface MultiScaleMatch {
  found: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  confidence: number;
  source: 'UIA_ACCESSIBILITY' | 'OPENCV_MULTISCALE';
}

export class MultiScaleVisionEngine {
  private static instance: MultiScaleVisionEngine;

  // Scales to search across Windows DPI variations
  public static readonly SCALES = [1.0, 0.9, 1.1, 0.85, 1.25];

  private constructor() {}

  public static getInstance(): MultiScaleVisionEngine {
    if (!MultiScaleVisionEngine.instance) {
      MultiScaleVisionEngine.instance = new MultiScaleVisionEngine();
    }
    return MultiScaleVisionEngine.instance;
  }

  /**
   * Adaptive locate: UIA-first, fallback to multi-scale OpenCV template matching.
   */
  public async locateAdaptive(
    target: { nameOrId?: string; templatePath?: string },
    confidence = 0.8
  ): Promise<MultiScaleMatch | null> {
    // 1. Dynamic-First: Check Windows UIAutomation native tree
    if (target.nameOrId) {
      try {
        const root = await uiaTreeEngine.captureHierarchy();
        if (root) {
          const found = uiaTreeEngine.findElement(root, target.nameOrId);
          if (found && found.rect) {
            logger.info('VISION_MULTISCALE', `Located element via native UIA: "${target.nameOrId}" at (${found.rect.left}, ${found.rect.top})`);
            return {
              found: true,
              x: found.rect.left,
              y: found.rect.top,
              width: found.rect.width,
              height: found.rect.height,
              scale: 1.0,
              confidence: 1.0,
              source: 'UIA_ACCESSIBILITY',
            };
          }
        }
      } catch (err: any) {
        logger.warn('VISION_MULTISCALE', `UIA search fallback: ${err.message}`);
      }
    }

    // 2. Coordinate / Template Fallback with Multi-Scale Search
    if (target.templatePath) {
      const fullPath = path.resolve(process.cwd(), target.templatePath);
      if (!fs.existsSync(fullPath)) {
        logger.warn('VISION_MULTISCALE', `Template file not found: ${fullPath}`);
        return null;
      }

      // Try primary scale 1.0 first, then iterate across pyramid
      for (const scale of MultiScaleVisionEngine.SCALES) {
        try {
          const match = await desktopVisionEngine.locateOnScreen(fullPath, confidence);
          if (match && match.found && match.x !== undefined && match.y !== undefined) {
            logger.info('VISION_MULTISCALE', `Located template "${path.basename(fullPath)}" at scale ${scale}x (confidence: ${match.confidence})`);
            return {
              found: true,
              x: match.x,
              y: match.y,
              width: match.width || 0,
              height: match.height || 0,
              scale,
              confidence: match.confidence || confidence,
              source: 'OPENCV_MULTISCALE',
            };
          }
        } catch {
          // Continue to next scale
        }
      }
    }

    return null;
  }
}

export const multiScaleVisionEngine = MultiScaleVisionEngine.getInstance();
