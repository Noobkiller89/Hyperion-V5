import fs from 'node:fs';
import path from 'node:path';
import { chromeConnection } from './ChromeConnection.js';
import { learnedDir } from '../core/StatePaths.js';

/**
 * Records a browsing flow as it happens: for every step it keeps a real
 * low-res screenshot (for the human, shown in the UI) AND a "vector frame"
 * (for the AI): a tiny text description of the screen — url, title, what
 * changed and an ASCII layout map of where the buttons/links/inputs are.
 * An agent reads the vector text (a few hundred tokens per step) instead of
 * looking at images (thousands). Images are only looked at on explicit request.
 */
export interface FlowStep {
  n: number;
  at: string;
  action: string;
  target?: string;
  value?: string;
  url: string;
  title: string;
  changed: boolean;
  added: string[];
  removed: number;
  /** ASCII layout map: B button, L link, I input, M menu, T other text. */
  grid?: string[];
  thumb?: string;
}

export interface FlowMeta {
  id: string;
  name: string;
  profile: string;
  startedAt: string;
  endedAt?: string;
  steps: number;
}

interface ElementLite {
  role?: string;
  tagName?: string;
  type?: string;
  text?: string;
  rect: { left: number; top: number; width: number; height: number };
}

const COLS = 48;
const ROWS = 16;

function glyph(e: ElementLite): string {
  const tag = (e.tagName || '').toLowerCase();
  const role = (e.role || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || role === 'textbox' || role === 'combobox') return 'I';
  if (tag === 'button' || role === 'button') return 'B';
  if (tag === 'a' || role === 'link') return 'L';
  if (role.includes('menu') || role === 'tab') return 'M';
  return 'T';
}

export function layoutGrid(els: ElementLite[], width: number, height: number): string[] {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
  // Big containers first, small controls last (so buttons and inputs stay visible on top);
  // ignore near-full-screen wrappers, they carry no layout information.
  const ordered = [...els].sort((a, b) => b.rect.width * b.rect.height - a.rect.width * a.rect.height);
  for (const e of ordered) {
    if (!(e.text || '').trim() || e.rect.width <= 0) continue;
    if (e.rect.width * e.rect.height > width * height * 0.35) continue;
    const x0 = Math.max(0, Math.floor((e.rect.left / width) * COLS));
    const x1 = Math.min(COLS - 1, Math.floor(((e.rect.left + e.rect.width) / width) * COLS));
    const y0 = Math.max(0, Math.floor((e.rect.top / height) * ROWS));
    const y1 = Math.min(ROWS - 1, Math.floor(((e.rect.top + e.rect.height) / height) * ROWS));
    const g = glyph(e);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (grid[y]?.[x] !== undefined) grid[y][x] = g;
  }
  return grid.map((r) => r.join(''));
}

export class FlowRecorder {
  private static instance: FlowRecorder;
  public static getInstance(): FlowRecorder {
    if (!FlowRecorder.instance) FlowRecorder.instance = new FlowRecorder();
    return FlowRecorder.instance;
  }

  private get root(): string {
    return path.resolve(process.cwd(), '.hyperion', 'flows');
  }
  private get activeFile(): string {
    return path.join(this.root, 'active.json');
  }
  private dir(id: string): string {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Invalid flow id.');
    return path.join(this.root, id);
  }

  private readActive(): Record<string, string> {
    try {
      return JSON.parse(fs.readFileSync(this.activeFile, 'utf8'));
    } catch {
      return {};
    }
  }

  public start(profile: string, name: string): FlowMeta {
    const slug = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'flow';
    const id = `${slug}-${Date.now().toString(36)}`;
    fs.mkdirSync(this.dir(id), { recursive: true });
    const meta: FlowMeta = { id, name, profile, startedAt: new Date().toISOString(), steps: 0 };
    fs.writeFileSync(path.join(this.dir(id), 'flow.json'), JSON.stringify({ meta, steps: [] }, null, 2));
    fs.writeFileSync(this.activeFile, JSON.stringify({ ...this.readActive(), [profile]: id }));
    return meta;
  }

  public stop(profile: string): FlowMeta | null {
    const active = this.readActive();
    const id = active[profile];
    if (!id) return null;
    delete active[profile];
    fs.writeFileSync(this.activeFile, JSON.stringify(active));
    const data = this.load(id);
    data.meta.endedAt = new Date().toISOString();
    this.save(id, data);
    return data.meta;
  }

  public activeFlow(profile: string): string | null {
    return this.readActive()[profile] || null;
  }

  private load(id: string): { meta: FlowMeta; steps: FlowStep[] } {
    return JSON.parse(fs.readFileSync(path.join(this.dir(id), 'flow.json'), 'utf8'));
  }
  private save(id: string, data: { meta: FlowMeta; steps: FlowStep[] }): void {
    fs.writeFileSync(path.join(this.dir(id), 'flow.json'), JSON.stringify(data, null, 2));
  }

  /** Called by omni_web after each action; no-op unless a flow is being recorded for that profile. */
  public async recordIfActive(
    profile: string,
    port: number,
    step: Omit<FlowStep, 'n' | 'at' | 'grid' | 'thumb'>,
    elements: ElementLite[]
  ): Promise<void> {
    const id = this.activeFlow(profile);
    if (!id) return;
    try {
      const data = this.load(id);
      const n = data.steps.length + 1;
      const m = await chromeConnection.send('Page.getLayoutMetrics', {}, port);
      const v = m?.cssVisualViewport || m?.visualViewport;
      const width = v?.clientWidth || 1280;
      const height = v?.clientHeight || 720;
      const img = await chromeConnection.send(
        'Page.captureScreenshot',
        { format: 'jpeg', quality: 40, clip: { x: 0, y: 0, width, height, scale: 0.4 } },
        port
      );
      const thumb = `${String(n).padStart(3, '0')}.jpg`;
      fs.writeFileSync(path.join(this.dir(id), thumb), Buffer.from(img.data, 'base64'));
      data.steps.push({ ...step, n, at: new Date().toISOString(), grid: layoutGrid(elements, width, height), thumb });
      data.meta.steps = data.steps.length;
      this.save(id, data);
    } catch {
      // Recording must never break the action it observes.
    }
  }

  public list(): FlowMeta[] {
    try {
      return fs
        .readdirSync(this.root, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => this.load(d.name).meta)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    } catch {
      return [];
    }
  }

  /** Text-only view for the AI. `detail` adds the ASCII layout map of each step. */
  public read(id: string, detail = false): { meta: FlowMeta; steps: Partial<FlowStep>[] } {
    const data = this.load(id);
    return { meta: data.meta, steps: data.steps.map((s) => (detail ? s : { ...s, grid: undefined, thumb: undefined })) };
  }

  /**
   * Turns a recorded flow into a reusable JSON playbook (a memory of a repetitive task).
   * Typed text was never stored (only its length), so every type step becomes a parameter
   * the caller fills in when running the playbook.
   */
  public toPlaybook(id: string, name: string, surface = 'web'): { file: string; parameters: Record<string, string>; steps: number } {
    const data = this.load(id);
    const safe = name.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
    if (!safe) throw new Error('Playbook name must contain letters or digits.');
    const parameters: Record<string, string> = {};
    const steps: Array<{ action: string; target?: string; value?: string }> = [];
    for (const st of data.steps) {
      if (st.action === 'goto') steps.push({ action: 'goto', value: st.value });
      else if (st.action === 'click') steps.push({ action: 'click', target: st.target });
      else if (st.action === 'press') steps.push({ action: 'press', value: st.value });
      else if (st.action === 'type') {
        const key = (st.target || 'text').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'text';
        parameters[key] = `Text to type into "${st.target}"`;
        steps.push({ action: 'type', target: st.target, value: `{{${key}}}` });
      }
    }
    const safeSurface = surface.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'web';
    const dir = learnedDir('playbooks', safeSurface);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${safe}.json`);
    fs.writeFileSync(file, JSON.stringify({ name: safe, description: `Recorded from flow "${data.meta.name}"`, surface: safeSurface, profile: data.meta.profile, parameters, steps, runs: 0, createdAt: new Date().toISOString() }, null, 2));
    return { file, parameters, steps: steps.length };
  }

  public thumbPath(id: string, file: string): string {
    if (!/^\d{3}\.jpg$/.test(file)) throw new Error('Invalid thumbnail name.');
    return path.join(this.dir(id), file);
  }
}

export const flowRecorder = FlowRecorder.getInstance();
