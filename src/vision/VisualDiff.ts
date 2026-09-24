import sharp from 'sharp';

/**
 * Perceptual comparison of two images (PNG/JPEG, base64 or Buffer) using a 64-bit difference hash.
 * Cheap and resolution-independent: the same screen at two sizes is "similar", a different screen is not.
 * Used to check that a UI really changed after an action (Anti-Self-Deception).
 */
export interface VisualDiffResult {
  distance: number;
  similarityPercent: number;
  changed: boolean;
  hashA: string;
  hashB: string;
}

/** Bits that may differ before two screens count as "changed" (0 = identical, 64 = opposite). */
const CHANGED_THRESHOLD = 6;

export async function differenceHash(image: Buffer): Promise<string> {
  // 9x8 grayscale: compare each pixel with its right neighbour -> 8x8 = 64 bits.
  const { data } = await sharp(image).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  let bits = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) bits += data[y * 9 + x] > data[y * 9 + x + 1] ? '1' : '0';
  }
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export function hammingDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

const toBuffer = (v: string | Buffer): Buffer => (typeof v === 'string' ? Buffer.from(v.replace(/^data:image\/\w+;base64,/, ''), 'base64') : v);

export async function visualDiff(a: string | Buffer, b: string | Buffer): Promise<VisualDiffResult> {
  const [hashA, hashB] = await Promise.all([differenceHash(toBuffer(a)), differenceHash(toBuffer(b))]);
  const distance = hammingDistance(hashA, hashB);
  return { distance, similarityPercent: Number((((64 - distance) / 64) * 100).toFixed(1)), changed: distance > CHANGED_THRESHOLD, hashA, hashB };
}
