import { chromeConnection } from '../ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export interface ScreenshotOptions {
  format?: 'png' | 'jpeg' | 'webp';
  quality?: number;
  fullPage?: boolean;
  clip?: { x: number; y: number; width: number; height: number; scale?: number };
}

export class BrowserInspectionTools {
  public async screenshot(options: ScreenshotOptions = {}): Promise<string> {
    const format = options.format || 'png';
    const quality = format !== 'png' ? options.quality || 80 : undefined;

    let clip = options.clip;
    if (options.fullPage) {
      const metrics = await chromeConnection.send('Page.getLayoutMetrics');
      const width = Math.ceil(metrics.contentSize.width);
      const height = Math.ceil(metrics.contentSize.height);
      clip = { x: 0, y: 0, width, height, scale: 1 };
    }

    const res = await chromeConnection.send('Page.captureScreenshot', {
      format,
      quality,
      clip,
    });
    return res.data;
  }

  public async getText(selector?: string): Promise<string> {
    const expr = selector
      ? `document.querySelector("${selector.replace(/"/g, '\\"')}")?.innerText || ""`
      : `document.body?.innerText || ""`;
    const res = await chromeConnection.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return res?.result?.value || '';
  }

  public async evaluate(expression: string, returnByValue = true): Promise<any> {
    const res = await chromeConnection.send('Runtime.evaluate', {
      expression,
      returnByValue,
      awaitPromise: true,
    });
    return res?.result?.value ?? res?.result;
  }

  public async printToPdf(): Promise<string> {
    const res = await chromeConnection.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
    });
    return res.data;
  }

  public async getCookies(urls?: string[]): Promise<any[]> {
    const res = await chromeConnection.send('Network.getCookies', { urls: urls || [] });
    return res.cookies || [];
  }

  public async setCookie(cookie: { name: string; value: string; domain: string; path?: string }): Promise<boolean> {
    await chromeConnection.send('Network.setCookie', {
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      path: cookie.path || '/',
    });
    return true;
  }

  public async clearCookies(): Promise<boolean> {
    await chromeConnection.send('Network.clearBrowserCookies');
    return true;
  }

  /**
   * Hyperion Legacy 'extract' tool: Structured extraction of tables and forms from the DOM.
   */
  public async extract(targetType: 'tables' | 'forms' | 'text' = 'tables'): Promise<any> {
    logger.info('BROWSER', `Extracting structured ${targetType} from page`);
    const script = `
      (() => {
        if ("${targetType}" === "tables") {
          const tables = Array.from(document.querySelectorAll('table'));
          return tables.map((t, idx) => {
            const rows = Array.from(t.querySelectorAll('tr')).map(r => 
              Array.from(r.querySelectorAll('th, td')).map(c => c.innerText.trim())
            );
            return { tableIndex: idx, rows };
          });
        } else if ("${targetType}" === "forms") {
          const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
          return inputs.map(i => ({
            name: i.name,
            id: i.id,
            type: i.type,
            value: i.value,
            placeholder: i.placeholder
          }));
        } else {
          return { title: document.title, text: document.body.innerText };
        }
      })()
    `;
    const res = await chromeConnection.send('Runtime.evaluate', { expression: script, returnByValue: true });
    return res?.result?.value;
  }
}

export const browserInspectionTools = new BrowserInspectionTools();
