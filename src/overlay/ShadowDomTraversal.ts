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
 * Collector injected into a page (or into one iframe's own world). Defines
 * getVisibleInteractableElements(): the elements a person could click right now, in this frame's
 * viewport coordinates, each with a `center` that is a point where the element is really on top.
 *
 * What it catches that the first version missed:
 *  - controls inside shadow DOM (the visibility test asked the document, which only ever answers
 *    with the shadow host, so every shadow control was dropped);
 *  - controls whose centre is covered (a badge, an icon) or that are partly off screen: several
 *    points of the visible part are tried, and the click point is one that is really on top;
 *  - clickables without semantic markup: cursor:pointer divs/spans/li (React/Vue onClick), labels,
 *    summary, options, tree items, menu check items;
 *  - icon-only buttons get a name from aria-labelledby, title, alt, or an <svg><title>.
 * Iframes are not walked here: each frame is collected in its own world by ManusOverlayEngine
 * (cross-site iframes live in another process, out of reach of this script).
 */
export const SHADOW_DOM_TRAVERSAL_FN = `
var HY_SELECTOR = 'button, a[href], a[onclick], input:not([type="hidden"]), textarea, select, summary, label, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"], [role="link"], [role="switch"], [role="checkbox"], [role="radio"], [role="combobox"], [role="option"], [role="treeitem"], [role="slider"], [role="spinbutton"], [role="searchbox"], [role="textbox"], [tabindex]:not([tabindex="-1"]), [contenteditable=""], [contenteditable="true"], [onclick]';
var HY_POINTER_TAGS = { DIV: 1, SPAN: 1, LI: 1, IMG: 1, SVG: 1, TD: 1, TR: 1, I: 1, P: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, ARTICLE: 1, SECTION: 1, FIGURE: 1, PICTURE: 1 };

function hyAllRoots(root, out) {
  out.push(root);
  var all = root.querySelectorAll('*');
  for (var i = 0; i < all.length; i++) {
    if (all[i].shadowRoot) hyAllRoots(all[i].shadowRoot, out);
  }
  return out;
}

function getAllDeepElements(root) {
  var roots = hyAllRoots(root || document, []);
  var seen = new Set();
  var els = [];
  for (var r = 0; r < roots.length; r++) {
    var found = roots[r].querySelectorAll(HY_SELECTOR);
    for (var i = 0; i < found.length; i++) {
      if (!seen.has(found[i])) { seen.add(found[i]); els.push(found[i]); }
    }
  }
  // Clickables that only say so through the cursor. Keep the outermost one of a pointer region,
  // and skip anything already inside a semantic control.
  for (var r2 = 0; r2 < roots.length; r2++) {
    var nodes = roots[r2].querySelectorAll('div, span, li, img, svg, td, tr, i, p, h1, h2, h3, h4, h5, h6, article, section, figure, picture');
    for (var j = 0; j < nodes.length; j++) {
      var n = nodes[j];
      if (seen.has(n) || !HY_POINTER_TAGS[n.tagName.toUpperCase()]) continue;
      if (n.closest && n.closest(HY_SELECTOR)) continue;
      var cs = window.getComputedStyle(n);
      if (cs.cursor !== 'pointer') continue;
      var parent = n.parentElement;
      if (parent && window.getComputedStyle(parent).cursor === 'pointer') continue;
      seen.add(n);
      els.push(n);
    }
  }
  return els;
}

function hyOwns(el, hit) {
  // true when "hit" is el or inside it, across shadow boundaries
  var node = hit;
  while (node) {
    if (node === el) return true;
    if (node.parentNode) node = node.parentNode;
    else if (node.host) node = node.host;
    else return false;
  }
  return false;
}

function hyName(el, isField) {
  var aria = el.getAttribute('aria-label');
  if (aria) return aria;
  var by = el.getAttribute('aria-labelledby');
  if (by) {
    var root = el.getRootNode ? el.getRootNode() : document;
    var parts = by.split(/\\s+/).map(function (id) {
      var n = root.getElementById ? root.getElementById(id) : document.getElementById(id);
      return n ? (n.innerText || n.textContent || '') : '';
    }).join(' ').trim();
    if (parts) return parts;
  }
  if (isField) {
    var lbl = el.labels && el.labels.length ? (el.labels[0].innerText || el.labels[0].textContent || '') : '';
    return el.getAttribute('placeholder') || lbl || el.getAttribute('name') || el.id || el.getAttribute('title') || '';
  }
  var text = el.innerText || el.textContent || el.value || '';
  if (text.trim()) return text;
  var title = el.getAttribute('title') || el.getAttribute('alt');
  if (title) return title;
  var img = el.querySelector && el.querySelector('img[alt], [title], svg title');
  if (img) return img.getAttribute('alt') || img.getAttribute('title') || img.textContent || '';
  return '';
}

function getVisibleInteractableElements() {
  var w = window.innerWidth, h = window.innerHeight;
  var all = getAllDeepElements(document);
  var valid = [];

  for (var i = 0; i < all.length; i++) {
    try {
      var el = all[i];
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      // Visible part of the element inside the viewport.
      var vl = Math.max(0, r.left), vt = Math.max(0, r.top), vr = Math.min(w, r.right), vb = Math.min(h, r.bottom);
      if (vr - vl < 3 || vb - vt < 3) continue;

      var style = window.getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      var tagU = el.tagName.toUpperCase();
      var isField = tagU === 'INPUT' || tagU === 'TEXTAREA' || tagU === 'SELECT';
      // Invisible native inputs styled through their label are still reachable through the label.
      if (parseFloat(style.opacity) === 0 && !isField) continue;

      // Ask the element's OWN root (document or shadow root) what is on top at a few points of the
      // visible part: centre first, then the four quarter points.
      var root = el.getRootNode && el.getRootNode().elementsFromPoint ? el.getRootNode() : document;
      var pts = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
      var hitPoint = null;
      for (var k = 0; k < pts.length && !hitPoint; k++) {
        var px = Math.round(vl + (vr - vl) * pts[k][0]), py = Math.round(vt + (vb - vt) * pts[k][1]);
        if (px >= w) px = w - 1;
        if (py >= h) py = h - 1;
        var stack = root.elementsFromPoint(px, py);
        if (stack && stack.length && hyOwns(el, stack[0])) hitPoint = { x: px, y: py };
        // A transparent native input under its styled label: the label is what gets the click.
        else if (isField && stack && stack.length && el.labels && el.labels.length && hyOwns(el.labels[0], stack[0])) hitPoint = { x: px, y: py };
      }
      if (!hitPoint) continue;

      var cleanText = hyName(el, isField).replace(/[\\u200b-\\u200f\\ufeff\\u00ad]/g, '').replace(/\\s+/g, ' ').trim().slice(0, 30);

      valid.push({
        el: el,
        tagName: el.tagName,
        type: el.getAttribute('type') || '',
        role: el.getAttribute('role') || '',
        text: cleanText,
        rect: { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
        center: hitPoint
      });
    } catch(e) {}
  }

  // A clickable nested in another one with (almost) the same box is the same target: keep the inner one.
  var out = [];
  for (var a = 0; a < valid.length; a++) {
    var dup = false;
    for (var b = 0; b < valid.length && !dup; b++) {
      if (a === b) continue;
      var A = valid[a], B = valid[b];
      if (A.el !== B.el && A.el.contains(B.el) &&
          Math.abs(A.rect.left - B.rect.left) < 4 && Math.abs(A.rect.top - B.rect.top) < 4 &&
          Math.abs(A.rect.width - B.rect.width) < 8 && Math.abs(A.rect.height - B.rect.height) < 8) dup = true;
    }
    if (!dup) out.push(valid[a]);
  }
  return out;
}
`;

/**
 * Standalone expression for one frame's own world (used for iframes): returns the elements as plain
 * data, in that frame's viewport coordinates.
 */
export const FRAME_COLLECTOR_EXPRESSION = `(function () {
  ${SHADOW_DOM_TRAVERSAL_FN}
  return getVisibleInteractableElements().map(function (it) {
    return { tagName: it.tagName, type: it.type, role: it.role, text: it.text, rect: it.rect, center: it.center };
  });
})()`;
