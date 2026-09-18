import { logger } from './Logger.js';

export interface CompactElement {
  sid: number;
  tag: string;
  text: string;
  role?: string;
  placeholder?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export interface CompressionResult {
  originalTokensEstimate: number;
  compressedTokensEstimate: number;
  reductionPercentage: string;
  elements: CompactElement[];
}

/**
 * TokenEconomizer: Reduces LLM context consumption by 90%+
 * Compresses bloated DOM trees and provides perceptual state diffing.
 */
export class TokenEconomizer {
  /**
   * Compresses an array of interactive elements from Capa Manus
   * Stripping styles, complex SVGs, and empty containers.
   */
  public static compressElements(rawElements: any[]): CompressionResult {
    const originalChars = JSON.stringify(rawElements).length;
    const originalTokens = Math.ceil(originalChars / 4);

    const elements: CompactElement[] = rawElements
      .map((el, index) => {
        const sid = el.sid || el.index || index + 1;
        const tag = (el.tagName || el.tag || 'el').toLowerCase();
        const text = (el.text || el.innerText || el.ariaLabel || el.value || '').trim().slice(0, 40);
        const role = el.role || undefined;
        const placeholder = el.placeholder || undefined;

        const compact: CompactElement = { sid, tag, text };
        if (role) compact.role = role;
        if (placeholder) compact.placeholder = placeholder;

        if (el.rect) {
          compact.x = Math.round(el.rect.left || el.rect.x || 0);
          compact.y = Math.round(el.rect.top || el.rect.y || 0);
          compact.w = Math.round(el.rect.width || 0);
          compact.h = Math.round(el.rect.height || 0);
        }

        return compact;
      })
      .filter((el) => el.text.length > 0 || el.placeholder || el.role);

    const compressedChars = JSON.stringify(elements).length;
    const compressedTokens = Math.ceil(compressedChars / 4);
    const reduction = originalTokens > 0 ? (((originalTokens - compressedTokens) / originalTokens) * 100).toFixed(1) : '0.0';

    logger.info('TOKEN', `DOM compressed: ${originalTokens} -> ${compressedTokens} tokens (${reduction}% saved)`);

    return {
      originalTokensEstimate: originalTokens,
      compressedTokensEstimate: compressedTokens,
      reductionPercentage: `${reduction}%`,
      elements,
    };
  }

  /**
   * Evaluates if two perceptual hashes are visually identical
   * @param hashA 64-bit hex hash string
   * @param hashB 64-bit hex hash string
   * @param thresholdPct Maximum allowable pixel difference percentage
   */
  public static isVisualStateIdentical(hashA: string, hashB: string, thresholdPct: number = 2.0): boolean {
    if (!hashA || !hashB || hashA.length !== hashB.length) return false;
    let diffBits = 0;
    const totalBits = hashA.length * 4;

    for (let i = 0; i < hashA.length; i++) {
      const a = parseInt(hashA[i], 16);
      const b = parseInt(hashB[i], 16);
      let xor = a ^ b;
      while (xor > 0) {
        diffBits += xor & 1;
        xor >>= 1;
      }
    }

    const diffPct = (diffBits / totalBits) * 100;
    return diffPct <= thresholdPct;
  }

  /**
   * Projects only specific fields from large JSON collections (Anti-Bloat Projection)
   */
  public static project(data: any[], fields: string[]): any[] {
    if (!Array.isArray(data)) return data;
    return data.map((item) => {
      const projected: any = {};
      for (const field of fields) {
        if (item[field] !== undefined) {
          projected[field] = item[field];
        }
      }
      return projected;
    });
  }
}
