import { logger } from '../core/Logger.js';
import { chromeConnection } from '../browser/ChromeConnection.js';
import { ScreenResolutionAdapter } from '../desktop/ScreenResolutionAdapter.js';
import { buildManusOverlayInjectionScript, OverlayElementDescriptor } from './ManusOverlayScript.js';
import { FRAME_COLLECTOR_EXPRESSION } from './ShadowDomTraversal.js';

type FrameItem = Omit<OverlayElementDescriptor, 'sid' | 'color' | 'tagName'> & { tagName: string };
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NormalizedOverlayElement extends OverlayElementDescriptor {
  normalized: {
    u: number;
    v: number;
  };
}

export class ManusOverlayEngine {
  private static instance: ManusOverlayEngine;
  private adapter: ScreenResolutionAdapter;
  /**
   * Iframe content (a bank's embedded app, a chat widget, ...) can only be scanned from here — the
   * page script has no visibility into it — so unlike the main DOM (which re-scans itself every
   * second inside the page), frame elements were a one-shot snapshot taken at injection time and
   * never refreshed again unless some tool call happened to re-query elements. A slow-loading iframe
   * (common: bank dashboards, embedded widgets) then stayed permanently un-badged. This timer mirrors
   * the page's own render loop for frames specifically, per CDP port.
   */
  private frameRefreshTimers: Map<number, NodeJS.Timeout> = new Map();
  private static readonly FRAME_REFRESH_MS = 2500;

  private constructor() {
    this.adapter = new ScreenResolutionAdapter();
  }

  public static getInstance(): ManusOverlayEngine {
    if (!ManusOverlayEngine.instance) {
      ManusOverlayEngine.instance = new ManusOverlayEngine();
    }
    return ManusOverlayEngine.instance;
  }

  /**
   * All CDP traffic routes through the single shared ChromeConnection socket
   * (chromeConnection.send) instead of opening its own ephemeral WebSocket
   * per call — this is what lets a fresh CDP connection auto-carry the Manus
   * overlay with it instead of the two being separate manual steps.
   */
  /**
   * The adapter used to construct `normalized` {u,v} coordinates defaulted
   * to a hardcoded 1920x1080 and nothing ever called setDimensions() — every
   * normalized value was silently wrong on any other resolution (laptop,
   * 4K, partial window). Best-effort, non-fatal: if the layout metrics call
   * fails, normalization just keeps whatever dimensions it already had.
   */
  private async refreshAdapterDimensions(portOverride?: number): Promise<void> {
    try {
      const metrics = await chromeConnection.send('Page.getLayoutMetrics', {}, portOverride);
      const viewport = metrics?.cssVisualViewport || metrics?.visualViewport || metrics?.layoutViewport;
      const width = viewport?.clientWidth;
      const height = viewport?.clientHeight;
      if (width > 0 && height > 0) {
        this.adapter.setDimensions(width, height);
      }
    } catch {
      // Non-fatal — normalization just uses whatever dimensions it already had.
    }
  }

  /**
   * Elements inside iframes, in THIS page's viewport coordinates. The injected page script cannot
   * see into iframes (cross-origin ones are opaque to it, and cross-site ones even run in another
   * process), so each frame is read in its own world through CDP:
   *  - frames in the page's process: Page.createIsolatedWorld on the frame;
   *  - cross-site frames (out-of-process): a flattened session attached to the iframe target.
   * The frame's position comes from its <iframe> element's content box, and an element is kept only
   * where that <iframe> is really on top in the page (not behind a modal, not scrolled away).
   */
  private async collectFrameElements(port?: number): Promise<FrameItem[]> {
    const send = (method: string, params: any = {}, sessionId?: string) => chromeConnection.send(method, params, port, 5000, sessionId);
    const out: FrameItem[] = [];

    const ownerOf = async (frameId: string): Promise<{ box: Box; backendNodeId: number } | null> => {
      try {
        const owner = await send('DOM.getFrameOwner', { frameId });
        const model = await send('DOM.getBoxModel', { backendNodeId: owner.backendNodeId });
        const q: number[] = model.model.content;
        const box = { x: q[0], y: q[1], w: q[2] - q[0], h: q[5] - q[1] };
        return box.w >= 4 && box.h >= 4 ? { box, backendNodeId: owner.backendNodeId } : null;
      } catch {
        return null; // not a frame of this page, or detached
      }
    };

    // Which of these page-viewport points really land on the <iframe> (not covered, not off screen)?
    const visibleOnPage = async (backendNodeId: number, points: { x: number; y: number }[]): Promise<boolean[]> => {
      try {
        const { object } = await send('DOM.resolveNode', { backendNodeId });
        const r = await send('Runtime.callFunctionOn', {
          objectId: object.objectId,
          functionDeclaration: `function (pts) {
            var doc = this.ownerDocument;
            if (doc !== window.top.document) return pts.map(function () { return true; }); // nested: trust the frame
            return pts.map(function (p) {
              if (p.x < 0 || p.y < 0 || p.x >= innerWidth || p.y >= innerHeight) return false;
              var t = doc.elementFromPoint(p.x, p.y);
              return t === this;
            }, this);
          }`,
          arguments: [{ value: points }],
          returnByValue: true,
        });
        return r?.result?.value || points.map(() => false);
      } catch {
        return points.map(() => true);
      }
    };

    const addFrom = async (items: any[], owner: { box: Box; backendNodeId: number }, url: string) => {
      const placed = items
        .map((it) => ({
          ...it,
          rect: { left: Math.round(it.rect.left + owner.box.x), top: Math.round(it.rect.top + owner.box.y), width: it.rect.width, height: it.rect.height },
          center: { x: Math.round(it.center.x + owner.box.x), y: Math.round(it.center.y + owner.box.y) },
          frame: url,
        }))
        .filter((it) => it.center.x < owner.box.x + owner.box.w && it.center.y < owner.box.y + owner.box.h);
      const ok = await visibleOnPage(owner.backendNodeId, placed.map((p) => p.center));
      placed.forEach((p, i) => ok[i] && out.push(p));
    };

    // 1. Frames in the page's own process.
    try {
      const tree = await send('Page.getFrameTree');
      const frames: { id: string; url: string }[] = [];
      const walk = (node: any) => {
        for (const c of node?.childFrames || []) {
          frames.push({ id: c.frame.id, url: c.frame.url });
          walk(c);
        }
      };
      walk(tree.frameTree);
      for (const f of frames) {
        const owner = await ownerOf(f.id);
        if (!owner) continue;
        try {
          const world = await send('Page.createIsolatedWorld', { frameId: f.id, worldName: 'hyperion-manus' });
          const r = await send('Runtime.evaluate', { contextId: world.executionContextId, expression: FRAME_COLLECTOR_EXPRESSION, returnByValue: true });
          await addFrom(r?.result?.value || [], owner, f.url);
        } catch (err: any) {
          logger.debug('WEB', `Manus: frame ${f.url} skipped: ${err.message}`);
        }
      }
    } catch (err: any) {
      logger.debug('WEB', `Manus: frame tree unavailable: ${err.message}`);
    }

    // 2. Cross-site frames, each in its own process.
    try {
      const { targetInfos } = await send('Target.getTargets');
      for (const t of (targetInfos || []).filter((x: any) => x.type === 'iframe')) {
        const owner = await ownerOf(t.targetId);
        if (!owner) continue; // an iframe of another tab
        let sessionId: string | undefined;
        try {
          ({ sessionId } = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }));
          const r = await send('Runtime.evaluate', { expression: FRAME_COLLECTOR_EXPRESSION, returnByValue: true }, sessionId);
          await addFrom(r?.result?.value || [], owner, t.url);
        } catch (err: any) {
          logger.debug('WEB', `Manus: cross-site frame ${t.url} skipped: ${err.message}`);
        } finally {
          if (sessionId) send('Target.detachFromTarget', { sessionId }).catch(() => {});
        }
      }
    } catch (err: any) {
      logger.debug('WEB', `Manus: iframe targets unavailable: ${err.message}`);
    }
    return out;
  }

  /** Reads the iframes and hands their elements to the page overlay; returns the full element list. */
  private async mergeFrames(portOverride: number | undefined, fallback: OverlayElementDescriptor[]): Promise<OverlayElementDescriptor[]> {
    const frameItems = await this.collectFrameElements(portOverride);
    try {
      const r = await chromeConnection.send(
        'Runtime.evaluate',
        {
          expression: `window.__HY_MANUS_SINGLETON ? window.__HY_MANUS_SINGLETON.setFrameElements(${JSON.stringify(frameItems)}) : null`,
          returnByValue: true,
        },
        portOverride
      );
      return Array.isArray(r?.result?.value) ? r.result.value : fallback;
    } catch {
      return fallback;
    }
  }

  public async injectOverlay(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    await this.refreshAdapterDimensions(portOverride);
    // A page that is still loading (just navigated, data: URLs on Windows) has no <body> yet and the
    // injection threw "Cannot read properties of null (reading 'appendChild')". Wait for it (max ~5 s).
    await chromeConnection
      .send(
        'Runtime.evaluate',
        {
          expression: 'new Promise(function(r){var n=0;(function t(){if(document.body||n++>50)return r(!!document.body);setTimeout(t,100)})()})',
          returnByValue: true,
          awaitPromise: true,
        },
        portOverride
      )
      .catch(() => {});
    const script = buildManusOverlayInjectionScript();
    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: script,
      returnByValue: true,
      awaitPromise: true,
    }, portOverride);

    // chromeConnection.send() only rejects on a CDP protocol-level error
    // (msg.error) — an in-page exception thrown by the injection script
    // itself (CSP block, DOM not settled, page not ready) instead comes back
    // as a NORMALLY-resolved response with result.exceptionDetails set. Left
    // unchecked, that silently resolved as "0 elements badged" — a false
    // positive: the overlay was never actually installed, but nothing here
    // said so.
    if (result?.exceptionDetails) {
      const msg = result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'unknown in-page exception';
      throw new Error(`Manus overlay injection threw in-page: ${msg}`);
    }

    const val = result?.result?.value;
    const rawElements: OverlayElementDescriptor[] = await this.mergeFrames(portOverride, val?.elements || []);

    const normalizedElements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    logger.info('WEB', `Manus Overlay V5 injected successfully: ${normalizedElements.length} elements badged.`);
    this.startFrameRefresh(portOverride);
    return {
      count: normalizedElements.length,
      elements: normalizedElements,
    };
  }

  public async getBadgedElements(portOverride?: number): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    await this.refreshAdapterDimensions(portOverride);
    const script = `
      (function() {
        if (!window.__HY_MANUS_SINGLETON) return [];
        return window.__HY_MANUS_SINGLETON.getElements();
      })();
    `;

    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: script,
      returnByValue: true,
    }, portOverride);

    let rawElements: OverlayElementDescriptor[] = result?.result?.value || [];
    // Frame elements move with scrolling and are only known here: refresh them too.
    if (await this.isOverlayActive(portOverride)) rawElements = await this.mergeFrames(portOverride, rawElements);
    const elements: NormalizedOverlayElement[] = rawElements.map((el) => {
      const norm = this.adapter.normalizePoint({ x: el.center.x, y: el.center.y });
      return {
        ...el,
        normalized: norm,
      };
    });

    return {
      count: elements.length,
      elements,
    };
  }

  /**
   * Cheap presence check (no injection) — used by the CDP health check to
   * decide whether a live connection also has an active Manus overlay.
   */
  private stopFrameRefresh(port: number): void {
    const t = this.frameRefreshTimers.get(port);
    if (t) {
      clearInterval(t);
      this.frameRefreshTimers.delete(port);
    }
  }

  private startFrameRefresh(portOverride?: number): void {
    const port = portOverride ?? chromeConnection.getCurrentPort();
    this.stopFrameRefresh(port);
    const timer = setInterval(async () => {
      try {
        const active = await chromeConnection.send('Runtime.evaluate', {
          expression: '!!(window.__HY_MANUS_SINGLETON && !window.__HY_MANUS_SINGLETON.paused)',
          returnByValue: true,
        }, port);
        if (active?.result?.value !== true) return; // paused or not injected yet — skip this tick, keep the timer
        await this.mergeFrames(port, []);
      } catch {
        // Tab likely closed or navigated away from under us — stop rather than error-loop forever.
        this.stopFrameRefresh(port);
      }
    }, ManusOverlayEngine.FRAME_REFRESH_MS);
    this.frameRefreshTimers.set(port, timer);
  }

  public async isOverlayActive(portOverride?: number): Promise<boolean> {
    try {
      const result = await chromeConnection.send('Runtime.evaluate', {
        expression: '!!window.__HY_MANUS_SINGLETON',
        returnByValue: true,
      }, portOverride);
      return result?.result?.value === true;
    } catch {
      return false;
    }
  }

  public async clearOverlay(portOverride?: number): Promise<boolean> {
    const script = `
      (function() {
        if (window.__HY_MANUS_SINGLETON) {
          window.__HY_MANUS_SINGLETON.destroy();
          return true;
        }
        return false;
      })();
    `;

    await chromeConnection.send('Runtime.evaluate', { expression: script }, portOverride);
    this.stopFrameRefresh(portOverride ?? chromeConnection.getCurrentPort());
    logger.info('WEB', 'Manus Overlay destroyed and cleaned from active tab.');
    return true;
  }

  public async killOverlay(portOverride?: number): Promise<boolean> {
    return this.clearOverlay(portOverride);
  }

  /**
   * Hides the badges and stops the render loop without destroying the singleton or its tracked
   * elements — cheap to reverse (resumeOverlay) since nothing has to be re-scanned. Meant for "let the
   * user drive this tab by hand for a bit" without losing sid numbers Hyperion may still reference.
   */
  public async pauseOverlay(portOverride?: number): Promise<boolean> {
    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: `(function(){ if (window.__HY_MANUS_SINGLETON) { window.__HY_MANUS_SINGLETON.pause(); return true; } return false; })();`,
      returnByValue: true,
    }, portOverride);
    return result?.result?.value === true;
  }

  public async resumeOverlay(portOverride?: number): Promise<boolean> {
    const result = await chromeConnection.send('Runtime.evaluate', {
      expression: `(function(){ if (window.__HY_MANUS_SINGLETON) { window.__HY_MANUS_SINGLETON.resume(); return true; } return false; })();`,
      returnByValue: true,
    }, portOverride);
    return result?.result?.value === true;
  }
}

export const manusOverlayEngine = ManusOverlayEngine.getInstance();
