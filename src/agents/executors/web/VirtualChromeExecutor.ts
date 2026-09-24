/**
 * 🕶️ VirtualChromeExecutor.ts
 * ============================================================================
 * Web Executor (Level 3 Tactical Layer).
 * Controls the dedicated AI Virtual Chrome Headless instance on the dynamic virtual_chrome port.
 * Provides isolated scraping, background script evaluation, and snapshot extraction
 * strictly isolated from the user's own Chrome (Zero-Taskkill).
 * Implements ITacticalExecutor.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { virtualChromeEngine, VirtualChromeStatus } from '../../../engines/VirtualChromeEngine.js';
import { logger } from '../../../core/Logger.js';
import { dynamicPortManager } from '../../../core/DynamicPortManager.js';

export class VirtualChromeExecutor implements ITacticalExecutor {
  public readonly id = 'VirtualChromeExecutor';
  public readonly domain = 'web' as const;
  public readonly description = 'Manages dedicated AI Virtual Headless Chrome (dynamic virtual_chrome port) for background execution';
  public readonly capabilities = [
    'virtual_chrome_launch',
    'virtual_chrome_eval',
    'virtual_chrome_scrape',
    'virtual_chrome_status',
    'virtual_chrome_stop',
  ];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params } = context;

      if (action === 'virtual_chrome_launch') {
        const port = Number(params.port || dynamicPortManager.getAllocatedPort('virtual_chrome'));
        const status = await this.launch(port);
        return {
          success: status.active,
          data: status,
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'virtual_chrome_eval') {
        const script = params.script || 'document.title';
        const result = await this.evaluateScript(script);
        return {
          success: true,
          data: { result },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'virtual_chrome_scrape') {
        const urls = params.urls || (params.url ? [params.url] : []);
        const results = await this.scrapeUrls(urls);
        return {
          success: true,
          data: results,
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'virtual_chrome_status') {
        const status = await this.getStatus();
        return {
          success: true,
          data: status,
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'virtual_chrome_stop') {
        await this.stop();
        return {
          success: true,
          data: { stopped: true },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for VirtualChromeExecutor`,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async validate(_context: ExecutionContext): Promise<boolean> {
    const status = await this.getStatus();
    return status !== undefined;
  }

  public async compensate(_context: ExecutionContext): Promise<boolean> {
    logger.info('EXECUTOR:VIRTUAL_CHROME', 'Compensating: Stopping virtual chrome instance');
    await this.stop();
    return true;
  }

  // Domain-specific convenience methods
  public async launch(port: number = dynamicPortManager.getAllocatedPort('virtual_chrome')): Promise<VirtualChromeStatus> {
    logger.info('EXECUTOR:VIRTUAL_CHROME', `Launching dedicated Virtual Chrome on port ${port}`);
    return virtualChromeEngine.launchVirtualChrome(port);
  }

  public async evaluateScript(script: string): Promise<any> {
    return virtualChromeEngine.evaluateScript(script);
  }

  public async scrapeUrls(urls: string[]): Promise<Record<string, string>> {
    const results: Record<string, string> = {};
    for (const url of urls) {
      const page = await virtualChromeEngine.scrapePage(url);
      results[url] = page.text;
    }
    return results;
  }

  public async getStatus(): Promise<VirtualChromeStatus> {
    return virtualChromeEngine.getStatus();
  }

  public async stop(): Promise<void> {
    await virtualChromeEngine.stop();
  }
}

export const virtualChromeExecutor = new VirtualChromeExecutor();
