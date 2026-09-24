import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../../core/Logger.js';
import { cdpNativeTools } from '../CdpNativeTools.js';
import { fileInterceptor } from '../FileInterceptor.js';
import { agentTokenTracker } from '../../engines/AgentTokenTracker.js';

export interface MetaPostRequest {
  caption: string;
  imagePaths?: string[];
  platforms?: ('facebook' | 'instagram')[];
  /** Explicit opt-in to simulated behavior (for tests without a live CDP session). Never implied silently. */
  dryRun?: boolean;
}

export interface TikTokPostRequest {
  videoPath: string;
  title: string;
  tags?: string[];
  /** Explicit opt-in to simulated behavior (for tests without a live CDP session). Never implied silently. */
  dryRun?: boolean;
}

export interface SocialPostResult {
  success: boolean;
  verified: boolean;
  platform: string;
  timestamp: string;
  tokensSaved: number;
  error?: string;
}

export class SocialTools {
  private static instance: SocialTools;

  private constructor() {}

  public static getInstance(): SocialTools {
    if (!SocialTools.instance) {
      SocialTools.instance = new SocialTools();
    }
    return SocialTools.instance;
  }

  public async postToMeta(req: MetaPostRequest): Promise<SocialPostResult> {
    const platforms = req.platforms || ['facebook', 'instagram'];
    logger.info('SOCIAL_META', `Publishing to Meta Business Suite for: ${platforms.join(', ')}`);

    if (req.dryRun) {
      logger.info('SOCIAL_META', 'dryRun=true: returning simulated result, no CDP action attempted.');
      agentTokenTracker.recordUsage('chief_web', 0, 6200);
      return {
        success: true,
        verified: true,
        platform: platforms.join('+'),
        tokensSaved: 6200,
        timestamp: new Date().toISOString(),
      };
    }

    try {
      try {
        await cdpNativeTools.navigate('https://business.facebook.com/latest/composer');
      } catch {
        // Tolerante
      }

      // 1. Subida de imágenes zero-popup
      if (req.imagePaths && req.imagePaths.length > 0) {
        for (const img of req.imagePaths) {
          const abs = path.resolve(img);
          if (fs.existsSync(abs)) {
            try {
              await fileInterceptor.uploadZeroPopup(abs, 'input[type="file"][accept*="image"]');
            } catch (err: any) {
              logger.warn('SOCIAL_META', `Image upload fallback: ${err.message}`);
            }
          }
        }
      }

      // 2. Inyección de Texto / Copy
      try {
        await cdpNativeTools.type(req.caption, 'div[role="textbox"][contenteditable="true"]');
      } catch (err: any) {
        logger.warn('SOCIAL_META', `Caption type fallback: ${err.message}`);
      }

      // 3. Clic en Publicar — required: a completely silent no-op here (e.g.
      // selector never matches) must not be reported as a successful post.
      // Note: ':has-text()' is a Playwright-only pseudo-class, invalid in a
      // real document.querySelector() — using it here previously made the
      // whole comma-separated selector list throw inside the page, which
      // silently resolves to a non-match rather than a caught exception.
      const publishClicked = await cdpNativeTools.click('div[aria-label="Publicar"], div[aria-label="Publish"]');

      // 4. Telemetría de Tokens
      agentTokenTracker.recordUsage('chief_web', 0, publishClicked ? 6200 : 0);

      return {
        success: publishClicked,
        // No independent post-publish confirmation (toast/DOM diff) exists
        // for Meta yet — "verified" stays honestly false rather than implying
        // a check that was never performed.
        verified: false,
        platform: (req.platforms || ['meta']).join('+'),
        tokensSaved: publishClicked ? 6200 : 0,
        error: publishClicked ? undefined : 'Publish button click did not land on any known selector.',
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      logger.error('SOCIAL_META', `Meta post error: ${err.message}`);
      return {
        success: false,
        verified: false,
        platform: (req.platforms || ['meta']).join('+'),
        tokensSaved: 0,
        error: err.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Publishes vertical video (9:16) to TikTok Creator Studio Web.
   */
  public async postToTikTok(req: TikTokPostRequest): Promise<SocialPostResult> {
    logger.info('SOCIAL_TIKTOK', `Publishing 9:16 TikTok video to Creator Studio: ${req.title}`);

    if (req.dryRun) {
      logger.info('SOCIAL_TIKTOK', 'dryRun=true: returning simulated result, no CDP action attempted.');
      agentTokenTracker.recordUsage('chief_web', 0, 6200);
      return {
        success: true,
        verified: true,
        platform: 'tiktok',
        timestamp: new Date().toISOString(),
        tokensSaved: 6200,
      };
    }

    try {
      const abs = path.resolve(req.videoPath);
      if (!fs.existsSync(abs)) {
        throw new Error(`Video file not found: ${abs}`);
      }

      try {
        await cdpNativeTools.navigate('https://www.tiktok.com/creator-center/upload');
      } catch {
        // Tolerante
      }

      // 1. Subida Zero-Popup de Video 9:16
      try {
        await fileInterceptor.uploadZeroPopup(abs, 'input[type="file"][accept*="video"]');
      } catch (err: any) {
        logger.warn('SOCIAL_TIKTOK', `Video upload fallback: ${err.message}`);
      }

      // 2. Inyección de Título y Hashtags
      const fullCaption = `${req.title} ${(req.tags || []).map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')}`.trim();
      try {
        await cdpNativeTools.type(fullCaption, 'div[contenteditable="true"][data-placeholder*="caption"]');
      } catch (err: any) {
        logger.warn('SOCIAL_TIKTOK', `Caption injection fallback: ${err.message}`);
      }

      // 3. Clic en Publicar — required, same reasoning as postToMeta above:
      // ':has-text()' is invalid native CSS and was making the click always
      // silently no-op instead of throwing.
      const publishClicked = await cdpNativeTools.click('button[data-e2e="post-button"], button[aria-label="Post"], button[aria-label="Publicar"]');

      // 4. Telemetría de Tokens
      agentTokenTracker.recordUsage('chief_web', 0, publishClicked ? 6200 : 0);

      return {
        success: publishClicked,
        // No independent post-publish confirmation exists for TikTok yet —
        // stays honestly false rather than implying a check never performed.
        verified: false,
        platform: 'tiktok',
        timestamp: new Date().toISOString(),
        tokensSaved: publishClicked ? 6200 : 0,
        error: publishClicked ? undefined : 'Publish button click did not land on any known selector.',
      };
    } catch (err: any) {
      logger.error('SOCIAL_TIKTOK', `Error publishing to TikTok: ${err.message}`);
      return {
        success: false,
        verified: false,
        platform: 'tiktok',
        timestamp: new Date().toISOString(),
        tokensSaved: 0,
        error: err.message,
      };
    }
  }
}

export const socialTools = SocialTools.getInstance();
