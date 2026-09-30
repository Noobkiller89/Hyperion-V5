import { SHADOW_DOM_TRAVERSAL_FN } from './ShadowDomTraversal.js';

export interface OverlayElementDescriptor {
  sid: number;
  tagName: string;
  type: string;
  role: string;
  text: string;
  color: string;
  rect: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  center: {
    x: number;
    y: number;
  };
  /** URL of the iframe the element lives in (absent for the page itself). */
  frame?: string;
}

/**
 * Builds the self-contained JavaScript IIFE for injecting the Manus Overlay V5 into Chrome.
 */
export function buildManusOverlayInjectionScript(): string {
  return `
(function() {
  // 1. Singleton cleanup: Destroy existing instance cleanly
  if (window.__HY_MANUS_SINGLETON && typeof window.__HY_MANUS_SINGLETON.destroy === 'function') {
    try {
      window.__HY_MANUS_SINGLETON.destroy();
    } catch(e) {}
  }

  ${SHADOW_DOM_TRAVERSAL_FN}

  // 10 Semantic Colors Definition
  var SEMANTIC_PALETTE = {
    BUTTON:   { fill: 'rgba(255, 51, 102, 0.45)',  border: '#FF3366' }, // Neon Pink: Submit / Actions
    INPUT:    { fill: 'rgba(51, 204, 255, 0.45)',  border: '#33CCFF' }, // Cyan: Text / Search / Editable
    TOGGLE:   { fill: 'rgba(51, 255, 102, 0.45)',  border: '#33FF66' }, // Neon Green: Switch / Checkbox / Radio
    LINK:     { fill: 'rgba(255, 204, 0, 0.45)',   border: '#FFCC00' }, // Amber Yellow: Navigation
    SELECT:   { fill: 'rgba(204, 51, 255, 0.45)',  border: '#CC33FF' }, // Neon Purple: Dropdowns
    TAB:      { fill: 'rgba(255, 102, 0, 0.45)',   border: '#FF6600' }, // Orange: Tabs / Accordions
    ICON:     { fill: 'rgba(0, 255, 204, 0.45)',   border: '#00FFCC' }, // Turquoise: Icons / SVGs
    ALERT:    { fill: 'rgba(255, 0, 102, 0.45)',   border: '#FF0066' }, // Magenta: Toasts / Badges
    MODAL:    { fill: 'rgba(153, 255, 51, 0.45)',  border: '#99FF33' }, // Lime: Dialogs / Modals
    GENERIC:  { fill: 'rgba(255, 255, 255, 0.35)', border: '#FFFFFF' }  // Pure White: Others
  };

  function classifySemanticColor(el) {
    var tag = el.tagName ? el.tagName.toUpperCase() : '';
    var role = (el.getAttribute('role') || '').toLowerCase();
    var type = (el.getAttribute('type') || '').toLowerCase();
    var cls = (el.className && typeof el.className === 'string' ? el.className.toLowerCase() : '');

    if (tag === 'BUTTON' || role === 'button' || type === 'submit') return SEMANTIC_PALETTE.BUTTON;
    if (tag === 'INPUT' && ['text', 'search', 'email', 'password', 'tel', 'url', 'number'].indexOf(type) !== -1) return SEMANTIC_PALETTE.INPUT;
    if (tag === 'TEXTAREA' || el.isContentEditable) return SEMANTIC_PALETTE.INPUT;
    if (type === 'checkbox' || type === 'radio' || role === 'switch' || role === 'checkbox') return SEMANTIC_PALETTE.TOGGLE;
    if (tag === 'A' || role === 'link') return SEMANTIC_PALETTE.LINK;
    if (tag === 'SELECT' || role === 'combobox' || role === 'listbox') return SEMANTIC_PALETTE.SELECT;
    if (role === 'tab' || cls.indexOf('nav-tab') !== -1 || cls.indexOf('tab') !== -1) return SEMANTIC_PALETTE.TAB;
    if (tag === 'SVG' || tag === 'PATH' || cls.indexOf('icon') !== -1) return SEMANTIC_PALETTE.ICON;
    if (role === 'alert' || cls.indexOf('toast') !== -1 || cls.indexOf('badge') !== -1) return SEMANTIC_PALETTE.ALERT;
    if (role === 'dialog' || role === 'modal' || tag === 'DIALOG') return SEMANTIC_PALETTE.MODAL;
    return SEMANTIC_PALETTE.GENERIC;
  }

  // Stylesheet injection
  var STYLE_ID = 'hyperion-manus-style';
  var existingStyle = document.getElementById(STYLE_ID);
  if (!existingStyle) {
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#hyperion-overlay-root { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace; }',
      '.hy-hud-banner { position: fixed; top: 6px; left: 50%; transform: translateX(-50%); background: rgba(10, 15, 30, 0.92); color: #00FFCC; border: 1px solid #00FFCC; border-radius: 6px; padding: 4px 14px; font: bold 11px monospace; box-shadow: 0 4px 16px rgba(0,0,0,0.5); pointer-events: none; z-index: 2147483647; white-space: nowrap; }',
      '.hy-badge-tag { position: fixed; pointer-events: none; border: 2px solid; border-radius: 4px; box-sizing: border-box; display: flex; align-items: flex-start; justify-content: flex-start; font: bold 10px/12px monospace; color: #FFFFFF; text-shadow: 0 0 3px #000, 0 0 6px #000; padding: 1px 3px; z-index: 2147483647; }',
      '.hy-badge-pill { background: rgba(0,0,0,0.85); border-radius: 3px; padding: 1px 4px; margin-top: -2px; margin-left: -2px; border: 1px solid; border-color: inherit; }',
      '.hy-toggle-btn { position: fixed; bottom: 10px; right: 10px; pointer-events: auto; cursor: pointer; background: rgba(10, 15, 30, 0.92); color: #00FFCC; border: 1px solid #00FFCC; border-radius: 20px; padding: 6px 12px; font: bold 11px monospace; box-shadow: 0 4px 16px rgba(0,0,0,0.5); z-index: 2147483647; white-space: nowrap; user-select: none; transition: opacity 0.15s; }',
      '.hy-toggle-btn:hover { opacity: 0.85; }',
      '.hy-toggle-btn.hy-paused { color: #FFCC00; border-color: #FFCC00; }'
    ].join('\\n');
    document.head.appendChild(style);
  }

  // Create or retrieve root container
  var ROOT_ID = 'hyperion-overlay-root';
  var root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = ROOT_ID;
    document.documentElement.appendChild(root);
  }

  // On-page pause/resume control, kept OUTSIDE root so it stays visible and clickable even while
  // root is display:none (paused) — otherwise the user would have no way to resume from the page
  // itself and would have to go back to the dashboard.
  var TOGGLE_ID = 'hyperion-manus-toggle';
  var existingToggle = document.getElementById(TOGGLE_ID);
  if (existingToggle) existingToggle.remove();
  var toggleBtn = document.createElement('div');
  toggleBtn.id = TOGGLE_ID;
  toggleBtn.className = 'hy-toggle-btn';
  toggleBtn.textContent = '⏸ Manus';
  toggleBtn.addEventListener('click', function () {
    var s = window.__HY_MANUS_SINGLETON;
    if (!s) return;
    if (s.paused) { s.resume(); } else { s.pause(); }
  });
  document.documentElement.appendChild(toggleBtn);

  var currentElements = [];
  // Elements of iframes, collected by ManusOverlayEngine in each frame's own world and already
  // translated to this page's viewport (cross-site iframes cannot be read from here).
  var frameElements = [];
  var isRendering = false;

  function renderOverlay() {
    if (isRendering) return;
    isRendering = true;

    try {
      var rawItems = getVisibleInteractableElements().concat(frameElements.map(function (f) {
        return { el: null, tagName: f.tagName, type: f.type, role: f.role, text: f.text, rect: f.rect, center: f.center, frame: f.frame };
      }));
      root.innerHTML = '';
      currentElements = [];

      // Render HUD banner
      var banner = document.createElement('div');
      banner.className = 'hy-hud-banner';
      banner.textContent = '⚡ CAPA MANUS V5 ACTIVA [' + rawItems.length + ' ELEMENTOS]';
      root.appendChild(banner);

      for (var i = 0; i < rawItems.length; i++) {
        var item = rawItems[i];
        var sid = i + 1;
        var r = item.rect;
        var color = item.el ? classifySemanticColor(item.el) : SEMANTIC_PALETTE.GENERIC;

        var box = document.createElement('div');
        box.className = 'hy-badge-tag';
        box.style.left = r.left + 'px';
        box.style.top = r.top + 'px';
        box.style.width = r.width + 'px';
        box.style.height = r.height + 'px';
        box.style.backgroundColor = color.fill;
        box.style.borderColor = color.border;

        var pill = document.createElement('span');
        pill.className = 'hy-badge-pill';
        var label = '[' + sid + ']';
        if (item.text && item.text.length > 0) {
          label += ' ' + item.text.slice(0, 14);
        }
        pill.textContent = label;
        box.appendChild(pill);
        root.appendChild(box);

        currentElements.push({
          sid: sid,
          tagName: item.tagName,
          type: item.type,
          role: item.role,
          text: item.text,
          color: color.border,
          rect: item.rect,
          // A point where the element is really on top (its centre may be covered or off screen).
          center: item.center || { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) },
          frame: item.frame || undefined
        });
      }
    } catch(err) {
      console.error('[HYPERION-MANUS-OVERLAY] Render error:', err);
    } finally {
      isRendering = false;
    }
  }

  renderOverlay();

  // Re-render when the page changes, coalesced (a busy SPA fires hundreds of mutations a second and
  // re-scanning on each one froze heavy pages), plus a slow safety tick for CSS-only changes.
  var pending = null;
  function scheduleRender() {
    if (pending) return;
    pending = setTimeout(function () { pending = null; renderOverlay(); }, 120);
  }
  var loopTimer = setInterval(renderOverlay, 1000);

  var observer = new MutationObserver(scheduleRender);
  observer.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'disabled', 'aria-hidden'] });

  // Eventos de scroll y resize
  var onScrollOrResize = function() { scheduleRender(); };
  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });

  // Expose Singleton
  window.__HY_MANUS_SINGLETON = {
    version: '5.0.0',
    timer: loopTimer,
    observer: observer,
    scrollListener: onScrollOrResize,
    paused: false,
    getElements: function() {
      return currentElements;
    },
    // Hides the badges and stops the render loop WITHOUT wiping currentElements/the singleton, so the
    // user can click around the real page with nothing on top, and resuming is instant (no re-scan,
    // sid numbers stay the same) instead of a full destroy()+reinject().
    pause: function() {
      if (this.paused) return;
      this.paused = true;
      root.style.display = 'none';
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      if (pending) { clearTimeout(pending); pending = null; }
      if (this.observer) { this.observer.disconnect(); }
      toggleBtn.textContent = '▶ Manus';
      toggleBtn.classList.add('hy-paused');
    },
    resume: function() {
      if (!this.paused) return;
      this.paused = false;
      root.style.display = '';
      if (!this.timer) { this.timer = setInterval(renderOverlay, 1000); }
      if (this.observer) { this.observer.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'disabled', 'aria-hidden'] }); }
      renderOverlay();
      toggleBtn.textContent = '⏸ Manus';
      toggleBtn.classList.remove('hy-paused');
    },
    // Several callers read .elements (viewer badges, badge clicks, vector vision); it did not exist.
    get elements() {
      return currentElements;
    },
    setFrameElements: function(list) {
      frameElements = Array.isArray(list) ? list : [];
      renderOverlay();
      return currentElements;
    },
    destroy: function() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (pending) {
        clearTimeout(pending);
        pending = null;
      }
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      window.removeEventListener('scroll', this.scrollListener);
      window.removeEventListener('resize', this.scrollListener);
      var r = document.getElementById(ROOT_ID);
      if (r) r.remove();
      var s = document.getElementById(STYLE_ID);
      if (s) s.remove();
      var t = document.getElementById(TOGGLE_ID);
      if (t) t.remove();
      window.__HY_MANUS_SINGLETON = null;
    }
  };

  return {
    success: true,
    count: currentElements.length,
    elements: currentElements
  };
})();
`;
}
