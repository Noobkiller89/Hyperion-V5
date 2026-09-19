import { chromeConnection } from '../ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export class BrowserNavigationTools {
  public async navigate(url: string, timeoutMs = 30000): Promise<{ url: string; title: string }> {
    logger.info('BROWSER', `Navigating to: ${url}`);
    await chromeConnection.send('Page.enable');

    // Neutralize beforeunload to prevent blocking dialogs
    try {
      await chromeConnection.send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'window.onbeforeunload = null;',
      });
    } catch {}

    await chromeConnection.send('Page.navigate', { url });

    // Wait until load or timeout
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return this.getUrl();
  }

  public async getUrl(): Promise<{ url: string; title: string }> {
    const res = await chromeConnection.send('Runtime.evaluate', {
      expression: '({ url: window.location.href, title: document.title })',
      returnByValue: true,
    });
    return res?.result?.value || { url: '', title: '' };
  }

  public async reload(ignoreCache = false): Promise<boolean> {
    await chromeConnection.send('Page.reload', { ignoreCache });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return true;
  }

  public async goBack(): Promise<boolean> {
    const history = await chromeConnection.send('Page.getNavigationHistory');
    const currentIndex = history.currentIndex;
    if (currentIndex > 0) {
      const entry = history.entries[currentIndex - 1];
      await chromeConnection.send('Page.navigateToHistoryEntry', { entryId: entry.id });
      return true;
    }
    return false;
  }

  public async wait(ms: number): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, ms));
    return true;
  }

  public async waitForSelector(selector: string, timeoutMs = 15000): Promise<boolean> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      const res = await chromeConnection.send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector("${selector.replace(/"/g, '\\"')}"))`,
        returnByValue: true,
      });
      if (res?.result?.value === true) return true;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error(`Timeout waiting for selector: "${selector}"`);
  }
}

export const browserNavigationTools = new BrowserNavigationTools();
