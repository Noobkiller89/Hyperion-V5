import path from 'node:path';
import fs from 'node:fs';
import { chromeConnection } from '../ChromeConnection.js';
import { cdpSuperpowers } from '../CdpSuperpowers.js';
import { logger } from '../../core/Logger.js';

import { fileInterceptor } from '../FileInterceptor.js';

export class BrowserMediaTools {
  private consoleLogs: Array<{ type: string; text: string; timestamp: number }> = [];

  constructor() {
    // Listen to console API events
    chromeConnection.on('Runtime.consoleAPICalled', (params: any) => {
      const text = (params.args || []).map((a: any) => a.value ?? a.description ?? '').join(' ');
      this.consoleLogs.push({
        type: params.type || 'log',
        text,
        timestamp: Date.now(),
      });
      if (this.consoleLogs.length > 500) this.consoleLogs.shift();
    });
  }

  /**
   * Uploads file Zero-Popup compliant via FileInterceptor.
   */
  public async uploadFileZeroPopup(filePath: string, selector = 'input[type="file"]'): Promise<boolean> {
    return fileInterceptor.uploadFileZeroPopup(filePath, selector);
  }

  public async handleDialog(accept: boolean, promptText?: string): Promise<boolean> {
    logger.info('BROWSER', `Handling native dialog: accept=${accept}, text="${promptText ?? ''}"`);
    await chromeConnection.send('Page.handleJavaScriptDialog', {
      accept,
      promptText,
    });
    return true;
  }

  public async getConsoleLogs(limit = 50): Promise<Array<{ type: string; text: string; timestamp: number }>> {
    return this.consoleLogs.slice(-limit);
  }

  public async clearConsoleLogs(): Promise<void> {
    this.consoleLogs = [];
  }
}

export const browserMediaTools = new BrowserMediaTools();
