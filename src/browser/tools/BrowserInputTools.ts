import { chromeConnection } from '../ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export class BrowserInputTools {
  /**
   * Biomechanical 3-Phase Physical Mouse Click:
   * 1. mouseMoved
   * 2. Stochastic wait (40-90ms)
   * 3. mousePressed
   * 4. Stochastic wait (60-120ms)
   * 5. mouseReleased
   */
  public async click(
    x: number,
    y: number,
    button: 'left' | 'right' | 'middle' = 'left',
    clickCount = 1
  ): Promise<boolean> {
    logger.info('BROWSER', `3-Phase click at (${x}, ${y}) [${button}]`);

    await chromeConnection.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
    });

    const wait1 = 40 + Math.floor(Math.random() * 50);
    await new Promise((r) => setTimeout(r, wait1));

    await chromeConnection.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button,
      clickCount,
    });

    const wait2 = 60 + Math.floor(Math.random() * 60);
    await new Promise((r) => setTimeout(r, wait2));

    await chromeConnection.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button,
      clickCount,
    });

    return true;
  }

  /**
   * Clicks an element matching a CSS selector via DOM script dispatch.
   */
  public async clickSelector(selector: string): Promise<boolean> {
    logger.info('BROWSER', `Clicking selector "${selector}"`);
    const script = `
      (() => {
        const el = document.querySelector('${selector.replace(/'/g, "\\'")}');
        if (el) {
          el.click();
          return true;
        }
        return false;
      })()
    `;
    const res = await chromeConnection.send('Runtime.evaluate', { expression: script, returnByValue: true });
    return res?.result?.value === true;
  }

  /**
   * Stochastic human-like typing with randomized intervals between key strokes.
   */
  public async type(text: string, selector?: string, clearFirst = false): Promise<boolean> {
    if (selector) {
      // Focus element
      await chromeConnection.send('Runtime.evaluate', {
        expression: `
          (() => {
            const el = document.querySelector("${selector.replace(/"/g, '\\"')}");
            if (el) {
              el.focus();
              ${clearFirst ? "if ('value' in el) el.value = '';" : ''}
              return true;
            }
            return false;
          })()
        `,
      });
    }

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      await chromeConnection.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        text: char,
        unmodifiedText: char,
      });

      await chromeConnection.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
      });

      const delay = 35 + Math.floor(Math.random() * 50);
      await new Promise((r) => setTimeout(r, delay));
    }

    return true;
  }

  public async hover(x: number, y: number): Promise<boolean> {
    await chromeConnection.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
    });
    return true;
  }

  public async scroll(deltaX: number, deltaY: number, x = 100, y = 100): Promise<boolean> {
    await chromeConnection.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x,
      y,
      deltaX,
      deltaY,
    });
    return true;
  }

  public async select(selector: string, value: string): Promise<boolean> {
    const script = `
      (() => {
        const el = document.querySelector("${selector.replace(/"/g, '\\"')}");
        if (el) {
          el.value = "${value.replace(/"/g, '\\"')}";
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        return false;
      })()
    `;
    const res = await chromeConnection.send('Runtime.evaluate', { expression: script, returnByValue: true });
    return res?.result?.value === true;
  }

  public async dragAndDrop(fromX: number, fromY: number, toX: number, toY: number): Promise<boolean> {
    await chromeConnection.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fromX, y: fromY });
    await new Promise((r) => setTimeout(r, 50));
    await chromeConnection.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fromX, y: fromY, button: 'left' });
    await new Promise((r) => setTimeout(r, 80));
    await chromeConnection.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: toX, y: toY });
    await new Promise((r) => setTimeout(r, 80));
    await chromeConnection.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: toX, y: toY, button: 'left' });
    return true;
  }
}

export const browserInputTools = new BrowserInputTools();
