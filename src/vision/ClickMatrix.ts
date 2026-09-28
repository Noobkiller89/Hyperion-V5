import crypto from 'node:crypto';
import sharp from 'sharp';

/**
 * The click matrix: one always-open coordinate system for web, desktop and mobile.
 *
 * Every screenshot an AI gets (omni_shot) is registered here with the exact mapping between the
 * image it sees and the surface it came from, and gets a labelled grid drawn on it: columns A, B,
 * C... left to right, rows 1, 2, 3... top to bottom. The AI then clicks by naming what it sees
 * (omni_click { at: "C7" }) or a pixel of that image (at: "212,96"); the server converts it into
 * the surface's real click coordinates. No scale factors to compute, no code to write per click.
 *
 * Precision:
 *  - "C7"    centre of the cell
 *  - "C7.1".."C7.9" one ninth of the cell, phone-keypad order (1 top-left, 5 centre, 9 bottom-right)
 *  - "212,96" an exact pixel of the image
 *  - for small targets, take a new shot with a region (zoom): the grid is redrawn over that crop, so
 *    each cell covers a much smaller area of the real screen.
 */

export type MatrixSurface = 'web' | 'desktop' | 'mobile';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MatrixFrame {
  id: string;
  surface: MatrixSurface;
  createdAt: number;
  /** Size of the image the AI sees. */
  image: { width: number; height: number };
  /** The area of the surface that image shows, in the surface's own CLICK coordinates. */
  source: Rect;
  cols: number;
  rows: number;
  /** Where the click must be delivered (e.g. the browser profile's CDP port, the ADB serial). */
  target?: { port?: number; profile?: string; device?: string };
}

export interface ResolvedPoint {
  x: number;
  y: number;
  frame: MatrixFrame;
  cell?: string;
}

/** Aim for cells of ~36 image px: readable labels, ~14 columns on a 512px overview. */
const TARGET_CELL_PX = 36;
const MAX_FRAMES = 40;

export function gridFor(width: number, height: number): { cols: number; rows: number } {
  return {
    cols: Math.min(26, Math.max(2, Math.round(width / TARGET_CELL_PX))),
    rows: Math.min(99, Math.max(2, Math.round(height / TARGET_CELL_PX))),
  };
}

export function columnLabel(index: number): string {
  return String.fromCharCode(65 + index);
}

export class ClickMatrix {
  private frames = new Map<string, MatrixFrame>();
  private latest = new Map<MatrixSurface, string>();

  public register(input: Omit<MatrixFrame, 'id' | 'createdAt' | 'cols' | 'rows'>): MatrixFrame {
    const { cols, rows } = gridFor(input.image.width, input.image.height);
    const frame: MatrixFrame = { ...input, id: `${input.surface}-${crypto.randomBytes(3).toString('hex')}`, createdAt: Date.now(), cols, rows };
    this.frames.set(frame.id, frame);
    this.latest.set(frame.surface, frame.id);
    while (this.frames.size > MAX_FRAMES) this.frames.delete(this.frames.keys().next().value!);
    return frame;
  }

  public get(id: string): MatrixFrame | undefined {
    return this.frames.get(id);
  }

  public latestFor(surface: MatrixSurface): MatrixFrame | undefined {
    const id = this.latest.get(surface);
    return id ? this.frames.get(id) : undefined;
  }

  /** Picks the frame named by `frameId`, or the latest shot of `surface`. */
  public pick(surface?: string, frameId?: string): MatrixFrame {
    if (frameId) {
      const f = this.frames.get(frameId);
      if (!f) throw new Error(`Unknown frame "${frameId}" (frames expire; take a new omni_shot).`);
      return f;
    }
    const s = (surface === 'chrome' ? 'web' : surface === 'android' ? 'mobile' : surface) as MatrixSurface | undefined;
    const f = s ? this.latestFor(s) : undefined;
    if (!f) throw new Error(`No omni_shot of the ${surface ?? '?'} surface yet: take one first, then click with at:"C7".`);
    return f;
  }

  /** "C7", "C7.3" or "212,96" (image pixels) -> real click coordinates on the frame's surface. */
  public resolve(frame: MatrixFrame, at: string): ResolvedPoint {
    const spec = String(at).trim().toUpperCase();

    const pixel = /^(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)$/.exec(spec);
    if (pixel) {
      const ix = Number(pixel[1]);
      const iy = Number(pixel[2]);
      if (ix > frame.image.width || iy > frame.image.height) {
        throw new Error(`Pixel ${ix},${iy} is outside the ${frame.image.width}x${frame.image.height} image of frame ${frame.id}.`);
      }
      return { ...this.toSource(frame, ix, iy), frame };
    }

    const cell = /^([A-Z])(\d{1,2})(?:\.([1-9]))?$/.exec(spec);
    if (!cell) throw new Error(`"${at}" is not a cell (e.g. C7 or C7.3) nor an image pixel (e.g. 212,96).`);
    const col = cell[1].charCodeAt(0) - 65;
    const row = Number(cell[2]) - 1;
    if (col >= frame.cols || row < 0 || row >= frame.rows) {
      throw new Error(`Cell ${cell[1]}${cell[2]} is outside the grid of frame ${frame.id} (A-${columnLabel(frame.cols - 1)}, 1-${frame.rows}).`);
    }
    const cw = frame.image.width / frame.cols;
    const ch = frame.image.height / frame.rows;
    // Sub-cell in phone-keypad order: 1 2 3 / 4 5 6 / 7 8 9 (5 = centre, the default).
    const sub = cell[3] ? Number(cell[3]) - 1 : 4;
    const fx = ((sub % 3) + 0.5) / 3;
    const fy = (Math.floor(sub / 3) + 0.5) / 3;
    return { ...this.toSource(frame, (col + fx) * cw, (row + fy) * ch), frame, cell: spec };
  }

  private toSource(frame: MatrixFrame, ix: number, iy: number): { x: number; y: number } {
    const sx = frame.source.width / frame.image.width;
    const sy = frame.source.height / frame.image.height;
    const x = Math.round(frame.source.x + ix * sx);
    const y = Math.round(frame.source.y + iy * sy);
    const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
    return {
      x: clamp(x, frame.source.x, frame.source.x + frame.source.width - 1),
      y: clamp(y, frame.source.y, frame.source.y + frame.source.height - 1),
    };
  }

  /** Short explanation returned with every shot, so any AI knows how to use the grid. */
  public describe(frame: MatrixFrame): Record<string, unknown> {
    return {
      frame: frame.id,
      grid: `${frame.cols}x${frame.rows}: columns A-${columnLabel(frame.cols - 1)} left to right, rows 1-${frame.rows} top to bottom`,
      click: `omni_click { surface: "${frame.surface}", at: "C7" } (cell centre), "C7.1".."C7.9" (ninth of the cell, 1 top-left, 9 bottom-right) or "x,y" pixels of THIS image. For small targets, shoot again with region to zoom.`,
      maps_to: `image ${frame.image.width}x${frame.image.height} = ${frame.surface} area x=${frame.source.x} y=${frame.source.y} ${frame.source.width}x${frame.source.height}`,
    };
  }
}

export const clickMatrix = new ClickMatrix();

/** Draws the labelled grid over an image (JPEG in, JPEG out, same size). */
export async function drawGrid(image: Buffer, cols: number, rows: number, quality = 60): Promise<Buffer> {
  const meta = await sharp(image).metadata();
  const w = meta.width!;
  const h = meta.height!;
  const cw = w / cols;
  const ch = h / rows;
  const font = Math.max(8, Math.min(11, Math.floor(Math.min(cw, ch) / 3)));
  const parts: string[] = [];
  // Dark line under a light one: visible on both light and dark screens.
  for (let c = 1; c < cols; c++) {
    const x = (c * cw).toFixed(1);
    parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#000" stroke-opacity="0.35" stroke-width="2"/><line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#fff" stroke-opacity="0.55" stroke-width="0.8"/>`);
  }
  for (let r = 1; r < rows; r++) {
    const y = (r * ch).toFixed(1);
    parts.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#000" stroke-opacity="0.35" stroke-width="2"/><line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#fff" stroke-opacity="0.55" stroke-width="0.8"/>`);
  }
  const label = (x: number, y: number, text: string) =>
    `<rect x="${(x - font * 0.75).toFixed(1)}" y="${(y - font * 0.6).toFixed(1)}" width="${(font * 1.5).toFixed(1)}" height="${(font * 1.2).toFixed(1)}" rx="2" fill="#000" fill-opacity="0.45"/>` +
    `<text x="${x.toFixed(1)}" y="${(y + font * 0.35).toFixed(1)}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${font}" font-weight="700" fill="#ffeb3b" text-anchor="middle">${text}</text>`;
  for (let c = 0; c < cols; c++) parts.push(label((c + 0.5) * cw, font * 0.7, columnLabel(c)));
  // Row 1's label sits below the column labels so the corner stays readable.
  for (let r = 0; r < rows; r++) parts.push(label(font * 0.85, Math.max((r + 0.5) * ch, font * 2), String(r + 1)));
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${parts.join('')}</svg>`);
  return sharp(image).composite([{ input: svg, top: 0, left: 0 }]).jpeg({ quality }).toBuffer();
}
