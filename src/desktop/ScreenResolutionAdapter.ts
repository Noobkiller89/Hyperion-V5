export interface Point {
  x: number;
  y: number;
}

export interface NormalizedPoint {
  u: number;
  v: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedRect {
  u: number;
  v: number;
  relWidth: number;
  relHeight: number;
}

export interface ScreenDimensions {
  width: number;
  height: number;
  dpiScale?: number;
  aspectRatio?: string;
}

export class ScreenResolutionAdapter {
  private width: number;
  private height: number;
  private dpiScale: number;

  constructor(dimensions?: ScreenDimensions) {
    this.width = dimensions?.width ?? 1920;
    this.height = dimensions?.height ?? 1080;
    this.dpiScale = dimensions?.dpiScale ?? 1.0;
  }

  public setDimensions(width: number, height: number, dpiScale = 1.0): void {
    this.width = width;
    this.height = height;
    this.dpiScale = dpiScale;
  }

  public getDimensions(): ScreenDimensions {
    return {
      width: this.width,
      height: this.height,
      dpiScale: this.dpiScale,
      aspectRatio: this.calculateAspectRatio(this.width, this.height),
    };
  }

  public calculateAspectRatio(w: number, h: number): string {
    const ratio = w / h;
    if (Math.abs(ratio - 32 / 9) < 0.1 || ratio > 3.0) return '32:9';
    if (Math.abs(ratio - 21 / 9) < 0.1 || ratio > 2.2) return '21:9';
    if (Math.abs(ratio - 16 / 9) < 0.05) return '16:9';
    if (Math.abs(ratio - 16 / 10) < 0.05) return '16:10';
    if (Math.abs(ratio - 4 / 3) < 0.05) return '4:3';
    return `${w}:${h}`;
  }

  /**
   * Normalizes physical screen pixel coordinates to [0.0, 1.0] relative space
   */
  public normalizePoint(point: Point): NormalizedPoint {
    const u = Math.max(0.0, Math.min(1.0, point.x / this.width));
    const v = Math.max(0.0, Math.min(1.0, point.y / this.height));
    return {
      u: Math.round(u * 10000) / 10000,
      v: Math.round(v * 10000) / 10000,
    };
  }

  /**
   * Projects relative coordinates [0.0, 1.0] to physical screen pixels
   */
  public denormalizePoint(norm: NormalizedPoint, applyDpi = false): Point {
    const rawX = norm.u * this.width;
    const rawY = norm.v * this.height;
    const factor = applyDpi ? this.dpiScale : 1.0;

    return {
      x: Math.round(rawX * factor),
      y: Math.round(rawY * factor),
    };
  }

  /**
   * Normalizes a bounding box rect to relative coordinates
   */
  public normalizeRect(rect: Rect): NormalizedRect {
    const norm = this.normalizePoint({ x: rect.x, y: rect.y });
    return {
      u: norm.u,
      v: norm.v,
      relWidth: Math.round((rect.width / this.width) * 10000) / 10000,
      relHeight: Math.round((rect.height / this.height) * 10000) / 10000,
    };
  }

  /**
   * Denormalizes a relative bounding box to physical screen pixels
   */
  public denormalizeRect(norm: NormalizedRect, applyDpi = false): Rect {
    const point = this.denormalizePoint({ u: norm.u, v: norm.v }, applyDpi);
    const factor = applyDpi ? this.dpiScale : 1.0;
    return {
      x: point.x,
      y: point.y,
      width: Math.round(norm.relWidth * this.width * factor),
      height: Math.round(norm.relHeight * this.height * factor),
    };
  }

  /**
   * Translates a point from a source resolution to target resolution
   */
  public static mapBetweenResolutions(
    point: Point,
    source: ScreenDimensions,
    target: ScreenDimensions
  ): Point {
    const srcAdapter = new ScreenResolutionAdapter(source);
    const norm = srcAdapter.normalizePoint(point);

    const tgtAdapter = new ScreenResolutionAdapter(target);
    return tgtAdapter.denormalizePoint(norm);
  }
}
