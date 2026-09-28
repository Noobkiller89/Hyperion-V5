import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../core/StatePaths.js';
import sharp from 'sharp';
import { drawGrid, gridFor } from './ClickMatrix.js';

/**
 * One rule for every surface (browser profiles, Windows desktop, Android/ADB):
 * an image costs roughly width*height/750 tokens, so the lever is PIXELS, not
 * file size. Shrink to a small overview, or crop a region at readable size
 * (the "fovea"), and always report the estimated cost before anyone reads it.
 */
export interface LightImageOptions {
  /** Longest side of the result in px. Default 512 for a whole screen, 384 for a region. */
  maxSide?: number;
  /** Region of the ORIGINAL image to keep (source pixels). Omit for the whole image. */
  region?: { x: number; y: number; width: number; height: number };
  quality?: number;
  label: string;
  /** Draw the click-matrix grid (see ClickMatrix) over the result. */
  grid?: boolean;
}

export interface LightImageResult {
  file: string;
  size: string;
  bytes: number;
  approx_tokens: number;
  source: string;
  /** Exact geometry, so a click on this image can be mapped back to the source. */
  geometry: {
    image: { width: number; height: number };
    /** Area of the source image shown, in source pixels (the crop, or the whole image). */
    crop: { x: number; y: number; width: number; height: number };
    sourceSize: { width: number; height: number };
  };
}

export const approxTokens = (w: number, h: number): number => Math.ceil((w * h) / 750);

export async function lightenImage(input: Buffer, opts: LightImageOptions): Promise<LightImageResult> {
  const meta = await sharp(input).metadata();
  const srcW = meta.width || 0;
  const srcH = meta.height || 0;
  if (!srcW || !srcH) throw new Error('Could not read the image dimensions.');

  let img = sharp(input);
  let w = srcW;
  let h = srcH;
  let left = 0;
  let top = 0;
  if (opts.region) {
    left = Math.max(0, Math.floor(opts.region.x));
    top = Math.max(0, Math.floor(opts.region.y));
    w = Math.min(srcW - left, Math.ceil(opts.region.width));
    h = Math.min(srcH - top, Math.ceil(opts.region.height));
    if (w <= 0 || h <= 0) throw new Error('The region is outside the image.');
    img = img.extract({ left, top, width: w, height: h });
  }
  const maxSide = opts.maxSide || (opts.region ? 384 : 512);
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));
  let out: Buffer = await img.resize(outW, outH, { fit: 'fill' }).jpeg({ quality: opts.quality || 40 }).toBuffer();
  if (opts.grid) {
    const { cols, rows } = gridFor(outW, outH);
    out = await drawGrid(out, cols, rows, Math.max(opts.quality || 40, 55));
  }

  const dir = statePath('shots');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${opts.label}-${Date.now()}.jpg`);
  fs.writeFileSync(file, out);
  return {
    file,
    size: `${outW}x${outH}`,
    bytes: out.length,
    approx_tokens: approxTokens(outW, outH),
    source: `${srcW}x${srcH}`,
    geometry: { image: { width: outW, height: outH }, crop: { x: left, y: top, width: w, height: h }, sourceSize: { width: srcW, height: srcH } },
  };
}
