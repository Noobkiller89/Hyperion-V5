import { VectorElement, SvgWireframeResult } from './types/VectorVisionTypes.js';

export class SvgWireframeGenerator {
  private static instance: SvgWireframeGenerator;

  private constructor() {}

  public static getInstance(): SvgWireframeGenerator {
    if (!SvgWireframeGenerator.instance) {
      SvgWireframeGenerator.instance = new SvgWireframeGenerator();
    }
    return SvgWireframeGenerator.instance;
  }

  /**
   * Escape special XML characters for safe SVG embedding.
   */
  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Generate an ultra-lightweight, crisp SVG wireframe from vector elements.
   */
  public generate(
    elements: VectorElement[],
    width: number = 1920,
    height: number = 1080
  ): SvgWireframeResult {
    let textCount = 0;
    const svgParts: string[] = [];

    // Header and background container
    svgParts.push(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="background:#090d16; font-family:'Segoe UI', Consolas, monospace;">`
    );

    // CSS Styling
    svgParts.push(`
  <defs>
    <style>
      .hy-bg { fill: #090d16; }
      .hy-panel { fill: #111726; stroke: #1e293b; stroke-width: 1; }
      .hy-elem { fill: #162035; stroke-width: 1.5; rx: 4; }
      .hy-badge-bg { fill: #000000; fill-opacity: 0.85; rx: 3; }
      .hy-badge-text { font-size: 10px; font-weight: bold; fill: #ffffff; text-anchor: start; }
      .hy-label { font-size: 12px; fill: #e2e8f0; }
      .hy-muted { font-size: 10px; fill: #94a3b8; }
    </style>
  </defs>
  <rect class="hy-bg" width="${width}" height="${height}" />
`);

    // Render Panels and Containers First
    for (const el of elements) {
      if (el.role === 'container' || el.role === 'panel' || el.role === 'dialog') {
        svgParts.push(
          `  <rect class="hy-panel" x="${el.bbox.x}" y="${el.bbox.y}" width="${el.bbox.width}" height="${el.bbox.height}" rx="6" />`
        );
      }
    }

    // Render Interactive Elements & Content
    for (const el of elements) {
      if (el.role === 'container' || el.role === 'panel' || el.role === 'dialog') {
        continue;
      }

      const strokeColor = el.color || (el.interactive ? '#38bdf8' : '#334155');
      const fillColor = el.interactive ? '#1e293b' : 'none';

      // Element shape
      svgParts.push(
        `  <rect x="${el.bbox.x}" y="${el.bbox.y}" width="${el.bbox.width}" height="${el.bbox.height}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${el.interactive ? '1.5' : '1'}" rx="4" />`
      );

      // Text Node
      const displayLabel = el.text || el.value || el.placeholder;
      if (displayLabel) {
        textCount++;
        const safeText = this.escapeXml(displayLabel.length > 50 ? displayLabel.substring(0, 47) + '...' : displayLabel);
        const textX = el.bbox.x + 8;
        const textY = el.bbox.y + Math.max(14, Math.floor(el.bbox.height / 2) + 4);

        svgParts.push(
          `  <text class="hy-label" x="${textX}" y="${textY}">${safeText}</text>`
        );
      }

      // Numeric Badge [sid] if present
      if (el.sid !== undefined) {
        const badgeWidth = el.sid >= 100 ? 28 : el.sid >= 10 ? 22 : 16;
        const badgeHeight = 14;
        const badgeX = el.bbox.x + 2;
        const badgeY = el.bbox.y + 2;

        svgParts.push(
          `  <g class="hy-badge-group">
    <rect class="hy-badge-bg" x="${badgeX}" y="${badgeY}" width="${badgeWidth}" height="${badgeHeight}" stroke="${strokeColor}" stroke-width="1" />
    <text class="hy-badge-text" x="${badgeX + 3}" y="${badgeY + 11}" fill="${strokeColor}">[${el.sid}]</text>
  </g>`
        );
      }
    }

    svgParts.push('</svg>');
    const svgString = svgParts.join('\n');
    const sizeBytes = Buffer.byteLength(svgString, 'utf8');

    return {
      svg: svgString,
      elementCount: elements.length,
      textElementCount: textCount,
      sizeBytes,
      aspectRatio: `${width}:${height}`,
    };
  }
}

export const svgWireframeGenerator = SvgWireframeGenerator.getInstance();
