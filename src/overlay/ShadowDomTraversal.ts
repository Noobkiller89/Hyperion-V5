export interface RawDomElement {
  tagName: string;
  type?: string;
  role?: string;
  text: string;
  ariaLabel?: string;
  rect: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  isShadow: boolean;
  isVisible: boolean;
}

/**
 * Traversal script string to be injected and executed directly in the browser.
 */
export const SHADOW_DOM_TRAVERSAL_FN = `
function getAllDeepElements(root) {
  root = root || document;
  var selector = 'button, a, input, textarea, select, [role="button"], [role="menuitem"], [role="tab"], [role="link"], [role="switch"], [role="checkbox"], [role="radio"], [role="combobox"], [tabindex]:not([tabindex="-1"]), [contenteditable="true"], [onclick]';
  var els = Array.from(root.querySelectorAll(selector));
  var allNodes = Array.from(root.querySelectorAll('*'));
  for (var i = 0; i < allNodes.length; i++) {
    if (allNodes[i].shadowRoot) {
      els = els.concat(getAllDeepElements(allNodes[i].shadowRoot));
    }
  }
  return els;
}

function getVisibleInteractableElements() {
  var w = window.innerWidth, h = window.innerHeight;
  var all = getAllDeepElements(document);
  var valid = [];

  for (var i = 0; i < all.length; i++) {
    try {
      var el = all[i];
      if (el.offsetWidth === 0 || el.offsetHeight === 0) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > w || r.top > h) continue;

      var style = window.getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) continue;

      var cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;

      var at = document.elementsFromPoint(cx, cy);
      if (!at || at.length === 0) continue;
      var top = at[0];
      var onTop = (top === el || el.contains(top) || (el.shadowRoot && el.shadowRoot.contains(top)));
      if (!onTop) continue;

      var aria = el.getAttribute('aria-label') || el.getAttribute('title') || '';
      var tagU = el.tagName;
      var isField = tagU === 'INPUT' || tagU === 'TEXTAREA' || tagU === 'SELECT';
      var fieldName = '';
      if (isField) {
        var lbl = el.labels && el.labels.length ? (el.labels[0].innerText || el.labels[0].textContent || '') : '';
        fieldName = el.getAttribute('placeholder') || lbl || el.getAttribute('name') || el.id || '';
      }
      var rawText = aria || (isField ? fieldName : (el.innerText || el.textContent || el.value || ''));
      var cleanText = rawText.replace(/[\\u200b-\\u200f\\ufeff\\u00ad]/g, '').replace(/\\s+/g, ' ').trim().slice(0, 30);

      valid.push({
        el: el,
        tagName: el.tagName,
        type: el.getAttribute('type') || '',
        role: el.getAttribute('role') || '',
        text: cleanText,
        rect: { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
      });
    } catch(e) {}
  }
  return valid;
}
`;
