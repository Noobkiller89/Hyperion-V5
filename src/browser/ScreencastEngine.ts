import { chromeConnection } from './ChromeConnection.js';
import { logger } from '../core/Logger.js';

export interface ScreencastFrame {
  data: string; // base64 JPEG
  metadata: {
    offsetTop: number;
    pageScaleFactor: number;
    deviceWidth: number;
    deviceHeight: number;
    scrollOffsetX: number;
    scrollOffsetY: number;
    timestamp?: number;
  };
  sessionId: number;
}

export class ScreencastEngine {
  private static instance: ScreencastEngine;
  private streaming = false;
  private latestFrame: ScreencastFrame | null = null;
  private frameListeners: Array<(frame: ScreencastFrame) => void> = [];

  public static getInstance(): ScreencastEngine {
    if (!ScreencastEngine.instance) {
      ScreencastEngine.instance = new ScreencastEngine();
    }
    return ScreencastEngine.instance;
  }

  public async startScreencast(
    format: 'jpeg' | 'png' = 'jpeg',
    quality = 80,
    maxWidth = 1280,
    maxHeight = 720
  ): Promise<boolean> {
    if (this.streaming) return true;

    await chromeConnection.send('Page.enable');

    chromeConnection.on('Page.screencastFrame', (params: any) => {
      this.latestFrame = {
        data: params.data,
        metadata: params.metadata,
        sessionId: params.sessionId,
      };

      // Acknowledge frame to keep streaming flowing
      chromeConnection.send('Page.screencastFrameAck', { sessionId: params.sessionId }).catch(() => {});

      for (const listener of this.frameListeners) {
        try { listener(this.latestFrame); } catch {}
      }
    });

    await chromeConnection.send('Page.startScreencast', {
      format,
      quality,
      maxWidth,
      maxHeight,
      everyNthFrame: 1,
    });

    this.streaming = true;
    logger.info('VISION', `Screencast streaming started (Hyperion Legacy vision-start active)`);
    return true;
  }

  public async stopScreencast(): Promise<boolean> {
    if (!this.streaming) return true;

    let cdpStopped = true;
    try {
      await chromeConnection.send('Page.stopScreencast');
    } catch (err: any) {
      // Local state still resets below regardless (safe cleanup either
      // way), but a genuine failure to stop the Chrome-side screencast is
      // now logged instead of silently discarded.
      cdpStopped = false;
      logger.warn('VISION', `Page.stopScreencast failed (local state reset anyway): ${err.message}`);
    }

    this.streaming = false;
    this.latestFrame = null;
    logger.info('VISION', `Screencast streaming stopped (Hyperion Legacy vision-stop)`);
    return cdpStopped;
  }

  public getLatestFrame(): ScreencastFrame | null {
    return this.latestFrame;
  }

  public onFrame(callback: (frame: ScreencastFrame) => void): void {
    this.frameListeners.push(callback);
  }
}

export const screencastEngine = ScreencastEngine.getInstance();
