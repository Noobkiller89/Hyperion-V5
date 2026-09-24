import fs from 'node:fs';
import path from 'node:path';
import { chromeConnection } from './ChromeConnection.js';
import { logger } from '../core/Logger.js';

export interface FileChooserEvent {
  frameId: string;
  mode: 'selectSingle' | 'selectMultiple';
  backendNodeId?: number;
}

export class FileInterceptor {
  private static instance: FileInterceptor;
  private isIntercepting = false;
  private pendingFileToInject: string[] | null = null;

  private constructor() {
    this.setupEventListener();
  }

  public static getInstance(): FileInterceptor {
    if (!FileInterceptor.instance) {
      FileInterceptor.instance = new FileInterceptor();
    }
    return FileInterceptor.instance;
  }

  private setupEventListener(): void {
    chromeConnection.on('Page.fileChooserOpened', async (params: FileChooserEvent) => {
      logger.info('FILE_INTERCEPTOR', `Intercepted native OS fileChooserOpened event (mode: ${params.mode}, backendNodeId: ${params.backendNodeId})`);

      if (this.pendingFileToInject && this.pendingFileToInject.length > 0 && params.backendNodeId) {
        try {
          await chromeConnection.send('DOM.setFileInputFiles', {
            files: this.pendingFileToInject,
            backendNodeId: params.backendNodeId,
          });
          logger.info('FILE_INTERCEPTOR', `Successfully fulfilled file chooser dialog with: ${JSON.stringify(this.pendingFileToInject)}`);
          this.pendingFileToInject = null;
        } catch (err: any) {
          logger.error('FILE_INTERCEPTOR', `Failed to inject file into intercepted dialog: ${err.message}`);
        }
      }
    });
  }

  /**
   * Activates CDP file chooser dialog interception (Zero Windows Explorer popups).
   */
  public async enableInterception(): Promise<boolean> {
    if (this.isIntercepting) return true;
    try {
      await chromeConnection.send('Page.enable');
      await chromeConnection.send('DOM.enable');
      await chromeConnection.send('Page.setInterceptFileChooserDialog', { enabled: true });
      this.isIntercepting = true;
      logger.info('FILE_INTERCEPTOR', 'Zero-Popup file interception ENABLED via CDP');
      return true;
    } catch (err: any) {
      logger.warn('FILE_INTERCEPTOR', `Could not enable file chooser interception: ${err.message}`);
      return false;
    }
  }

  /**
   * Disables interception.
   */
  public async disableInterception(): Promise<boolean> {
    try {
      await chromeConnection.send('Page.setInterceptFileChooserDialog', { enabled: false });
      this.isIntercepting = false;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Arm next file chooser dialog to be intercepted and fulfilled with the specified file(s).
   */
  public armNextFileChooser(filePaths: string[]): void {
    const resolved = filePaths.map((f) => path.resolve(f));
    for (const f of resolved) {
      if (!fs.existsSync(f)) {
        throw new Error(`File to inject not found: ${f}`);
      }
    }
    this.pendingFileToInject = resolved;
  }

  /**
   * Direct zero-popup upload into an input element or trigger button.
   */
  public async uploadFileZeroPopup(filePath: string, selector = 'input[type="file"]'): Promise<boolean> {
    const absPath = path.resolve(filePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File to upload not found: ${absPath}`);
    }

    await this.enableInterception();

    // 1. Try direct DOM.setFileInputFiles on existing input element
    try {
      const doc = await chromeConnection.send('DOM.getDocument');
      const node = await chromeConnection.send('DOM.querySelector', {
        nodeId: doc.root.nodeId,
        selector,
      });

      if (node?.nodeId) {
        const desc = await chromeConnection.send('DOM.describeNode', { nodeId: node.nodeId });
        const backendNodeId = desc.node.backendNodeId;

        await chromeConnection.send('DOM.setFileInputFiles', {
          files: [absPath],
          backendNodeId,
        });

        logger.info('FILE_INTERCEPTOR', `Zero-Popup direct DOM injection succeeded for ${absPath}`);
        return true;
      }
    } catch (err: any) {
      logger.debug('FILE_INTERCEPTOR', `Direct selector lookup failed (${err.message}), falling back to trigger click...`);
    }

    // 2. Fallback: Arm interception and click the trigger element
    this.armNextFileChooser([absPath]);
    try {
      await chromeConnection.send('Runtime.evaluate', {
        expression: `document.querySelector('${selector.replace(/'/g, "\\'")}')?.click()`,
      });
      // Allow brief pause for event loop interception
      await new Promise((r) => setTimeout(r, 600));

      // The armed injection only really happened if setupEventListener's
      // Page.fileChooserOpened handler actually fired and consumed it
      // (clearing pendingFileToInject back to null). If the trigger selector
      // never matched, or no dialog ever opened, it's still armed here —
      // that's a real failure, not a successful upload.
      if (this.pendingFileToInject !== null) {
        this.pendingFileToInject = null;
        throw new Error(`File chooser dialog never opened for trigger selector "${selector}" — no file was uploaded.`);
      }
      return true;
    } catch (err: any) {
      throw new Error(`Failed to upload file via trigger "${selector}": ${err.message}`);
    }
  }

  /**
   * Alias for uploadFileZeroPopup.
   */
  public async uploadZeroPopup(filePath: string, selector = 'input[type="file"]'): Promise<boolean> {
    return this.uploadFileZeroPopup(filePath, selector);
  }
}

export const fileInterceptor = FileInterceptor.getInstance();
