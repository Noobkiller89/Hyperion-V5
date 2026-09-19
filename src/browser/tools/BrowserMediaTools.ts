import path from 'node:path';
import fs from 'node:fs';
import { chromeConnection } from '../ChromeConnection.js';
import { cdpSuperpowers } from '../CdpSuperpowers.js';
import { logger } from '../../core/Logger.js';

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
   * Uploads file Zero-Popup compliant:
   * Sets interceptor, locates backendNodeId, and injects directly via DOM.setFileInputFiles.
   */
  public async uploadFileZeroPopup(filePath: string, selector = 'input[type="file"]'): Promise<boolean> {
    const absPath = path.resolve(filePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File to upload not found: ${absPath}`);
    }

    logger.info('BROWSER', `Zero-Popup file upload: injecting ${absPath} into "${selector}"`);

    await chromeConnection.send('Page.enable');
    await chromeConnection.send('DOM.enable');
    await chromeConnection.send('Page.setInterceptFileChooserDialog', { enabled: true });

    // Request document node
    const doc = await chromeConnection.send('DOM.getDocument');
    const node = await chromeConnection.send('DOM.querySelector', {
      nodeId: doc.root.nodeId,
      selector,
    });

    if (!node?.nodeId) {
      throw new Error(`Selector "${selector}" not found for file upload`);
    }

    // Get backendNodeId
    const desc = await chromeConnection.send('DOM.describeNode', { nodeId: node.nodeId });
    const backendNodeId = desc.node.backendNodeId;

    await chromeConnection.send('DOM.setFileInputFiles', {
      files: [absPath],
      backendNodeId,
    });

    logger.info('BROWSER', `Zero-Popup upload succeeded for ${absPath}`);
    return true;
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
