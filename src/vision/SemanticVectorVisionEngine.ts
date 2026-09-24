import {
  VectorElement,
  SemanticVectorSnapshot,
  SvgWireframeResult,
  FoveatedCaptureResult,
  RoIBoundingBox,
} from './types/VectorVisionTypes.js';
import { svgWireframeGenerator } from './SvgWireframeGenerator.js';
import { foveatedVisionPipeline } from './FoveatedVisionPipeline.js';
import { desktopVisionEngine } from '../desktop/DesktopVisionEngine.js';
import { desktopBridgeClient } from '../desktop/DesktopBridgeClient.js';
import { win32Superpowers } from '../desktop/Win32Superpowers.js';
import { chromeConnection } from '../browser/ChromeConnection.js';
import { artemisSuperpowers } from '../mobile/ArtemisSuperpowers.js';
import { logger } from '../core/Logger.js';

export class SemanticVectorVisionEngine {
  private static instance: SemanticVectorVisionEngine;

  private constructor() {}

  public static getInstance(): SemanticVectorVisionEngine {
    if (!SemanticVectorVisionEngine.instance) {
      SemanticVectorVisionEngine.instance = new SemanticVectorVisionEngine();
    }
    return SemanticVectorVisionEngine.instance;
  }

  /**
   * Captures semantic vector elements from Chrome DOM / Manus Layer.
   */
  private async extractWebVectorElements(): Promise<{
    elements: VectorElement[];
    width: number;
    height: number;
    screenshotBuffer?: Buffer;
  }> {
    try {
      const evalRes = await chromeConnection.send('Runtime.evaluate', {
        expression: `(function() {
          const w = window.innerWidth || 1920;
          const h = window.innerHeight || 1080;
          const results = [];
          let sidCounter = 1;

          // Check if Manus singleton exists
          const manusItems = window.__HY_MANUS_SINGLETON ? window.__HY_MANUS_SINGLETON.elements : null;
          if (manusItems && manusItems.length > 0) {
            for (const item of manusItems) {
              const r = item.rect;
              if (r.width > 2 && r.height > 2) {
                results.push({
                  id: item.sid,
                  sid: item.sid,
                  role: item.role || 'button',
                  text: item.text || '',
                  color: item.color || '#FF3366',
                  interactive: true,
                  bbox: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
                });
              }
            }
          } else {
            // Native DOM element scan
            const selector = 'button, a, input, select, textarea, [role="button"], [role="link"], table td, th, h1, h2, h3, p';
            const nodes = document.querySelectorAll(selector);
            for (let i = 0; i < Math.min(nodes.length, 120); i++) {
              const el = nodes[i];
              const r = el.getBoundingClientRect();
              if (r.width > 4 && r.height > 4 && r.top < h && r.left < w) {
                const tag = el.tagName.toLowerCase();
                const isInput = tag === 'input' || tag === 'textarea' || tag === 'select';
                const isAction = tag === 'button' || tag === 'a' || el.getAttribute('role') === 'button';
                const text = el.innerText || el.value || el.placeholder || '';
                
                results.push({
                  id: sidCounter,
                  sid: isAction || isInput ? sidCounter : undefined,
                  role: isInput ? 'input' : isAction ? 'button' : tag === 'td' || tag === 'th' ? 'table_cell' : 'text',
                  text: text.trim().substring(0, 80),
                  color: isAction ? '#FF3366' : isInput ? '#33CCFF' : '#94a3b8',
                  interactive: isAction || isInput,
                  bbox: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
                });
                sidCounter++;
              }
            }
          }

          return { width: w, height: h, elements: results };
        })()`,
        returnByValue: true,
      });

      if (evalRes?.exceptionDetails) {
        throw new Error(evalRes.exceptionDetails.exception?.description || evalRes.exceptionDetails.text || 'in-page script error');
      }
      const data = evalRes.result?.value || { width: 1920, height: 1080, elements: [] };
      const elements: VectorElement[] = (data.elements || []).map((el: any) => ({
        ...el,
        normalizedBbox: {
          u: Number((el.bbox.x / data.width).toFixed(4)),
          v: Number((el.bbox.y / data.height).toFixed(4)),
          uw: Number((el.bbox.width / data.width).toFixed(4)),
          vh: Number((el.bbox.height / data.height).toFixed(4)),
        },
        surface: 'web',
      }));

      // Grab raw screenshot buffer if possible
      let screenshotBuffer: Buffer | undefined;
      try {
        const shotRes = await chromeConnection.send('Page.captureScreenshot', { format: 'png' });
        if (shotRes?.data) {
          screenshotBuffer = Buffer.from(shotRes.data, 'base64');
        }
      } catch {
        // Fallback gracefully
      }

      return { elements, width: data.width, height: data.height, screenshotBuffer };
    } catch (err: any) {
      logger.warn('SEMANTIC_VISION', `Web vector extraction fallback: ${err.message}`);
      return { elements: [], width: 1920, height: 1080 };
    }
  }

  /**
   * Captures semantic vector elements from Win32 Desktop.
   */
  private async extractDesktopVectorElements(): Promise<{
    elements: VectorElement[];
    width: number;
    height: number;
    screenshotBuffer?: Buffer;
  }> {
    const shot = await desktopVisionEngine.captureScreenFast();
    const width = shot.width || 1920;
    const height = shot.height || 1080;
    const screenshotBuffer = Buffer.from(shot.base64, 'base64');

    const elements: VectorElement[] = [];

    // 1. Query active window status from Win32 superpowers
    try {
      const windows = await win32Superpowers.listWindows();
      const active = windows.find((w) => !w.isCloaked) || windows[0];
      if (active) {
        elements.push({
          id: 1,
          sid: 1,
          role: 'window',
          text: active.title,
          interactive: true,
          color: '#38bdf8',
          bbox: {
            x: Math.max(0, active.rect?.left ?? 0),
            y: Math.max(0, active.rect?.top ?? 0),
            width: active.rect?.width ?? width,
            height: active.rect?.height ?? height,
          },
          normalizedBbox: {
            u: Number((Math.max(0, active.rect?.left ?? 0) / width).toFixed(4)),
            v: Number((Math.max(0, active.rect?.top ?? 0) / height).toFixed(4)),
            uw: Number((Math.min(width, active.rect?.width ?? width) / width).toFixed(4)),
            vh: Number((Math.min(height, active.rect?.height ?? height) / height).toFixed(4)),
          },
          surface: 'desktop',
        });
      }
    } catch {
      // Ignored fallback
    }

    // 2. Query rich interactive UIAutomation tree from UiaTreeEngine (sub-50ms)
    try {
      const { uiaTreeEngine } = await import('../desktop/UiaTreeEngine.js');
      const uiaRoot = await uiaTreeEngine.captureHierarchy();
      if (uiaRoot) {
        const interactiveNodes = uiaTreeEngine.flattenInteractiveNodes(uiaRoot);
        const uiaElements = uiaTreeEngine.toVectorElements(interactiveNodes, width, height);
        // Offset IDs to avoid collision with window root element
        for (let i = 0; i < uiaElements.length; i++) {
          const uEl = uiaElements[i];
          uEl.id = elements.length + 1;
          uEl.sid = elements.length + 1;
          elements.push(uEl);
        }
      }
    } catch {
      // Fallback gracefully without throwing
    }

    return { elements, width, height, screenshotBuffer };
  }

  /**
   * Captures semantic vector elements from Android Mobile (Artemis UIAutomator).
   */
  private async extractMobileVectorElements(): Promise<{
    elements: VectorElement[];
    width: number;
    height: number;
    screenshotBuffer?: Buffer;
  }> {
    const width = 1080;
    const height = 2400;
    let screenshotBuffer: Buffer | undefined;

    try {
      const shotB64 = await artemisSuperpowers.screenshot();
      if (shotB64) {
        screenshotBuffer = Buffer.from(shotB64, 'base64');
      }
    } catch {
      // Graceful fallback
    }

    const elements: VectorElement[] = [];
    try {
      const androidNodes = await artemisSuperpowers.dumpUiHierarchy();
      let sidCounter = 1;
      for (const node of androidNodes) {
        const text = node.text || node.contentDesc || '';
        const isAction = Boolean(
          node.className?.includes('Button') ||
          node.className?.includes('ImageButton') ||
          node.resourceId
        );
        const isInput = Boolean(
          node.className?.includes('EditText') ||
          node.className?.includes('Input')
        );
        const w = node.bounds.right - node.bounds.left;
        const h = node.bounds.bottom - node.bounds.top;

        if (w > 10 && h > 10) {
          elements.push({
            id: sidCounter,
            sid: isAction || isInput ? sidCounter : undefined,
            role: isInput ? 'input' : isAction ? 'button' : 'text',
            text: text.trim().substring(0, 80),
            color: isAction ? '#10b981' : isInput ? '#38bdf8' : '#cbd5e1',
            interactive: isAction || isInput,
            bbox: {
              x: node.bounds.left,
              y: node.bounds.top,
              width: w,
              height: h,
            },
            normalizedBbox: {
              u: Number((node.bounds.left / width).toFixed(4)),
              v: Number((node.bounds.top / height).toFixed(4)),
              uw: Number((w / width).toFixed(4)),
              vh: Number((h / height).toFixed(4)),
            },
            surface: 'mobile',
          });
          sidCounter++;
        }
      }
    } catch (err: any) {
      logger.warn('SEMANTIC_VISION', `Mobile vector extraction fallback: ${err.message}`);
    }

    return { elements, width, height, screenshotBuffer };
  }

  /**
   * Primary Entry Point: Generates a full Semantic Vector Snapshot (SOM-V).
   */
  public async captureVectorized(
    surface: 'web' | 'desktop' | 'mobile' = 'web',
    options?: { roi?: RoIBoundingBox; includeThumbnail?: boolean }
  ): Promise<SemanticVectorSnapshot> {
    logger.info('SEMANTIC_VISION', `Capturing vectorized snapshot on surface: [${surface}]`);

    let extraction: {
      elements: VectorElement[];
      width: number;
      height: number;
      screenshotBuffer?: Buffer;
    };

    if (surface === 'web') {
      extraction = await this.extractWebVectorElements();
    } else if (surface === 'mobile') {
      extraction = await this.extractMobileVectorElements();
    } else {
      extraction = await this.extractDesktopVectorElements();
    }

    // Token savings calculation:
    // Raw bitmap vision tokens: ~1500 tokens.
    // Vector representation tokens: ~elements.length * 4 tokens.
    const rawTokens = 1500;
    const vectorTokens = Math.max(80, extraction.elements.length * 4);
    const tokenSavingsPercent = Number(
      Math.max(10, Math.min(95, ((rawTokens - vectorTokens) / rawTokens) * 100)).toFixed(1)
    );

    let macroThumbnailBase64: string | undefined;
    if (options?.includeThumbnail && extraction.screenshotBuffer) {
      const macro = await foveatedVisionPipeline.generateMacroOverview(extraction.screenshotBuffer, 512);
      macroThumbnailBase64 = macro.base64;
    }

    return {
      surface,
      timestamp: Date.now(),
      screenWidth: extraction.width,
      screenHeight: extraction.height,
      elements: extraction.elements,
      totalElementCount: extraction.elements.length,
      interactiveCount: extraction.elements.filter((e) => e.interactive).length,
      tokenSavingsPercent,
      macroThumbnailBase64,
    };
  }

  /**
   * Generates a crisp, lightweight SVG wireframe of the target surface.
   */
  public async exportSvg(surface: 'web' | 'desktop' | 'mobile' = 'web'): Promise<SvgWireframeResult> {
    const snapshot = await this.captureVectorized(surface);
    return svgWireframeGenerator.generate(snapshot.elements, snapshot.screenWidth, snapshot.screenHeight);
  }

  /**
   * Captures dual-channel Foveated Vision (Macro Overview + 1:1 Micro Crop).
   */
  public async captureFoveated(
    surface: 'web' | 'desktop' | 'mobile' = 'web',
    roi?: RoIBoundingBox
  ): Promise<FoveatedCaptureResult> {
    let screenshotBuffer: Buffer;

    if (surface === 'web') {
      const webRes = await this.extractWebVectorElements();
      screenshotBuffer = webRes.screenshotBuffer || (await desktopVisionEngine.captureScreenFast()).base64
        ? Buffer.from((await desktopVisionEngine.captureScreenFast()).base64, 'base64')
        : Buffer.alloc(0);
    } else if (surface === 'mobile') {
      const mobRes = await this.extractMobileVectorElements();
      screenshotBuffer = mobRes.screenshotBuffer || Buffer.alloc(0);
    } else {
      const shot = await desktopVisionEngine.captureScreenFast();
      screenshotBuffer = Buffer.from(shot.base64, 'base64');
    }

    const snapshot = await this.captureVectorized(surface);
    return foveatedVisionPipeline.processFoveated(screenshotBuffer, roi, snapshot.elements);
  }
}

export const semanticVectorVisionEngine = SemanticVectorVisionEngine.getInstance();
