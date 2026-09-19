import { Request, Response } from 'express';
import { framebufferStreamer } from '../services/FramebufferStreamer.js';
import { SurfaceType, CoordinateClickPayload, BadgeClickPayload } from '../types/MissionControlTypes.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';
import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';
import { telemetryBroadcaster } from '../services/TelemetryBroadcaster.js';
import { logger } from '../../core/Logger.js';

export class StreamController {
  public static async getFrame(req: Request, res: Response): Promise<void> {
    const surface = req.params.surface as SurfaceType;
    if (!['chrome', 'desktop', 'mobile'].includes(surface)) {
      res.status(400).json({ error: `Invalid surface '${surface}'. Expected chrome, desktop, or mobile.` });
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
    const { surface, x, y, sid, button } = req.body;

    try {
      if (surface === 'chrome' && sid !== undefined) {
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
              button: 'left',
              clickCount: 1,
            });
            await chromeConnection.send('Input.dispatchMouseEvent', {
              type: 'mouseReleased',
              x: center.x,
              y: center.y,
              button: 'left',
              clickCount: 1,
            });
            res.json({ success: true, target: `badge:${sid}`, coordinates: center });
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
}
