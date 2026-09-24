import { artemisSuperpowers } from '../mobile/ArtemisSuperpowers.js';
import { cdpNativeTools } from '../browser/CdpNativeTools.js';
import { chromeConnection } from '../browser/ChromeConnection.js';
import { framebufferStreamer } from '../ui/services/FramebufferStreamer.js';
import { logger } from './Logger.js';

export interface SyncAuthResult {
  success: boolean;
  otpCode?: string;
  injectedToWeb: boolean;
  message?: string;
  sourceText?: string;
}

export interface FileTransferResult {
  success: boolean;
  direction: 'mobile_to_pc' | 'pc_to_mobile';
  sourcePath: string;
  destPath: string;
  bytesTransferred?: number;
}

export class CrossSurfacePipeline {
  private static instance: CrossSurfacePipeline;

  private constructor() {}

  public static getInstance(): CrossSurfacePipeline {
    if (!CrossSurfacePipeline.instance) {
      CrossSurfacePipeline.instance = new CrossSurfacePipeline();
    }
    return CrossSurfacePipeline.instance;
  }

  /**
   * Listens for 2FA / OTP SMS notification on Android and automatically injects it into Chrome focused input.
   */
  public async syncAuthOtp(timeoutSeconds = 25): Promise<SyncAuthResult> {
    logger.info('CROSS_PIPELINE', `Starting 2FA OTP auto-sync listener (${timeoutSeconds}s window)...`);
    const startTime = Date.now();
    const maxMs = timeoutSeconds * 1000;

    while (Date.now() - startTime < maxMs) {
      try {
        const notif = await artemisSuperpowers.getFullOtpInfo();
        if (notif && notif.code) {
          logger.info('CROSS_PIPELINE', `Detected OTP code: ${notif.code} from message: "${notif.fullMessage || ''}"`);

          // Attempt to type into active focused input in Chrome
          let injected = false;
          try {
            if (chromeConnection.isSocketConnected()) {
              await cdpNativeTools.type(notif.code);
              injected = true;
              logger.info('CROSS_PIPELINE', `Successfully injected OTP code ${notif.code} into Chrome!`);
            }
          } catch (err: any) {
            logger.warn('CROSS_PIPELINE', `Could not inject OTP into Chrome: ${err.message}`);
          }

          return {
            success: true,
            otpCode: notif.code,
            injectedToWeb: injected,
            message: 'OTP retrieved from Android notification',
            sourceText: notif.fullMessage || '',
          };
        }
      } catch (err: any) {
        logger.warn('PIPELINE', `Could not read the OTP notification: ${err.message}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    return {
      success: false,
      injectedToWeb: false,
      message: `No OTP notification detected within ${timeoutSeconds}s`,
    };
  }

  /**
   * Transfers a file between Android (/sdcard/...) and Windows host PC.
   */
  public async transferFile(
    direction: 'mobile_to_pc' | 'pc_to_mobile',
    sourcePath: string,
    destPath: string
  ): Promise<FileTransferResult> {
    logger.info('CROSS_PIPELINE', `Executing cross-surface file transfer [${direction}]: ${sourcePath} -> ${destPath}`);

    if (direction === 'mobile_to_pc') {
      const ok = await artemisSuperpowers.pullFile(sourcePath, destPath);
      return {
        success: ok,
        direction,
        sourcePath,
        destPath,
      };
    }

    // PC to mobile
    try {
      const { execSync } = await import('node:child_process');
      execSync(`adb push "${sourcePath}" "${destPath}"`, { timeout: 15000 });
      return {
        success: true,
        direction,
        sourcePath,
        destPath,
      };
    } catch (err: any) {
      logger.warn('CROSS_PIPELINE', `Push to mobile failed: ${err.message}`);
      return {
        success: false,
        direction,
        sourcePath,
        destPath,
      };
    }
  }

  /**
   * Generates a composite split-view descriptor for Web + Desktop + Mobile.
   */
  public async getCompositeState(): Promise<{
    timestamp: number;
    web: any;
    desktop: any;
    mobile: any;
  }> {
    const [web, desktop, mobile] = await Promise.all([
      framebufferStreamer.captureFrame('chrome'),
      framebufferStreamer.captureFrame('desktop'),
      framebufferStreamer.captureFrame('mobile'),
    ]);

    return {
      timestamp: Date.now(),
      web,
      desktop,
      mobile,
    };
  }
}

export const crossSurfacePipeline = CrossSurfacePipeline.getInstance();
