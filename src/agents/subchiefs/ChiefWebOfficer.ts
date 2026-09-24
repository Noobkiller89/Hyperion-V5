/**
 * 🌐 ChiefWebOfficer.ts
 * ============================================================================
 * Subchief of Web Operations (Level 2 Command Layer).
 * 
 * Commands Manus Overlay, Stale Layer Reaper, B2B Web Automations, and
 * the dedicated AI Virtual Headless Chrome (dynamic virtual_chrome port).
 * Implements ISubchief with Saga compensation.
 * ============================================================================
 */

import { ISubchief, SubchiefHealth, SubchiefDirective, SubchiefExecutionResult, ITacticalExecutor } from '../types/AgentTypes.js';
import { manusOverlayExecutor } from '../executors/web/ManusOverlayExecutor.js';
import { overlayReaperExecutor } from '../executors/web/OverlayReaperExecutor.js';
import { b2bWebExecutor } from '../executors/web/B2bWebExecutor.js';
import { virtualChromeExecutor } from '../executors/web/VirtualChromeExecutor.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { logger } from '../../core/Logger.js';
import { dynamicPortManager } from '../../core/DynamicPortManager.js';

export interface WebTaskDirective extends SubchiefDirective {
  action:
    | 'ensure_overlay'
    | 'purge_layers'
    | 'click_badge'
    | 'whatsapp_send'
    | 'gmail_send'
    | 'gemini_prompt'
    | 'social_post'
    | 'virtual_chrome_launch'
    | 'virtual_chrome_eval'
    | 'virtual_chrome_status'
    | 'virtual_chrome_scrape';
  badgeId?: number;
  recipient?: string;
  message?: string;
  voucherPath?: string;
  subject?: string;
  body?: string;
  prompt?: string;
  caption?: string;
  imagePaths?: string[];
  videoPath?: string;
  platform?: string;
  port?: number;
  script?: string;
  urls?: string[];
  url?: string;
}

export class ChiefWebOfficer implements ISubchief {
  private static instance: ChiefWebOfficer;
  private executors: Map<string, ITacticalExecutor> = new Map();

  public readonly id = 'ChiefWebOfficer';
  public readonly domain = 'web' as const;
  public readonly capabilities = [
    'manus_overlay_canvas',
    'layer_reaper_ttl',
    'whatsapp_web_b2b',
    'gmail_web_playwright',
    'gemini_web_ui',
    'virtual_headless_chrome',
  ];

  private constructor() {
    this.executors.set('manus', manusOverlayExecutor);
    this.executors.set('reaper', overlayReaperExecutor);
    this.executors.set('b2b', b2bWebExecutor);
    this.executors.set('virtual_chrome', virtualChromeExecutor);
  }

  public static getInstance(): ChiefWebOfficer {
    if (!ChiefWebOfficer.instance) {
      ChiefWebOfficer.instance = new ChiefWebOfficer();
    }
    return ChiefWebOfficer.instance;
  }

  public getExecutors(): ITacticalExecutor[] {
    return Array.from(this.executors.values());
  }

  public getExecutor(idOrKey: string): ITacticalExecutor | undefined {
    return (
      this.executors.get(idOrKey) ||
      Array.from(this.executors.values()).find(
        (e) => e.id.toLowerCase() === idOrKey.toLowerCase()
      )
    );
  }

  /**
   * Health check for Web domain.
   */
  public async getHealth(): Promise<SubchiefHealth> {
    const start = Date.now();
    const isVisibleConnected = chromeConnection.isSocketConnected();
    const vStatus = await virtualChromeExecutor.getStatus();
    const isVirtualReady = vStatus.active;
    const latencyMs = Date.now() - start;

    return {
      domain: 'web',
      status: isVisibleConnected || isVirtualReady ? 'HEALTHY' : 'DEGRADED',
      surfaceReady: isVisibleConnected || isVirtualReady,
      activeExecutors: [
        'ManusOverlayExecutor',
        'OverlayReaperExecutor',
        'B2bWebExecutor',
        'VirtualChromeExecutor',
      ],
      latencyMs,
    };
  }

  /**
   * Autonomous self-healing for web incidents.
   */
  public async selfHeal(incident: string): Promise<boolean> {
    logger.warn('CHIEF:WEB', `Activating self-healing loop for incident: "${incident}"`);
    try {
      if (incident.includes('ECONNREFUSED') || incident.includes('offline')) {
        logger.info('CHIEF:WEB', 'Spawning isolated Virtual Chrome on the virtual_chrome port for emergency fallback...');
        const res = await virtualChromeExecutor.launch(dynamicPortManager.getAllocatedPort('virtual_chrome'));
        return res.active;
      }

      if (incident.includes('layer') || incident.includes('overlay')) {
        logger.info('CHIEF:WEB', 'Purging all stale layers and resetting Manus singleton...');
        await overlayReaperExecutor.purgeStaleOverlays();
        return true;
      }
      return false;
    } catch (err: any) {
      logger.error('CHIEF:WEB', `Self-healing failed: ${err.message}`);
      return false;
    }
  }

  /**
   * Execute tactical web directive via specialized executors.
   */
  public async executeDirective(
    directiveOrAction: WebTaskDirective | string,
    params: Record<string, any> = {}
  ): Promise<any> {
    const directive: WebTaskDirective =
      typeof directiveOrAction === 'string'
        ? { action: directiveOrAction as any, ...params }
        : directiveOrAction;

    const start = Date.now();
    logger.info('CHIEF:WEB', `Executing tactical web directive: [${directive.action}] (Trace: ${directive.traceId || 'none'})`);

    try {
      let data: any;

      switch (directive.action) {
        case 'purge_layers':
          data = await overlayReaperExecutor.purgeStaleOverlays();
          break;

        case 'ensure_overlay':
          try {
            data = await manusOverlayExecutor.ensureOverlayActive();
          } catch (err: any) {
            const healed = await this.selfHeal(err.message);
            if (healed) {
              data = { healed: true, note: 'Switched to Virtual Chrome fallback' };
            } else {
              throw err;
            }
          }
          break;

        case 'click_badge':
          if (directive.badgeId === undefined) throw new Error('badgeId is required for click_badge');
          data = await manusOverlayExecutor.clickBadge(directive.badgeId);
          break;

        case 'whatsapp_send':
          if (!directive.recipient) throw new Error('recipient is required for whatsapp_send');
          const waOk = await b2bWebExecutor.sendWhatsAppMessage(
            directive.recipient,
            directive.message || '',
            directive.voucherPath
          );
          data = { success: waOk, recipient: directive.recipient };
          break;

        case 'gmail_send':
          if (!directive.recipient || !directive.subject || !directive.body) throw new Error('recipient, subject and body required');
          const gmOk = await b2bWebExecutor.sendGmail(directive.recipient, directive.subject, directive.body, directive.voucherPath);
          data = { success: gmOk, recipient: directive.recipient };
          break;

        case 'gemini_prompt':
          if (!directive.prompt) throw new Error('prompt is required');
          const geminiText = await b2bWebExecutor.promptGemini(directive.prompt);
          data = { success: true, response: geminiText };
          break;

        case 'social_post':
          const { socialTools } = await import('../../browser/tools/SocialTools.js');
          if (directive.platform === 'tiktok' && directive.videoPath) {
            data = await socialTools.postToTikTok({
              videoPath: directive.videoPath,
              title: directive.caption || '',
            });
          } else {
            data = await socialTools.postToMeta({
              caption: directive.caption || '',
              imagePaths: directive.imagePaths,
            });
          }
          break;

        case 'virtual_chrome_launch':
          data = await virtualChromeExecutor.launch(directive.port || dynamicPortManager.getAllocatedPort('virtual_chrome'));
          break;

        case 'virtual_chrome_eval':
          if (!directive.script) throw new Error('script is required for virtual_chrome_eval');
          data = await virtualChromeExecutor.evaluateScript(directive.script);
          break;

        case 'virtual_chrome_scrape':
          if (!directive.url) throw new Error('url is required for virtual_chrome_scrape');
          const scrapeRes = await virtualChromeExecutor.scrapeUrls([directive.url]);
          data = scrapeRes[directive.url] || '';
          break;

        case 'virtual_chrome_status':
          data = await virtualChromeExecutor.getStatus();
          break;

        default:
          throw new Error(`Unknown web action: ${(directive as any).action}`);
      }

      return data;
    } catch (err: any) {
      logger.error('CHIEF:WEB', `Directive [${directive.action}] failed: ${err.message}`);
      throw err;
    }
  }

  /**
   * Compensating transaction hook for Saga Rollback.
   */
  public async compensateDirective(directive: WebTaskDirective): Promise<boolean> {
    logger.info('CHIEF:WEB', `Compensating web directive: [${directive.action}]`);
    if (directive.action === 'ensure_overlay' || directive.action === 'click_badge') {
      await overlayReaperExecutor.purgeStaleOverlays();
      return true;
    }
    if (directive.action === 'virtual_chrome_launch') {
      await virtualChromeExecutor.stop();
      return true;
    }
    return true;
  }
}

export const chiefWebOfficer = ChiefWebOfficer.getInstance();
