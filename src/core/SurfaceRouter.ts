import { chromeConnection } from '../browser/ChromeConnection.js';
import { cdpNativeTools } from '../browser/CdpNativeTools.js';
import { win32Superpowers } from '../desktop/Win32Superpowers.js';
import { pyAutoGuiEngine } from '../desktop/PyAutoGuiEngine.js';
import { artemisSuperpowers } from '../mobile/ArtemisSuperpowers.js';
import { manusOverlayEngine } from '../overlay/ManusOverlayEngine.js';
import { antiSelfDeception } from '../overlay/AntiSelfDeception.js';
import { browserNavigationTools } from '../browser/tools/BrowserNavigationTools.js';
import { framebufferStreamer } from '../ui/services/FramebufferStreamer.js';
import { semanticVectorVisionEngine } from '../vision/SemanticVectorVisionEngine.js';
import { logger } from './Logger.js';

export interface RouteClickResult {
  success: boolean;
  surface: 'web' | 'desktop' | 'mobile';
  targetType: 'badge' | 'selector' | 'coordinate' | 'android_id' | 'fallback_ocr';
  details?: any;
  verifiedMutation?: boolean;
}

export interface RouteSeeOptions {
  format?: 'frame' | 'vector' | 'svg' | 'foveated';
  roi?: { x: number; y: number; width: number; height: number };
  includeThumbnail?: boolean;
}

export interface RouteSeeResult {
  surface: 'web' | 'desktop' | 'mobile' | 'all';
  timestamp: number;
  frames?: Record<string, any>;
  vectorSnapshot?: any;
  svgWireframe?: any;
  foveatedResult?: any;
  activeElementsCount?: number;
  summary: string;
}

/** {x,y} or "x,y" -> point; anything else -> null. */
function parsePoint(target: unknown): { x: number; y: number } | null {
  if (target && typeof target === 'object' && 'x' in target && 'y' in target) {
    const { x, y } = target as { x: unknown; y: unknown };
    return Number.isFinite(Number(x)) && Number.isFinite(Number(y)) ? { x: Number(x), y: Number(y) } : null;
  }
  const m = typeof target === 'string' ? /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(target) : null;
  return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
}

export class SurfaceRouter {
  private static instance: SurfaceRouter;

  private constructor() {}

  public static getInstance(): SurfaceRouter {
    if (!SurfaceRouter.instance) {
      SurfaceRouter.instance = new SurfaceRouter();
    }
    return SurfaceRouter.instance;
  }

  /**
   * Unified visual perception across Web, Desktop, Mobile, or Composite All.
   * Supports raw framebuffers, semantic vector SOM-V snapshots, crisp SVG wireframes, or dual-channel foveated vision.
   */
  public async routeSee(
    surface: 'web' | 'desktop' | 'mobile' | 'all' = 'all',
    options?: RouteSeeOptions
  ): Promise<RouteSeeResult> {
    const timestamp = Date.now();
    logger.info('ROUTER', `Inspecting visual surface: ${surface} (format: ${options?.format || 'frame'})`);

    // Handle Semantic Vector Vision formats (SOM-V, SVG, Foveated)
    if (options?.format === 'vector' && surface !== 'all') {
      const vectorSnapshot = await semanticVectorVisionEngine.captureVectorized(surface, {
        roi: options.roi,
        includeThumbnail: options.includeThumbnail,
      });
      return {
        surface,
        timestamp,
        vectorSnapshot,
        activeElementsCount: vectorSnapshot.elements.length,
        summary: `SOM-V Vector Snapshot on ${surface}: ${vectorSnapshot.elements.length} elements, saved ${vectorSnapshot.tokenSavingsPercent}% tokens`,
      };
    }

    if (options?.format === 'svg' && surface !== 'all') {
      const svgWireframe = await semanticVectorVisionEngine.exportSvg(surface);
      return {
        surface,
        timestamp,
        svgWireframe,
        activeElementsCount: svgWireframe.elementCount,
        summary: `SVG Wireframe on ${surface}: ${svgWireframe.elementCount} elements (<18KB crisp XML)`,
      };
    }

    if (options?.format === 'foveated' && surface !== 'all') {
      const foveatedResult = await semanticVectorVisionEngine.captureFoveated(surface, options.roi);
      return {
        surface,
        timestamp,
        foveatedResult,
        summary: `Foveated Vision on ${surface}: Macro Overview + Micro Crop 1:1 RoI`,
      };
    }

    if (surface === 'all') {
      const [chromeFrame, desktopFrame, mobileFrame] = await Promise.all([
        framebufferStreamer.captureFrame('chrome'),
        framebufferStreamer.captureFrame('desktop'),
        framebufferStreamer.captureFrame('mobile'),
      ]);

      return {
        surface: 'all',
        timestamp,
        frames: {
          web: chromeFrame,
          desktop: desktopFrame,
          mobile: mobileFrame,
        },
        activeElementsCount: chromeFrame.badges?.length ?? 0,
        summary: `Composite visual perception: Web (${chromeFrame.width}x${chromeFrame.height}), Desktop (${desktopFrame.width}x${desktopFrame.height}), Mobile (${mobileFrame.width}x${mobileFrame.height})`,
      };
    }

    const targetSurf = surface === 'web' ? 'chrome' : surface;
    const frame = await framebufferStreamer.captureFrame(targetSurf as any);

    return {
      surface,
      timestamp,
      frames: { [surface]: frame },
      activeElementsCount: frame.badges?.length ?? 0,
      summary: `Perception on ${surface}: format=${frame.format}, dimensions=${frame.width}x${frame.height}`,
    };
  }

  /**
   * Intelligent click routing heuristic:
   * 1. If target is a number -> Chrome Capa Manus badge [1..N]
   * 2. If target starts with '#' or '.' -> Chrome CDP CSS selector
   * 3. If target contains ':id/' or 'android.' -> Android UIAutomator
   * 4. If target is coordinate tuple (e.g. "500,300" or {x, y}) -> Win32 Desktop physical click
   * 5. If text matching -> search Manus first, then Desktop OCR, then Android text
   */
  public async routeClick(target: string | number | { x: number; y: number }, surfaceHint?: string): Promise<RouteClickResult> {
    logger.info('ROUTER', `Routing click action to target: ${JSON.stringify(target)} (hint: ${surfaceHint || 'none'})`);

    // "x,y" strings are coordinates on every surface (mobile used to read them as a resource id,
    // web as a CSS selector).
    const point = parsePoint(target);
    if (point) target = point;

    // Explicit surface hint resolution
    if (surfaceHint === 'mobile' || surfaceHint === 'android') {
      return this.executeMobileClick(target);
    }
    if (surfaceHint === 'desktop' || surfaceHint === 'win32') {
      return this.executeDesktopClick(target);
    }
    if (surfaceHint === 'web' || surfaceHint === 'chrome') {
      return this.executeWebClick(target);
    }

    // Heuristic 1: Numeric badge -> Chrome Manus Overlay
    if (typeof target === 'number' || (/^\d+$/.test(String(target).trim()) && !String(target).includes(','))) {
      return this.executeWebClick(Number(target));
    }

    // Heuristic 2: Coordinate Object or String "x,y"
    if ((typeof target === 'object' && 'x' in target && 'y' in target) || (typeof target === 'string' && target.includes(','))) {
      return this.executeDesktopClick(target);
    }

    // Heuristic 3: Android Resource ID or Class
    if (typeof target === 'string' && (target.includes(':id/') || target.startsWith('com.') || target.includes('android.'))) {
      return this.executeMobileClick(target);
    }

    // Heuristic 4: CSS Selector -> Chrome Web
    if (typeof target === 'string' && (target.startsWith('#') || target.startsWith('.') || target.startsWith('[') || target.includes('>'))) {
      return this.executeWebClick(target);
    }

    // Fallback: Text search (Try Web Manus first)
    try {
      if (chromeConnection.isSocketConnected()) {
        const badged = await manusOverlayEngine.getBadgedElements();
        const found = badged.elements.find((e) => e.text.toLowerCase().includes(String(target).toLowerCase()));
        if (found) {
          return this.executeWebClick(found.sid);
        }
      }
    } catch (err: any) {
      logger.debug('ROUTER', `Strategy skipped: ${err.message}`);
    }

    // Fallback 2: Android Text Search
    try {
      const ok = await artemisSuperpowers.click({ text: String(target) });
      if (ok) {
        return { success: true, surface: 'mobile', targetType: 'android_id', details: { text: target } };
      }
    } catch (err: any) {
      logger.debug('ROUTER', `Strategy skipped: ${err.message}`);
    }

    // Default to Desktop Click
    return this.executeDesktopClick(target);
  }

  private async executeWebClick(target: string | number | { x: number; y: number }): Promise<RouteClickResult> {
    if (typeof target === 'object' && 'x' in target && 'y' in target) {
      const ok = await cdpNativeTools.click(target.x, target.y);
      return { success: ok, surface: 'web', targetType: 'coordinate', details: target };
    }

    if (typeof target === 'number') {
      // Click by Manus Badge
      const evalRes = await chromeConnection.send('Runtime.evaluate', {
        expression: `
          (function() {
            const el = window.__HY_MANUS_SINGLETON?.elements?.find(e => e.sid === ${target});
            if (el && el.center) return { success: true, center: el.center };
            return { success: false };
          })()
        `,
        returnByValue: true,
      });

      if (evalRes?.result?.value?.success) {
        const { center } = evalRes.result.value;

        const { url: preUrl } = await browserNavigationTools.getUrl();
        const preBadges = (await manusOverlayEngine.getBadgedElements()).elements;
        const preSnapshot = antiSelfDeception.createSnapshot(preUrl, preBadges);

        const clickOk = await cdpNativeTools.click(center.x, center.y);
        await new Promise((r) => setTimeout(r, 400 + Math.floor(Math.random() * 400)));

        const { url: postUrl } = await browserNavigationTools.getUrl();
        const postBadges = (await manusOverlayEngine.getBadgedElements()).elements;
        const postSnapshot = antiSelfDeception.createSnapshot(postUrl, postBadges);
        const mutation = antiSelfDeception.evaluateMutation(preSnapshot, postSnapshot);

        return {
          success: clickOk && mutation.mutated,
          surface: 'web',
          targetType: 'badge',
          details: { sid: target, center, mutationReasons: mutation.reasons },
          verifiedMutation: mutation.mutated,
        };
      }
    }

    // Click by CSS selector - find bounding center (no element -> no click; it used to click 500,300)
    let center: { x: number; y: number } | null = null;
    try {
      const evalCenter = await chromeConnection.send('Runtime.evaluate', {
        expression: `
          (function() {
            const el = document.querySelector("${String(target).replace(/"/g, '\\"')}");
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
          })()
        `,
        returnByValue: true,
      });
      if (evalCenter?.result?.value) {
        center = evalCenter.result.value;
      }
    } catch (err: any) {
      logger.debug('ROUTER', `Strategy skipped: ${err.message}`);
    }

    if (!center) {
      return { success: false, surface: 'web', targetType: 'selector', details: { target, error: 'No element matches this selector.' } };
    }
    const ok = await cdpNativeTools.click(center.x, center.y, 'left');
    return { success: ok, surface: 'web', targetType: 'selector', details: { target, center } };
  }

  private async executeDesktopClick(target: string | number | { x: number; y: number }): Promise<RouteClickResult> {
    // Never guess: this used to click the middle of the screen (960,540) when it could not read the target.
    const point = parsePoint(target);
    if (!point) {
      return { success: false, surface: 'desktop', targetType: 'coordinate', details: { error: `Not a coordinate: ${JSON.stringify(target)}. Use at:"C7" after omni_shot, or "x,y".` } };
    }
    const { x, y } = point;
    const ok = await win32Superpowers.click(x, y);
    return {
      success: ok,
      surface: 'desktop',
      targetType: 'coordinate',
      details: { x, y },
    };
  }

  private async executeMobileClick(target: string | number | { x: number; y: number }): Promise<RouteClickResult> {
    if (typeof target === 'string') {
      const ok = await artemisSuperpowers.click({ resourceId: target });
      return { success: ok, surface: 'mobile', targetType: 'android_id', details: { resourceId: target } };
    }
    if (typeof target === 'object' && 'x' in target) {
      const ok = await artemisSuperpowers.click({ coordinates: target });
      return { success: ok, surface: 'mobile', targetType: 'coordinate', details: target };
    }
    return { success: false, surface: 'mobile', targetType: 'android_id' };
  }

  /**
   * Click-matrix clicks: a point already converted to the surface's own coordinates, delivered to
   * the exact browser profile / phone the screenshot came from.
   */
  public async clickPoint(
    surface: 'web' | 'desktop' | 'mobile',
    x: number,
    y: number,
    target?: { port?: number; profile?: string; device?: string },
    meta: Record<string, unknown> = {}
  ): Promise<RouteClickResult> {
    logger.info('ROUTER', `Matrix click on ${surface} at (${x}, ${y}) ${JSON.stringify(meta)}`);
    let ok = false;
    if (surface === 'web') {
      if (target?.port) {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'] as const) {
          await chromeConnection.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, target.port);
        }
        ok = true;
      } else {
        ok = await cdpNativeTools.click(x, y, 'left');
      }
    } else if (surface === 'desktop') {
      ok = await win32Superpowers.click(x, y);
    } else {
      ok = await artemisSuperpowers.click({ coordinates: { x, y } }, target?.device);
    }
    return {
      success: ok,
      surface,
      targetType: 'coordinate',
      details: { x, y, ...meta, ...(target?.profile ? { profile: target.profile } : {}), next: 'Take a new omni_shot to verify the result before the next click.' },
    };
  }

  /**
   * Unified text typing across Web, Desktop, and Mobile.
   */
  public async routeType(text: string, selector?: string, surface: 'web' | 'desktop' | 'mobile' = 'web'): Promise<boolean> {
    logger.info('ROUTER', `Routing type action on ${surface}: "${text.slice(0, 25)}..."`);

    switch (surface) {
      case 'web':
        return cdpNativeTools.type(text, selector);
      case 'desktop':
        return pyAutoGuiEngine.keyboardType(text, 0.02);
      case 'mobile':
        // artemisSuperpowers.click() has no 'locatorText' field — passing one
        // via `as any` silently matched nothing and always fell through to
        // `return false`. typeText() is the real, already-implemented method
        // for this and previously had zero callers anywhere in the repo.
        return artemisSuperpowers.typeText(text).catch(() => false);
    }
  }
}

export const surfaceRouter = SurfaceRouter.getInstance();
