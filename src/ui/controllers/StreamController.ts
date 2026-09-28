import { Request, Response } from 'express';
import { framebufferStreamer } from '../services/FramebufferStreamer.js';
import { SurfaceType, StreamSurface, CoordinateClickPayload, BadgeClickPayload } from '../types/MissionControlTypes.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';
import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';
import { telemetryBroadcaster } from '../services/TelemetryBroadcaster.js';
import { logger } from '../../core/Logger.js';

export class StreamController {
  public static async getFrame(req: Request, res: Response): Promise<void> {
    const surface = req.params.surface as StreamSurface;
    if (!['chrome', 'desktop', 'mobile', 'desktop_virtual', 'chrome_virtual'].includes(surface)) {
      res.status(400).json({ error: `Invalid surface '${surface}'. Expected chrome, desktop, mobile, desktop_virtual, or chrome_virtual.` });
      return;
    }

    const force = req.query.force === 'true';
    try {
      const frame = await framebufferStreamer.captureFrame(surface, force);
      telemetryBroadcaster.recordScreenshot();
      res.json(frame);
    } catch (err: any) {
      logger.error('STREAM_CONTROLLER', `Failed to capture frame: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async handleClick(req: Request, res: Response): Promise<void> {
    const { surface, sid, button } = req.body;
    let { x, y } = req.body;
    // The viewer sends where it was clicked as 0..1 of the image; convert with the surface's REAL size
    // (the viewer used to multiply by a hard-coded 1920x1080 / 1080x2400 / 1280x720).
    if (x === undefined && req.body.nx !== undefined && req.body.ny !== undefined) {
      const nx = Number(req.body.nx);
      const ny = Number(req.body.ny);
      if (!(nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1)) {
        res.status(400).json({ error: 'nx and ny must be between 0 and 1.' });
        return;
      }
      const size = framebufferStreamer.lastSize(surface) ?? (await framebufferStreamer.captureFrame(surface, true), framebufferStreamer.lastSize(surface));
      if (!size) {
        res.status(409).json({ error: `No live frame of ${surface} yet, so its real size is unknown.` });
        return;
      }
      x = Math.min(size.width - 1, Math.round(nx * size.width));
      y = Math.min(size.height - 1, Math.round(ny * size.height));
    }

    try {
      if (surface === 'chrome') {
        if (sid !== undefined) {
          // Overlay badge click
          if (chromeConnection.isSocketConnected()) {
            const evalRes = await chromeConnection.send('Runtime.evaluate', {
              expression: `
                (function() {
                  const el = window.__HY_MANUS_SINGLETON?.elements?.find(e => e.sid === ${Number(sid)});
                  if (el && el.center) {
                    return { success: true, center: el.center };
                  }
                  return { success: false };
                })()
              `,
              returnByValue: true,
            });

            if (evalRes?.result?.value?.success) {
              const { center } = evalRes.result.value;
              await chromeConnection.send('Input.dispatchMouseEvent', {
                type: 'mousePressed',
                x: center.x,
                y: center.y,
                button: button || 'left',
                clickCount: 1,
              });
              await chromeConnection.send('Input.dispatchMouseEvent', {
                type: 'mouseReleased',
                x: center.x,
                y: center.y,
                button: button || 'left',
                clickCount: 1,
              });
              res.json({ success: true, target: `badge:${sid}`, coordinates: center });
              return;
            }
          }
        } else if (x !== undefined && y !== undefined) {
          // Direct physical coordinate click on Chrome
          if (chromeConnection.isSocketConnected()) {
            await chromeConnection.send('Input.dispatchMouseEvent', {
              type: 'mousePressed',
              x: Number(x),
              y: Number(y),
              button: button || 'left',
              clickCount: 1,
            });
            await chromeConnection.send('Input.dispatchMouseEvent', {
              type: 'mouseReleased',
              x: Number(x),
              y: Number(y),
              button: button || 'left',
              clickCount: 1,
            });
            res.json({ success: true, target: 'chrome_coords', x: Number(x), y: Number(y) });
            return;
          }
        }
      }

      if (surface === 'desktop' && x !== undefined && y !== undefined) {
        const ok = await win32Superpowers.click(Number(x), Number(y), button || 'left');
        res.json({ success: ok, target: 'desktop', x, y });
        return;
      }

      if (surface === 'mobile' && x !== undefined && y !== undefined) {
        const ok = await artemisSuperpowers.click({ coordinates: { x: Number(x), y: Number(y) } });
        res.json({ success: ok, target: 'mobile', x, y });
        return;
      }

      res.status(400).json({ error: 'Missing coordinates or valid target surface parameters.' });
    } catch (err: any) {
      logger.error('STREAM_CONTROLLER', `Click execution error: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async handleType(req: Request, res: Response): Promise<void> {
    const { surface, text, key } = req.body;

    try {
      if (surface === 'chrome') {
        if (chromeConnection.isSocketConnected()) {
          if (text) {
            await chromeConnection.send('Input.insertText', { text });
          } else if (key) {
            await chromeConnection.send('Input.dispatchKeyEvent', { type: 'keyDown', key });
            await chromeConnection.send('Input.dispatchKeyEvent', { type: 'keyUp', key });
          }
          res.json({ success: true, surface: 'chrome', text, key });
          return;
        }
      }

      if (surface === 'desktop') {
        if (text) {
          await win32Superpowers.setClipboard(text);
          await win32Superpowers.sendHardwareScancode('v', ['ctrl']);
        } else if (key) {
          await win32Superpowers.sendHardwareScancode(key);
        }
        res.json({ success: true, surface: 'desktop', text, key });
        return;
      }

      res.status(400).json({ error: 'Unsupported surface for typing or parameters missing.' });
    } catch (err: any) {
      logger.error('STREAM_CONTROLLER', `Type execution error: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }
}
