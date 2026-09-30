import { SurfaceFrame, StreamSurface } from '../types/MissionControlTypes.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';
import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';
import { dynamicPortManager } from '../../core/DynamicPortManager.js';
import { logger } from '../../core/Logger.js';
import sharp from 'sharp';

/** Real pixel size of a captured image (reads the header only). */
async function imageSize(b64: string): Promise<{ width: number; height: number } | null> {
  try {
    const m = await sharp(Buffer.from(b64, 'base64')).metadata();
    return m.width && m.height ? { width: m.width, height: m.height } : null;
  } catch {
    return null;
  }
}

/** Chrome clicks are in CSS px of the viewport; a screenshot is in device px (bigger on HiDPI). */
async function chromeViewport(port?: number): Promise<{ width: number; height: number } | null> {
  try {
    const m = await chromeConnection.send('Page.getLayoutMetrics', {}, port);
    const v = m?.cssVisualViewport || m?.visualViewport;
    return v?.clientWidth && v?.clientHeight ? { width: Math.round(v.clientWidth), height: Math.round(v.clientHeight) } : null;
  } catch {
    return null;
  }
}

export class FramebufferStreamer {
  private static instance: FramebufferStreamer;
  private frameCache: Map<StreamSurface, { frame: SurfaceFrame; cachedAt: number }> = new Map();
  private cacheTtlMs = 400; // 400ms frame cache for smooth streaming without overloading

  public static getInstance(): FramebufferStreamer {
    if (!FramebufferStreamer.instance) {
      FramebufferStreamer.instance = new FramebufferStreamer();
    }
    return FramebufferStreamer.instance;
  }

  /** Click-space size of the last real frame of a surface (for clicks given as 0..1 of the frame). */
  public lastSize(surface: StreamSurface): { width: number; height: number } | null {
    const f = this.frameCache.get(surface)?.frame;
    return f && !f.dataUrl.startsWith('data:image/svg') ? { width: f.width, height: f.height } : null;
  }

  public async captureFrame(surface: StreamSurface, forceFresh = false): Promise<SurfaceFrame> {
    const cached = this.frameCache.get(surface);
    const now = Date.now();
    if (!forceFresh && cached && now - cached.cachedAt < this.cacheTtlMs) {
      return cached.frame;
    }

    let frame: SurfaceFrame;

    switch (surface) {
      case 'chrome':
        frame = await this.captureChromeFrame();
        break;
      case 'desktop':
        frame = await this.captureDesktopFrame();
        break;
      case 'mobile':
        frame = await this.captureMobileFrame();
        break;
      case 'desktop_virtual':
        frame = await this.captureDesktopVirtualFrame();
        break;
      case 'chrome_virtual':
        frame = await this.captureChromeVirtualFrame();
        break;
    }

    this.frameCache.set(surface, { frame, cachedAt: now });
    return frame;
  }

  private async captureChromeFrame(): Promise<SurfaceFrame> {
    const timestamp = Date.now();
    try {
      // Follow whichever tab is really frontmost (the user may have switched it by hand) before
      // capturing, not whatever this socket first attached to.
      await chromeConnection.syncToFrontTab();
      if (!chromeConnection.isSocketConnected()) {
        await Promise.race([
          chromeConnection.getOrConnectWs(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Chrome connect timeout')), 1500)),
        ]).catch(() => {});
      }

      if (chromeConnection.isSocketConnected()) {
        const res = await chromeConnection.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 65,
        });

        if (res && res.data) {
          // Attempt to retrieve overlay badges (and pause state — the user can also toggle pause
          // from the on-page Manus button, so the dashboard must read it back, not just its own click).
          let badges: any[] = [];
          let manusPaused = false;
          try {
            const evalRes = await chromeConnection.send('Runtime.evaluate', {
              expression: `
                (function() {
                  var s = window.__HY_MANUS_SINGLETON;
                  if (!s) return { badges: [], paused: false };
                  var badges = (s.paused || !s.elements) ? [] : s.elements.map(function(e) {
                    return { sid: e.sid, tag: e.tag, text: (e.text || '').substring(0, 20), center: e.center };
                  });
                  return { badges: badges, paused: !!s.paused };
                })()
              `,
              returnByValue: true,
            });
            if (evalRes?.result?.value) {
              if (Array.isArray(evalRes.result.value.badges)) badges = evalRes.result.value.badges;
              manusPaused = !!evalRes.result.value.paused;
            }
          } catch {
            // Badges extraction optional
          }

          return {
            surface: 'chrome',
            timestamp,
            format: 'jpeg',
            dataUrl: `data:image/jpeg;base64,${res.data}`,
            ...((await chromeViewport()) ?? (await imageSize(res.data)) ?? { width: 1280, height: 720 }),
            badges,
            manusPaused,
          };
        }
      }
    } catch (err: any) {
      logger.debug('STREAMER', `Chrome frame capture notice: ${err.message}`);
    }

    return this.generatePlaceholderFrame('chrome', 'CHROME CDP STANDBY', '#00e5ff');
  }

  private async captureDesktopFrame(): Promise<SurfaceFrame> {
    const timestamp = Date.now();
    try {
      const b64 = await win32Superpowers.screenshot();
      if (b64 && b64.length > 50) {
        return {
          surface: 'desktop',
          timestamp,
          format: 'png',
          dataUrl: `data:image/png;base64,${b64}`,
          ...((await imageSize(b64)) ?? { width: 1920, height: 1080 }),
        };
      }
    } catch (err: any) {
      logger.debug('STREAMER', `Desktop frame capture notice: ${err.message}`);
    }

    return this.generatePlaceholderFrame('desktop', 'WIN32 SUPERBRIDGE STANDBY', '#a855f7');
  }

  private async captureMobileFrame(): Promise<SurfaceFrame> {
    const timestamp = Date.now();
    try {
      const b64 = await artemisSuperpowers.screenshot();
      if (b64 && b64.length > 50) {
        return {
          surface: 'mobile',
          timestamp,
          format: 'png',
          dataUrl: `data:image/png;base64,${b64}`,
          ...((await imageSize(b64)) ?? { width: 1080, height: 2400 }),
        };
      }
    } catch (err: any) {
      logger.debug('STREAMER', `Mobile frame capture notice: ${err.message}`);
    }

    return this.generatePlaceholderFrame('mobile', 'ARTEMIS ANDROID STANDBY', '#10b981');
  }

  /** Same Win32 bridge as captureDesktopFrame, but the AI's own secondary virtual desktop instance. */
  private async captureDesktopVirtualFrame(): Promise<SurfaceFrame> {
    const timestamp = Date.now();
    try {
      const port = dynamicPortManager.getAllocatedPort('desktop_bridge_virtual');
      const b64 = await win32Superpowers.screenshot(port);
      if (b64 && b64.length > 50) {
        return {
          surface: 'desktop_virtual',
          timestamp,
          format: 'png',
          dataUrl: `data:image/png;base64,${b64}`,
          ...((await imageSize(b64)) ?? { width: 1920, height: 1080 }),
        };
      }
    } catch (err: any) {
      logger.debug('STREAMER', `Virtual desktop frame capture notice: ${err.message}`);
    }

    return this.generatePlaceholderFrame('desktop_virtual', 'VIRTUAL DESKTOP (AI D2) STANDBY', '#f59e0b');
  }

  /**
   * Same CDP protocol as captureChromeFrame, but the headless virtual_chrome port explicitly —
   * ChromeConnection keys its sockets by port, so this never touches whichever port the visible
   * Chrome viewport (or an agent profile) is currently connected to.
   */
  private async captureChromeVirtualFrame(): Promise<SurfaceFrame> {
    const timestamp = Date.now();
    try {
      const port = dynamicPortManager.getAllocatedPort('virtual_chrome');
      if (!chromeConnection.isSocketConnected(port)) {
        await Promise.race([
          chromeConnection.getOrConnectWs(port),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Virtual Chrome connect timeout')), 1500)),
        ]).catch(() => {});
      }

      if (chromeConnection.isSocketConnected(port)) {
        const res = await chromeConnection.send('Page.captureScreenshot', { format: 'jpeg', quality: 65 }, port);
        if (res && res.data) {
          return {
            surface: 'chrome_virtual',
            timestamp,
            format: 'jpeg',
            dataUrl: `data:image/jpeg;base64,${res.data}`,
            ...((await chromeViewport(port)) ?? (await imageSize(res.data)) ?? { width: 1280, height: 720 }),
          };
        }
      }
    } catch (err: any) {
      logger.debug('STREAMER', `Virtual Chrome frame capture notice: ${err.message}`);
    }

    return this.generatePlaceholderFrame('chrome_virtual', 'VIRTUAL CHROME (HEADLESS) STANDBY', '#22d3ee');
  }

  public generatePlaceholderFrame(surface: StreamSurface, label: string, accentColor: string): SurfaceFrame {
    const width = surface === 'mobile' ? 360 : 640;
    const height = surface === 'mobile' ? 720 : 360;

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0a0e17" />
            <stop offset="100%" stop-color="#121826" />
          </linearGradient>
          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bg)" />
        <rect width="100%" height="100%" fill="url(#grid)" />
        <rect x="2" y="2" width="${width - 4}" height="${height - 4}" fill="none" stroke="${accentColor}" stroke-opacity="0.3" stroke-width="1.5" rx="6"/>
        <circle cx="${width / 2}" cy="${height / 2 - 20}" r="32" fill="rgba(255,255,255,0.02)" stroke="${accentColor}" stroke-width="1.5" stroke-dasharray="4,4"/>
        <text x="${width / 2}" y="${height / 2 + 30}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" fill="#f8fafc" text-anchor="middle" letter-spacing="2">
          ${label}
        </text>
        <text x="${width / 2}" y="${height / 2 + 50}" font-family="monospace" font-size="10" fill="#64748b" text-anchor="middle">
          HYPERION V5 TRINITY ENGINE
        </text>
      </svg>
    `;

    const base64Svg = Buffer.from(svg).toString('base64');

    return {
      surface,
      timestamp: Date.now(),
      format: 'png',
      dataUrl: `data:image/svg+xml;base64,${base64Svg}`,
      width,
      height,
    };
  }
}

export const framebufferStreamer = FramebufferStreamer.getInstance();
