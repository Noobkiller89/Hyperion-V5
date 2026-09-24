import { manusOverlayEngine, NormalizedOverlayElement } from '../../overlay/ManusOverlayEngine.js';
import { antiSelfDeception } from '../../overlay/AntiSelfDeception.js';
import { browserInputTools } from './BrowserInputTools.js';
import { browserNavigationTools } from './BrowserNavigationTools.js';
import { chromeConnection } from '../ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export class BrowserOverlayTools {
  public async injectOverlay(): Promise<{ count: number; elements: NormalizedOverlayElement[] }> {
    return manusOverlayEngine.injectOverlay();
  }

  public async getBadges(): Promise<NormalizedOverlayElement[]> {
    const res = await manusOverlayEngine.getBadgedElements();
    return res.elements;
  }

  public async clearOverlay(): Promise<boolean> {
    return manusOverlayEngine.clearOverlay();
  }

  /**
   * Clicks a Manus badge by number, executing the 3-phase click and verifying visual mutation (Anti-Self-Deception).
   */
  public async clickBadge(badgeId: number): Promise<{ success: boolean; mutationVerified: boolean; message: string }> {
    logger.info('OVERLAY', `Clicking Manus badge [${badgeId}] with Anti-Self-Deception pipeline`);
    const badges = await this.getBadges();
    const target = badges.find((b: NormalizedOverlayElement) => b.sid === badgeId);

    if (!target) {
      throw new Error(`Manus badge [${badgeId}] not found among ${badges.length} active badges`);
    }

    const { url: preUrl } = await browserNavigationTools.getUrl();
    const preSnapshot = antiSelfDeception.createSnapshot(preUrl, badges);

    // Perform biomechanical click on center of badge
    await browserInputTools.click(target.center.x, target.center.y);

    // Stochastic pause (400-800ms) to allow DOM / SPA state mutation
    const waitMs = 400 + Math.floor(Math.random() * 400);
    await new Promise((r) => setTimeout(r, waitMs));

    const { url: postUrl } = await browserNavigationTools.getUrl();
    const postBadges = await this.getBadges();
    const postSnapshot = antiSelfDeception.createSnapshot(postUrl, postBadges);
    const audit = antiSelfDeception.evaluateMutation(preSnapshot, postSnapshot);

    return {
      success: audit.mutated,
      mutationVerified: audit.mutated,
      message: audit.reasons.join('; ') || (audit.mutated ? 'UI mutated successfully' : 'Click dispatched but no verified UI mutation followed'),
    };
  }

  /**
   * Flashes a temporary neon-green bounding border around a Manus badge's
   * known rect for ~1.2s, then self-removes. Draws directly at the badge's
   * already-computed page coordinates (same source the overlay itself uses),
   * rather than re-querying the DOM, so it stays correct even if the
   * underlying element has since scrolled or re-rendered.
   */
  public async highlightBadge(badgeId: number): Promise<{ success: boolean; badgeId: number }> {
    const badges = await this.getBadges();
    const target = badges.find((b: NormalizedOverlayElement) => b.sid === badgeId);

    if (!target) {
      throw new Error(`Manus badge [${badgeId}] not found among ${badges.length} active badges`);
    }

    const { left, top, width, height } = target.rect;
    const script = `
      (() => {
        const el = document.createElement('div');
        el.style.cssText = 'position:fixed;left:${left}px;top:${top}px;width:${width}px;height:${height}px;' +
          'border:3px solid #39ff14;box-shadow:0 0 8px 2px #39ff14;border-radius:4px;' +
          'pointer-events:none;z-index:2147483647;transition:opacity 300ms ease-out;';
        document.body.appendChild(el);
        setTimeout(() => { el.style.opacity = '0'; }, 900);
        setTimeout(() => { el.remove(); }, 1200);
        return true;
      })()
    `;
    await chromeConnection.send('Runtime.evaluate', { expression: script, returnByValue: true });
    return { success: true, badgeId };
  }

  public async detectLayer(x: number, y: number): Promise<any> {
    const script = `
      (() => {
        const els = document.elementsFromPoint(${x}, ${y});
        return els.map((el, i) => ({
          layerIndex: i,
          tag: el.tagName,
          id: el.id,
          className: el.className,
          zIndex: window.getComputedStyle(el).zIndex
        }));
      })()
    `;
    const res = await chromeConnection.send('Runtime.evaluate', { expression: script, returnByValue: true });
    return res?.result?.value || [];
  }
}

export const browserOverlayTools = new BrowserOverlayTools();
