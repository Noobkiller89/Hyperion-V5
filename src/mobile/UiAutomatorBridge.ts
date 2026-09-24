/**
 * 🌲 UiAutomatorBridge.ts
 * ============================================================================
 * Fast UIAutomator2 XML Hierarchy Parser & Dynamic-First Grounding for Android.
 * 
 * Dumps UI hierarchy in sub-200ms using `exec-out uiautomator dump /dev/tty`.
 * Calculates centroids (centerX, centerY) and maps to SOM-V VectorElements.
 * Implements Dynamic-First, Coordinate-Fallback (ARTEMIS).
 * ============================================================================
 */

import { execSync } from 'node:child_process';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';
import { VectorElement, RoIBoundingBox, NormalizedBoundingBox } from '../vision/types/VectorVisionTypes.js';

export interface UiNode {
  resourceId?: string;
  text?: string;
  contentDesc?: string;
  className: string;
  packageName?: string;
  clickable: boolean;
  enabled: boolean;
  focused?: boolean;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    centerX: number;
    centerY: number;
    width: number;
    height: number;
  };
}

export class UiAutomatorBridge {
  private static instance: UiAutomatorBridge;

  private constructor() {}

  public static getInstance(): UiAutomatorBridge {
    if (!UiAutomatorBridge.instance) {
      UiAutomatorBridge.instance = new UiAutomatorBridge();
    }
    return UiAutomatorBridge.instance;
  }

  private getDeviceFlag(targetDevice?: string): string {
    // Precedence must match DeviceManager.getActiveDevice() (preferred wins).
    const target = targetDevice || config.android.preferred_device_serial || config.android.wireless_fallback;
    return target ? `-s ${target}` : '';
  }

  /**
   * Fast dump and parse of UIAutomator2 XML hierarchy.
   */
  public async dumpHierarchy(targetDevice?: string): Promise<UiNode[]> {
    const dev = this.getDeviceFlag(targetDevice);
    try {
      const xmlOutput = execSync(`adb ${dev} exec-out uiautomator dump /dev/tty`, {
        encoding: 'utf8',
        timeout: 4000,
      });

      return this.parseXmlNodes(xmlOutput);
    } catch (err: any) {
      logger.warn('MOBILE:UIA', `UI hierarchy dump failed: ${err.message}`);
      return [];
    }
  }

  /**
   * Parse XML string into structured UiNode array with centroid math.
   */
  public parseXmlNodes(xmlContent: string): UiNode[] {
    const nodes: UiNode[] = [];
    const regex = /<node[^>]*text="([^"]*)"[^>]*resource-id="([^"]*)"[^>]*class="([^"]*)"[^>]*package="([^"]*)"[^>]*content-desc="([^"]*)"[^>]*clickable="([^"]*)"[^>]*enabled="([^"]*)"[^>]*focused="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g;
    let match;

    while ((match = regex.exec(xmlContent)) !== null) {
      const [, text, resourceId, className, packageName, contentDesc, clickableStr, enabledStr, focusedStr, lStr, tStr, rStr, bStr] = match;

      const left = parseInt(lStr, 10);
      const top = parseInt(tStr, 10);
      const right = parseInt(rStr, 10);
      const bottom = parseInt(bStr, 10);
      const width = right - left;
      const height = bottom - top;

      if (width > 0 && height > 0) {
        nodes.push({
          resourceId: resourceId || undefined,
          text: text || undefined,
          contentDesc: contentDesc || undefined,
          className,
          packageName: packageName || undefined,
          clickable: clickableStr === 'true',
          enabled: enabledStr === 'true',
          focused: focusedStr === 'true',
          bounds: {
            left,
            top,
            right,
            bottom,
            width,
            height,
            centerX: Math.round(left + width / 2),
            centerY: Math.round(top + height / 2),
          },
        });
      }
    }

    return nodes;
  }

  /**
   * Dynamic-First Element Finder: Try by ID, Text, or ContentDesc.
   */
  public findElement(
    nodes: UiNode[],
    locator: { resourceId?: string; text?: string; contentDesc?: string }
  ): UiNode | null {
    return (
      nodes.find((n) => {
        if (locator.resourceId && n.resourceId === locator.resourceId) return true;
        if (locator.text && n.text?.toLowerCase().includes(locator.text.toLowerCase())) return true;
        if (locator.contentDesc && n.contentDesc?.toLowerCase().includes(locator.contentDesc.toLowerCase())) return true;
        return false;
      }) || null
    );
  }

  /**
   * Convert UiNodes into SOM-V VectorElement objects for SemanticVectorVisionEngine.
   */
  public toVectorElements(nodes: UiNode[], screenWidth = 1080, screenHeight = 2400): VectorElement[] {
    const colorPalette = ['#00D2FF', '#FF3366', '#00FF66', '#FFE600', '#BD00FF'];

    return nodes
      .filter((n) => n.clickable || n.text || n.contentDesc)
      .map((n, idx) => {
        const bbox: RoIBoundingBox = {
          x: n.bounds.left,
          y: n.bounds.top,
          width: n.bounds.width,
          height: n.bounds.height,
        };

        const normalizedBbox: NormalizedBoundingBox = {
          u: Number((bbox.x / screenWidth).toFixed(4)),
          v: Number((bbox.y / screenHeight).toFixed(4)),
          uw: Number((bbox.width / screenWidth).toFixed(4)),
          vh: Number((bbox.height / screenHeight).toFixed(4)),
        };

        return {
          id: idx + 1,
          sid: idx + 1,
          role: n.className.includes('Button') ? 'button' : n.className.includes('Edit') ? 'input' : 'text',
          text: n.text || n.contentDesc || '',
          color: colorPalette[idx % colorPalette.length],
          interactive: n.clickable,
          bbox,
          normalizedBbox,
          attributes: {
            resourceId: n.resourceId || '',
            className: n.className,
          },
          surface: 'mobile',
        };
      });
  }
}

export const uiAutomatorBridge = UiAutomatorBridge.getInstance();
