import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../../core/StatePaths.js';
import { chromeConnection } from '../ChromeConnection.js';
import { manusOverlayEngine, type NormalizedOverlayElement } from '../../overlay/ManusOverlayEngine.js';
import { agentProfileManager } from '../AgentProfiles.js';
import { flowRecorder } from '../FlowRecorder.js';
import { clickMatrix, drawGrid } from '../../vision/ClickMatrix.js';

/**
 * High-level, token-cheap web actions over any Hyperion profile (each profile
 * has its own CDP port). The agent names what it wants ("click Accounting"),
 * never a port, a selector or a coordinate. Results are compact TEXT (what
 * changed), not screenshots: a full-page image costs thousands of tokens, a
 * changed-elements list a few hundred.
 */
export interface WebActionArgs {
  profile?: string;
  action:
    | 'snapshot'
    | 'click'
    | 'type'
    | 'goto'
    | 'press'
    | 'shot'
    | 'select'
    | 'print_pdf'
    | 'wait'
    | 'guard'
    | 'unguard'
    | 'downloads';
  /** Visible text of the element (case-insensitive) or its numeric badge id. */
  target?: string | number;
  /** Which match to use when several elements share the text (1-based). */
  index?: number;
  /**
   * Text to type (type), URL (goto), key name (press), option text (select), output file (print_pdf),
   * URL/text pattern (wait), button text (guard) or folder (downloads).
   */
  value?: string;
  /** type: press Enter after typing. */
  submit?: boolean;
  /** type: send one real key event per character (for inputs whose validation only listens to keys). */
  keys?: boolean;
  /** wait: what to wait for (default url_leaves: the URL stops matching value, e.g. after a login). */
  until?: 'url_leaves' | 'url_matches' | 'text_appears';
  timeout_ms?: number;
  /** print_pdf: CSS selectors hidden only while printing (side menus, chat widgets). */
  hide?: string[];
  /** print_pdf: page ranges such as "1" (default: all). */
  pages?: string;
  /** print_pdf: date/title/URL header and footer like Chrome's own "Save as PDF" (default true). */
  header_footer?: boolean;
  /** snapshot: only elements containing this text. */
  query?: string;
  max?: number;
  /** shot: explicit JPEG scale 0.05-1 (overrides max_side). */
  scale?: number;
  /** shot: longest side in px (default 512 overview, 384 when cropping to a target). */
  max_side?: number;
  /** shot: draw the click-matrix grid (default true). */
  grid?: boolean;
  /** shot: area of the viewport to capture, in CSS px (zoom for the click matrix). */
  region?: { x: number; y: number; width: number; height: number };
}

const MOUSE = ['mouseMoved', 'mousePressed', 'mouseReleased'] as const;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function evalIn(port: number, expression: string): Promise<any> {
  const r = await chromeConnection.send('Runtime.evaluate', { expression, returnByValue: true }, port);
  return r?.result?.value;
}

function label(e: NormalizedOverlayElement): string {
  return (e.text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

/** Visible, named, deduplicated elements — the only ones an agent can meaningfully choose. */
function usable(els: NormalizedOverlayElement[]): NormalizedOverlayElement[] {
  return els.filter((e) => label(e) && e.rect.width > 0 && e.rect.height > 0);
}

function compact(els: NormalizedOverlayElement[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of usable(els)) {
    const key = label(e).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`${e.sid}|${e.role || e.tagName}|${label(e)}`);
    if (out.length >= max) break;
  }
  return out;
}

async function settle(port: number): Promise<void> {
  // Wait until URL + DOM size stop changing (SPAs like Odoo render after the click).
  let last = '';
  let stable = 0;
  for (let i = 0; i < 16 && stable < 2; i++) {
    await sleep(250);
    const sig = await evalIn(
      port,
      'location.href + "|" + document.readyState + "|" + [...document.body.getElementsByTagName("*")].filter(function(e){return !e.closest("#hyperion-overlay-root")}).length'
    );
    stable = sig === last ? stable + 1 : 0;
    last = sig;
  }
}

/** Visible page text lines (without the overlay), used to notice changes on non-interactive elements such as status messages. */
async function textLines(port: number): Promise<string[]> {
  const v = await evalIn(
    port,
    '(function(){var o=document.getElementById("hyperion-overlay-root");var t=document.body.innerText||"";return t.split("\\n").map(function(x){return x.trim()}).filter(Boolean).slice(0,400)})()'
  );
  return Array.isArray(v) ? v : [];
}

async function page(port: number) {
  return { url: await evalIn(port, 'location.href'), title: await evalIn(port, 'document.title') };
}

/**
 * JS prelude that lists the top document plus every same-origin frame (nested), and maps a rect
 * inside any of them to top-page viewport coordinates, so real mouse events land on it.
 */
const FRAMES_JS = `var __docs=[];(function w(d){__docs.push(d);var fs=d.querySelectorAll('iframe,frame');for(var i=0;i<fs.length;i++){try{if(fs[i].contentDocument)w(fs[i].contentDocument)}catch(e){}}})(document);
function __toTop(el){var r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,win=el.ownerDocument.defaultView;
while(win&&win!==window.top&&win.frameElement){var fe=win.frameElement,fr=fe.getBoundingClientRect();x+=fr.left+fe.clientLeft;y+=fr.top+fe.clientTop;win=win.parent}return {x:x,y:y}}
function __visible(el){var r=el.getBoundingClientRect();if(!r.width||!r.height)return false;var c=el.ownerDocument.defaultView.getComputedStyle(el);return c.visibility!=='hidden'&&c.display!=='none'}`;

/** Buttons that keep a session alive ("Ampliar sesión", "Stay signed in"), pressed for real every few seconds. */
const guards = new Map<number, { text: string; timer: NodeJS.Timeout; presses: number }>();

async function realClick(port: number, x: number, y: number): Promise<void> {
  for (const type of MOUSE) {
    await chromeConnection.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, port);
  }
}

async function findButton(port: number, text: string): Promise<{ x: number; y: number } | null> {
  return evalIn(
    port,
    `(function(){${FRAMES_JS}var t=${JSON.stringify(text.trim().toLowerCase())};
for(var i=0;i<__docs.length;i++){var els=__docs[i].querySelectorAll('button,a,[role=button],input[type=button],input[type=submit]');
for(var j=0;j<els.length;j++){var e=els[j];var s=(e.innerText||e.value||'').replace(/\\s+/g,' ').trim().toLowerCase();if(s===t&&__visible(e))return __toTop(e)}}return null})()`
  );
}

function pickTarget(els: NormalizedOverlayElement[], target: string | number, index?: number): NormalizedOverlayElement {
  if (typeof target === 'number' || /^\d+$/.test(String(target))) {
    const el = els.find((e) => e.sid === Number(target));
    if (el) return el;
    // Not a badge: numbers are also visible text (order ids, amounts, transaction numbers).
    if (!usable(els).some((e) => label(e).toLowerCase().includes(String(target)))) {
      throw new Error(`Neither a badge [${target}] nor an element with that text is on screen. Take a snapshot first.`);
    }
  }
  const t = String(target).trim().toLowerCase();
  const named = usable(els);
  let matches = named.filter((e) => label(e).toLowerCase() === t);
  if (!matches.length) matches = named.filter((e) => label(e).toLowerCase().includes(t));
  if (!matches.length) throw new Error(`Nothing on screen matches "${target}". Take a snapshot to see what is available.`);
  if (matches.length > 1 && !index) {
    throw new Error(`"${target}" matches ${matches.length} elements; pass index (1-based) or a badge id: ` + matches.slice(0, 8).map((m, i) => `${i + 1}=[${m.sid}] ${label(m)}`).join('; '));
  }
  return matches[(index || 1) - 1];
}

export async function webAction(args: WebActionArgs): Promise<Record<string, unknown>> {
  const { profile, port } = await agentProfileManager.resolveTarget(args.profile);
  const base = { profile, port };

  if (args.action === 'downloads') {
    // Files the page downloads land in this folder, with no Save dialog.
    if (!args.value) throw new Error('downloads needs value = the folder to save into.');
    fs.mkdirSync(args.value, { recursive: true });
    try {
      await chromeConnection.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: args.value }, port);
    } catch {
      await chromeConnection.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: args.value }, port);
    }
    return { ...base, downloads: args.value };
  }

  if (args.action === 'wait') {
    // e.g. wait for the user to finish a login (URL leaves /login), then carry on at once.
    if (!args.value) throw new Error('wait needs value = a URL fragment/regex or a text.');
    const until = args.until || 'url_leaves';
    const re = new RegExp(args.value, 'i');
    const deadline = Date.now() + (args.timeout_ms || 300000);
    while (Date.now() < deadline) {
      try {
        const url = String(await evalIn(port, 'location.href'));
        const ok =
          until === 'url_leaves' ? !re.test(url) : until === 'url_matches' ? re.test(url) : re.test(String(await evalIn(port, `(function(){${FRAMES_JS}return __docs.map(function(d){return d.body?d.body.innerText:''}).join('\\n')})()`)));
        if (ok) return { ...base, done: true, until, ...(await page(port)) };
      } catch {
        // mid-navigation: the context is being replaced, try again
      }
      await sleep(1500);
    }
    return { ...base, done: false, until, warning: `Timed out waiting (${until} ${args.value}).`, ...(await page(port)) };
  }

  if (args.action === 'guard') {
    // Keeps pressing a button (in any same-origin frame) whenever it shows up: session-expiry popups
    // give ~10 s and then log the user out in the middle of a task.
    if (!args.value) throw new Error('guard needs value = the button text, e.g. "Ampliar sesión".');
    clearInterval(guards.get(port)?.timer);
    const g = { text: args.value, presses: 0, timer: undefined as unknown as NodeJS.Timeout };
    g.timer = setInterval(async () => {
      try {
        const p = await findButton(port, g.text);
        if (p) {
          await realClick(port, p.x, p.y);
          g.presses++;
        }
      } catch {
        // tab busy or navigating; next tick
      }
    }, 4000);
    g.timer.unref?.();
    guards.set(port, g);
    return { ...base, guarding: args.value, every_ms: 4000 };
  }

  if (args.action === 'unguard') {
    const g = guards.get(port);
    clearInterval(g?.timer);
    guards.delete(port);
    return { ...base, stopped: g?.text || null, presses: g?.presses || 0 };
  }

  if (args.action === 'print_pdf') {
    // Same output as the site's own "Print > Save as PDF", without the Windows print dialog:
    // window.print is stubbed in every same-origin frame, the site's print button (target) is
    // pressed so it builds its print view, and Page.printToPDF renders it.
    if (!args.value) throw new Error('print_pdf needs value = the .pdf file to write.');
    const HOOK = `(function(){${FRAMES_JS}window.top.__hyPrinted=0;__docs.forEach(function(d){var w=d.defaultView;if(!w.__hyOrigPrint)w.__hyOrigPrint=w.print;w.print=function(){window.top.__hyPrinted++}});return __docs.length})()`;
    await evalIn(port, HOOK);
    if (args.target !== undefined) {
      const ov = await manusOverlayEngine.injectOverlay(port);
      const el = pickTarget(ov.elements, args.target, args.index);
      await manusOverlayEngine.clearOverlay(port);
      await realClick(port, el.center.x, el.center.y);
      for (let i = 0; i < 20 && !(await evalIn(port, 'window.top.__hyPrinted')); i++) await sleep(250);
      await sleep(600);
    } else {
      await manusOverlayEngine.clearOverlay(port);
    }
    const hide = (args.hide || []).join(',');
    if (hide) {
      await evalIn(port, `(function(){var s=document.createElement('style');s.id='hy-print-hide';s.textContent=${JSON.stringify(hide + '{display:none!important}')};document.head.appendChild(s)})()`);
    }
    let pdf: any;
    try {
      pdf = await chromeConnection.send(
        'Page.printToPDF',
        {
          displayHeaderFooter: args.header_footer !== false,
          printBackground: false,
          paperWidth: 8.5,
          paperHeight: 11,
          marginTop: 0.4,
          marginBottom: 0.4,
          marginLeft: 0.4,
          marginRight: 0.4,
          ...(args.pages ? { pageRanges: args.pages } : {}),
        },
        port,
        60000
      );
    } finally {
      await evalIn(port, `(function(){var s=document.getElementById('hy-print-hide');if(s)s.remove();${FRAMES_JS}__docs.forEach(function(d){var w=d.defaultView;if(w.__hyOrigPrint){w.print=w.__hyOrigPrint;delete w.__hyOrigPrint}})})()`).catch(() => {});
    }
    const bytes = Buffer.from(pdf.data, 'base64');
    fs.mkdirSync(path.dirname(args.value), { recursive: true });
    fs.writeFileSync(args.value, bytes);
    const printed = args.target !== undefined ? Number(await evalIn(port, 'window.top.__hyPrinted || 0')) : undefined;
    return {
      ...base,
      file: args.value,
      bytes: bytes.length,
      ...(printed !== undefined ? { print_button_used: printed > 0 } : {}),
      ...(printed === 0 ? { warning: 'The button did not call print(); the PDF is the page as it is on screen.' } : {}),
    };
  }

  if (args.action === 'goto') {
    if (!args.value || !/^https?:\/\//i.test(args.value)) throw new Error('goto needs value = an http(s) URL.');
    // The first page load in a brand-new browser profile can take several seconds (network start-up).
    await chromeConnection.send('Page.navigate', { url: args.value }, port, 60000);
    await settle(port);
    let r = await manusOverlayEngine.injectOverlay(port);
    // Slow SPAs: wait until something real is on screen before describing it.
    let prev = -1;
    for (let i = 0; i < 8; i++) {
      const n = usable(r.elements).length;
      if (n >= 5 && n === prev) break;
      prev = n;
      await sleep(600);
      r = await manusOverlayEngine.injectOverlay(port);
    }
    const nav = await page(port);
    await flowRecorder.recordIfActive(profile, port, { action: 'goto', value: args.value, url: nav.url, title: nav.title, changed: true, added: compact(r.elements, 15), removed: 0 }, r.elements);
    return { ...base, ...nav, elements: compact(r.elements, args.max || 40) };
  }

  const before = await manusOverlayEngine.injectOverlay(port);

  if (args.action === 'snapshot') {
    let els = usable(before.elements);
    if (args.query) els = els.filter((e) => label(e).toLowerCase().includes(args.query!.toLowerCase()));
    return { ...base, ...(await page(port)), total: before.count, elements: compact(els, args.max || 60) };
  }

  if (args.action === 'shot') {
    // Image tokens ~ width*height/750, so the lever is pixel count, not file size.
    // Overview = the whole viewport shrunk (layout only, no badges, ~250-350 tokens).
    // Crop = one element at readable size (badges kept, ~100-250 tokens): the "fovea".
    const m = await chromeConnection.send('Page.getLayoutMetrics', {}, port);
    const v = m?.cssVisualViewport || m?.visualViewport;
    const vw = v?.clientWidth || 1280;
    const vh = v?.clientHeight || 720;
    let region = { x: 0, y: 0, width: vw, height: vh };
    let maxSide = args.max_side || 512;
    if (args.region) {
      const x = Math.max(0, Math.min(vw - 1, args.region.x));
      const y = Math.max(0, Math.min(vh - 1, args.region.y));
      region = { x, y, width: Math.min(vw - x, args.region.width), height: Math.min(vh - y, args.region.height) };
      maxSide = args.max_side || 384;
    } else if (args.target !== undefined) {
      const el = pickTarget(before.elements, args.target, args.index);
      const pad = 40;
      const x = Math.max(0, el.rect.left - pad);
      const y = Math.max(0, el.rect.top - pad);
      region = { x, y, width: Math.min(vw - x, el.rect.width + pad * 2), height: Math.min(vh - y, el.rect.height + pad * 2) };
      maxSide = args.max_side || 384;
    } else {
      await manusOverlayEngine.clearOverlay(port);
    }
    const scale = args.scale ? Math.min(1, Math.max(0.05, args.scale)) : Math.min(1, maxSide / Math.max(region.width, region.height));
    // The clip is in DOCUMENT coordinates: without the scroll offset a scrolled page came out blank
    // or showed the wrong area. Clicks (Input.dispatchMouseEvent) use viewport coordinates.
    const clip = { x: region.x + (v?.pageX || 0), y: region.y + (v?.pageY || 0), width: region.width, height: region.height, scale };
    const img = await chromeConnection.send('Page.captureScreenshot', { format: 'jpeg', quality: 40, clip }, port);
    const dir = statePath('shots');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${profile}-${Date.now()}.jpg`);
    let bytes: Buffer = Buffer.from(img.data, 'base64');
    const w = Math.round(region.width * scale);
    const h = Math.round(region.height * scale);
    const frame = clickMatrix.register({ surface: 'web', image: { width: w, height: h }, source: region, target: { port, profile } });
    const grid = args.grid !== false;
    if (grid) bytes = await drawGrid(bytes, frame.cols, frame.rows);
    fs.writeFileSync(file, bytes);
    return {
      ...base,
      file,
      size: `${w}x${h}`,
      bytes: bytes.length,
      approx_tokens: Math.ceil((w * h) / 750),
      ...(grid ? clickMatrix.describe(frame) : { frame: frame.id }),
      note: 'Read it only if the text snapshot is not enough. For detail pass target (crop at readable size) instead of a bigger overview.',
    };
  }

  let typedLen = -1;
  const beforeUrl = (await page(port)).url;
  const beforeText = await textLines(port);

  if (args.action === 'press') {
    const key = args.value || 'Enter';
    const codes: Record<string, number> = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, ArrowDown: 40, ArrowUp: 38 };
    for (const type of ['keyDown', 'keyUp']) {
      await chromeConnection.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: codes[key] || 0, ...(type === 'keyDown' && key === 'Enter' ? { text: '\r' } : {}) }, port);
    }
  } else if (args.action === 'select') {
    // <select> in the page or any same-origin frame, chosen by the text of the option; target narrows
    // it down by the field's label/name when several selects offer the same option.
    if (!args.value) throw new Error('select needs value = the visible text of the option.');
    const r = await evalIn(
      port,
      `(function(){${FRAMES_JS}var want=${JSON.stringify(args.value.trim().toLowerCase())},near=${JSON.stringify(args.target === undefined ? '' : String(args.target).toLowerCase())},c=[];
__docs.forEach(function(d){var ss=d.querySelectorAll('select');for(var i=0;i<ss.length;i++){var s=ss[i];if(!__visible(s))continue;var os=[].slice.call(s.options);
var o=os.filter(function(o){return o.text.trim().toLowerCase()===want})[0]||os.filter(function(o){return o.text.trim().toLowerCase().indexOf(want)>=0})[0];if(!o)continue;
var lab=((s.labels&&s.labels[0]&&s.labels[0].innerText)||'')+' '+(s.name||'')+' '+(s.id||'')+' '+(s.getAttribute('aria-label')||'');c.push({s:s,o:o,lab:lab.toLowerCase()})}});
if(near)c=c.filter(function(x){return x.lab.indexOf(near)>=0});
if(!c.length)return {error:'No visible select offers "'+want+'"'+(near?' near "'+near+'"':'')};
if(c.length>1)return {error:c.length+' selects offer "'+want+'"; pass target = the field label/name to choose one.'};
var s=c[0].s,o=c[0].o,W=s.ownerDocument.defaultView;s.value=o.value;s.dispatchEvent(new W.Event('input',{bubbles:true}));s.dispatchEvent(new W.Event('change',{bubbles:true}));
return {selected:o.text.trim(),field:s.name||s.id||'',matches:c.length}})()`
    );
    if (r?.error) throw new Error(r.error);
  } else {
    if (args.target === undefined) throw new Error(`${args.action} needs a target (element text or badge id).`);
    const el = pickTarget(before.elements, args.target, args.index);
    if (args.action === 'type' && (el.type === 'password' || /contrase|password/i.test(label(el)))) {
      throw new Error('Refusing to type into a password field. Passwords must come from the browser\'s own password manager or the user.');
    }
    for (const type of MOUSE) {
      await chromeConnection.send('Input.dispatchMouseEvent', { type, x: el.center.x, y: el.center.y, button: 'left', clickCount: 1 }, port);
    }
    if (args.action === 'type') {
      await sleep(200);
      if (args.value === undefined) throw new Error('type needs value.');
      if (args.keys) {
        // Clear, then one keyDown/keyUp per character: masked/validated inputs (bank forms,
        // Angular input directives) ignore insertText and only react to real key events.
        await evalIn(port, `(function(){var a=document.activeElement;while(a&&a.contentDocument&&a.contentDocument.activeElement)a=a.contentDocument.activeElement;if(a&&'value' in a){a.value='';a.dispatchEvent(new a.ownerDocument.defaultView.Event('input',{bubbles:true}))}})()`);
        for (const ch of args.value) {
          await chromeConnection.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch }, port);
          await chromeConnection.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }, port);
        }
      } else {
        await chromeConnection.send('Input.insertText', { text: args.value }, port);
      }
      // The focused field may be inside a (same-origin) iframe: follow activeElement down.
      typedLen = Number(await evalIn(port, '(function(){var a=document.activeElement;while(a&&a.contentDocument&&a.contentDocument.activeElement)a=a.contentDocument.activeElement;return a&&a.value?a.value.length:0})()'));
      if (args.submit) {
        for (const type of ['keyDown', 'keyUp']) {
          await chromeConnection.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) }, port);
        }
      }
    }
  }

  await settle(port);
  const after = await manusOverlayEngine.injectOverlay(port);
  const now = await page(port);
  const beforeSet = new Set(usable(before.elements).map((e) => label(e).toLowerCase()));
  const added = usable(after.elements).filter((e) => !beforeSet.has(label(e).toLowerCase()));
  const afterSet = new Set(usable(after.elements).map((e) => label(e).toLowerCase()));
  const removed = [...beforeSet].filter((t) => !afterSet.has(t)).length;
  const afterText = await textLines(port);
  const beforeTextSet = new Set(beforeText);
  const newText = afterText.filter((l) => !beforeTextSet.has(l)).slice(0, 8).map((l) => l.slice(0, 80));
  const typedOk = args.action === 'type' && typedLen >= (args.value || '').length && typedLen > 0;
  const changed = now.url !== beforeUrl || added.length > 0 || removed > 0 || newText.length > 0 || typedOk;
  const addedText = compact(added, args.max || 25);
  await flowRecorder.recordIfActive(
    profile,
    port,
    {
      action: args.action,
      target: args.target === undefined ? undefined : String(args.target),
      value: args.action === 'type' ? `[${(args.value || '').length} chars]` : args.value,
      url: now.url,
      title: now.title,
      changed,
      added: addedText,
      removed,
    },
    after.elements
  );
  return {
    ...base,
    ...now,
    changed,
    ...(changed ? {} : { warning: 'Nothing on the page changed after the action; do not assume it worked.' }),
    added: addedText,
    ...(newText.length ? { new_text: newText } : {}),
    ...(args.action === 'type' ? { typed: typedOk, field_length: typedLen } : {}),
    removed,
    total: after.count,
  };
}
