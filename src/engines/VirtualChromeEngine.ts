/**
 * 🌐 VirtualChromeEngine.ts
 * ============================================================================
 * Dedicated Headless / Virtual Chrome Engine for Hyperion V5 (AI Sandbox).
 * 
 * Runs on dedicated Power-Grid port ~9907 with --headless=new and isolated profile.
 * Enables the AI to perform background scraping, PDF export, and token extraction
 * without popping up windows or interfering with the user's visible Chrome.
 * ============================================================================
 */

import { chromeLauncher } from '../browser/ChromeLauncher.js';
import { ChromeConnection } from '../browser/ChromeConnection.js';
import { profileCloner } from '../browser/ProfileCloner.js';
import { logger } from '../core/Logger.js';
import { dynamicPortManager } from '../core/DynamicPortManager.js';
import { processRegistry } from '../core/ProcessRegistry.js';

export interface VirtualChromeStatus {
  active: boolean;
  port: number;
  profileDir: string;
  isHeadless: boolean;
}

export class VirtualChromeEngine {
  private static instance: VirtualChromeEngine;
  private virtualPort = dynamicPortManager.getAllocatedPort('virtual_chrome');
  private virtualProfileDir = '';
  private isRunning = false;
  private virtualPid: number | undefined;

  private constructor() {
    this.virtualProfileDir = profileCloner.getTargetProfilePath(this.virtualPort);
  }

  public static getInstance(): VirtualChromeEngine {
    if (!VirtualChromeEngine.instance) {
      VirtualChromeEngine.instance = new VirtualChromeEngine();
    }
    return VirtualChromeEngine.instance;
  }

  /**
   * Launch the dedicated Virtual/Headless Chrome instance for the AI.
   */
  public async launchVirtualChrome(port = dynamicPortManager.getAllocatedPort('virtual_chrome'), urls: string[] = []): Promise<VirtualChromeStatus> {
    this.virtualPort = port;
    logger.info('VIRTUAL_CHROME', `Starting AI dedicated headless Chrome on port ${port}...`);

    try {
      const res = await chromeLauncher.launchIsolated({
        port: this.virtualPort,
        headless: true,
        urls,
        // Profile seeding (copying cookies/login data) runs synchronously before Chrome even spawns,
        // and AgentProfiles' equivalent wait for a real window is up to 30s — 8s here was consistently
        // too tight on a loaded machine and made every launch fail with a CDP timeout.
        timeoutMs: 30000,
      });

      this.isRunning = true;
      this.virtualProfileDir = res.profileDir;
      this.virtualPid = res.pid;
      processRegistry.track(res.pid, `Virtual Chrome (headless) :${port}`);

      logger.info('VIRTUAL_CHROME', `Virtual Chrome is ready on port ${port} (Headless: true)`);
      return {
        active: true,
        port: this.virtualPort,
        profileDir: this.virtualProfileDir,
        isHeadless: true,
      };
    } catch (err: any) {
      logger.warn('VIRTUAL_CHROME', `Virtual Chrome startup notice: ${err.message}`);
      return {
        active: false,
        port: this.virtualPort,
        profileDir: this.virtualProfileDir,
        isHeadless: true,
      };
    }
  }

  /**
   * Check if Virtual Chrome is active and ready on its dedicated port.
   */
  public async isReady(): Promise<boolean> {
    return chromeLauncher.isCdpReady(this.virtualPort, 500);
  }

  /**
   * Get status of Virtual Chrome.
   */
  public async getStatus(): Promise<VirtualChromeStatus> {
    const ready = await this.isReady();
    return {
      active: ready,
      port: this.virtualPort,
      profileDir: this.virtualProfileDir,
      isHeadless: true,
    };
  }

  /**
   * Execute silent background task in Virtual Chrome via CDP.
   */
  public async evaluateScript(script: string): Promise<any> {
    const ready = await this.isReady();
    if (!ready) {
      await this.launchVirtualChrome(this.virtualPort);
    }

    try {
      const conn = ChromeConnection.getInstance();
      return conn.send('Runtime.evaluate', { expression: script, returnByValue: true }, this.virtualPort);
    } catch (err: any) {
      logger.warn('VIRTUAL_CHROME', `Virtual evaluation error: ${err.message}`);
      return null;
    }
  }

  /**
   * Silently navigates to a URL, waits, and scrapes innerText and metadata.
   */
  public async scrapePage(url: string, waitMs = 2500): Promise<{ title: string; url: string; text: string }> {
    const ready = await this.isReady();
    if (!ready) {
      await this.launchVirtualChrome(this.virtualPort);
    }

    try {
      const conn = ChromeConnection.getInstance();
      await conn.send('Page.navigate', { url }, this.virtualPort);
      await new Promise((r) => setTimeout(r, waitMs));

      const res = await conn.send(
        'Runtime.evaluate',
        {
          expression: `JSON.stringify({ title: document.title, url: window.location.href, text: document.body.innerText.substring(0, 10000) })`,
          returnByValue: true,
        },
        this.virtualPort
      );

      const parsed = JSON.parse(res?.result?.value || '{}');
      return {
        title: parsed.title || '',
        url: parsed.url || url,
        text: parsed.text || '',
      };
    } catch (err: any) {
      logger.warn('VIRTUAL_CHROME', `Headless scrape error: ${err.message}`);
      return { title: '', url, text: '' };
    }
  }

  /**
   * Captures a base64 PNG screenshot of the headless page.
   */
  public async captureScreenshot(url?: string): Promise<string> {
    const ready = await this.isReady();
    if (!ready) {
      await this.launchVirtualChrome(this.virtualPort);
    }

    try {
      const conn = ChromeConnection.getInstance();
      if (url) {
        await conn.send('Page.navigate', { url }, this.virtualPort);
        await new Promise((r) => setTimeout(r, 2000));
      }
      const res = await conn.send('Page.captureScreenshot', { format: 'png' }, this.virtualPort);
      return res?.data || '';
    } catch (err: any) {
      logger.warn('VIRTUAL_CHROME', `Headless screenshot error: ${err.message}`);
      return '';
    }
  }

  /**
   * Cleanly closes the headless Chrome instance via CDP Browser.close.
   */
  public async stop(): Promise<boolean> {
    try {
      const ready = await this.isReady();
      if (ready) {
        const conn = ChromeConnection.getInstance();
        await conn.send('Browser.close', {}, this.virtualPort);
      }
      this.isRunning = false;
      processRegistry.untrack(this.virtualPid);
      logger.info('VIRTUAL_CHROME', 'Virtual Headless Chrome cleanly terminated');
      return true;
    } catch {
      this.isRunning = false;
      processRegistry.untrack(this.virtualPid);
      return true;
    }
  }
}

export const virtualChromeEngine = VirtualChromeEngine.getInstance();
