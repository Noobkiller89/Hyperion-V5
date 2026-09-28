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
  action: 'snapshot' | 'click' | 'type' | 'goto' | 'press' | 'shot';
  /** Visible text of the element (case-insensitive) or its numeric badge id. */
  target?: string | number;
  /** Which match to use when several elements share the text (1-based). */
  index?: number;
  /** Text to type (type) or URL (goto) or key name (press). */
  value?: string;
  /** type: press Enter after typing. */
  submit?: boolean;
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

function pickTarget(els: NormalizedOverlayElement[], target: string | number, index?: number): NormalizedOverlayElement {
  if (typeof target === 'number' || /^\d+$/.test(String(target))) {
    const el = els.find((e) => e.sid === Number(target));
    if (!el) throw new Error(`Badge [${target}] not found. Take a snapshot first.`);
    return el;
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
      await chromeConnection.send('Input.insertText', { text: args.value }, port);
      typedLen = Number(await evalIn(port, '(document.activeElement && document.activeElement.value ? document.activeElement.value.length : 0)'));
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
