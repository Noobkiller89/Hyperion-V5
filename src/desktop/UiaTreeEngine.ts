/**
 * 🌲 UiaTreeEngine.ts
 * ============================================================================
 * Native Windows UIAutomation Accessibility Inspector for Hyperion V5.
 *
 * Intended to extract hierarchical accessibility trees from Win32, WPF, UWP,
 * and Electron desktop apps as SOM (Set-of-Mark) VectorElement arrays.
 *
 * STATUS: not yet implemented. The backing `/uia_tree` endpoint on
 * desktop_bridge_server.py honestly returns 501 (no COM UIAutomation walker
 * was ever built) — captureHierarchy() below always resolves to `null`.
 * Nothing downstream should assume a `null` result means "genuinely no
 * interactive elements found"; it currently always means "this isn't built
 * yet". Implementing it for real requires either comtypes/UIAutomationCore
 * or pywinauto in the Python bridge's environment (neither is currently a
 * verified dependency there).
 * ============================================================================
 */

import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { config } from '../core/Config.js';
import { VectorElement, RoIBoundingBox, NormalizedBoundingBox } from '../vision/types/VectorVisionTypes.js';

export interface UiaNode {
  id: string;
  name: string;
  controlType: string;
  automationId?: string;
  className?: string;
  rect: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  isEnabled: boolean;
  isKeyboardFocusable?: boolean;
  value?: string;
  children?: UiaNode[];
}

export class UiaTreeEngine {
  private static instance: UiaTreeEngine;

  private constructor() {}

  public static getInstance(): UiaTreeEngine {
    if (!UiaTreeEngine.instance) {
      UiaTreeEngine.instance = new UiaTreeEngine();
    }
    return UiaTreeEngine.instance;
  }

  private getBridgeBaseUrl(portOverride?: number): string {
    const port =
      portOverride ??
      dynamicPortManager.getAllocatedPort('desktop_bridge') ??
      config.ports.desktop_bridge_primary;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * Capture the full UIAutomation hierarchy for a given HWND or the active desktop.
   */
  public async captureHierarchy(hwnd?: number, portOverride?: number): Promise<UiaNode | null> {
    const url = `${this.getBridgeBaseUrl(portOverride)}/uia_tree`;
    try {
      const res = await axios.get(url, {
        params: hwnd ? { hwnd } : {},
        timeout: 2000,
      });
      return res.data?.root || res.data?.tree || res.data || null;
    } catch (err: any) {
      logger.warn('DESKTOP', `UIAutomation /uia_tree call unavailable: ${err.message}`);
      return null;
    }
  }

  /**
   * Flatten a hierarchical UiaNode tree into a linear list of interactive nodes.
   */
  public flattenInteractiveNodes(root: UiaNode): UiaNode[] {
    const interactiveTypes = new Set([
      'button',
      'edit',
      'combobox',
      'checkbox',
      'radiobutton',
      'menuitem',
      'tabitem',
      'listitem',
      'treeitem',
      'hyperlink',
      'splitbutton',
      'custom',
    ]);

    const results: UiaNode[] = [];

    const traverse = (node: UiaNode) => {
      if (!node) return;
      const type = (node.controlType || '').toLowerCase();
      const isInteractive = interactiveTypes.has(type) || node.isKeyboardFocusable || false;
      const hasValidSize = node.rect && node.rect.width > 2 && node.rect.height > 2;
      const isNotCloaked = node.rect && node.rect.left > -30000 && node.rect.top > -30000;

      if (isInteractive && hasValidSize && isNotCloaked && node.isEnabled !== false) {
        results.push(node);
      }

      if (node.children && Array.isArray(node.children)) {
        for (const child of node.children) {
          traverse(child);
        }
      }
    };

    traverse(root);
    return results;
  }

  /**
   * Find an element by accessible name or automationId.
   */
  public findElement(root: UiaNode, query: string): UiaNode | null {
    const lowerQuery = query.toLowerCase().trim();
    let found: UiaNode | null = null;

    const traverse = (node: UiaNode) => {
      if (found) return;
      const name = (node.name || '').toLowerCase();
      const autoId = (node.automationId || '').toLowerCase();

      if (name.includes(lowerQuery) || autoId.includes(lowerQuery)) {
        found = node;
        return;
      }

      if (node.children && Array.isArray(node.children)) {
        for (const child of node.children) {
          traverse(child);
        }
      }
    };

    traverse(root);
    return found;
  }

  /**
   * Convert UIA interactive nodes into VectorElement SOM objects for SemanticVectorVisionEngine.
   */
  public toVectorElements(
    nodes: UiaNode[],
    screenWidth = 1920,
    screenHeight = 1080
  ): VectorElement[] {
    const colorPalette = ['#FF3366', '#00D2FF', '#00FF66', '#FFE600', '#BD00FF', '#FF8C00'];

    return nodes.map((node, idx) => {
      const bbox: RoIBoundingBox = {
        x: Math.round(node.rect.left),
        y: Math.round(node.rect.top),
        width: Math.round(node.rect.width),
        height: Math.round(node.rect.height),
      };

      const normalizedBbox: NormalizedBoundingBox = {
        u: Math.max(0, Math.min(1, bbox.x / screenWidth)),
        v: Math.max(0, Math.min(1, bbox.y / screenHeight)),
        uw: Math.max(0, Math.min(1, bbox.width / screenWidth)),
        vh: Math.max(0, Math.min(1, bbox.height / screenHeight)),
      };

      return {
        id: idx + 1,
        sid: idx + 1,
        role: (node.controlType || 'button').toLowerCase(),
        text: node.name || '',
        value: node.value,
        color: colorPalette[idx % colorPalette.length],
        interactive: true,
        bbox,
        normalizedBbox,
        attributes: {
          automationId: node.automationId || '',
          className: node.className || '',
        },
        surface: 'desktop',
      };
    });
  }
}

export const uiaTreeEngine = UiaTreeEngine.getInstance();
