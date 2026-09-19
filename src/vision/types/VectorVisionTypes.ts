/**
 * Hyperion V5 - Semantic Vector Vision & Foveated Vision Types (SOM-V)
 * Contracts for raster-to-vector parsing, SVG wireframes, and foveated RoI cropping.
 */

export interface RoIBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedBoundingBox {
  u: number;   // Normalizado [0.0..1.0]
  v: number;   // Normalizado [0.0..1.0]
  uw: number;  // Ancho normalizado [0.0..1.0]
  vh: number;  // Alto normalizado [0.0..1.0]
}

export interface VectorElement {
  id: number;
  sid?: number;                           // Badge de Capa Manus si aplica
  role: string;                           // 'button' | 'input' | 'table_cell' | 'text' | 'link' | 'dialog'
  text?: string;
  value?: string;
  placeholder?: string;
  color?: string;                         // Código HEX de la paleta semántica Manus
  interactive: boolean;
  bbox: RoIBoundingBox;
  normalizedBbox: NormalizedBoundingBox;
  attributes?: Record<string, string>;
  surface: 'web' | 'desktop' | 'mobile';
}

export interface SemanticVectorSnapshot {
  surface: 'web' | 'desktop' | 'mobile';
  timestamp: number;
  screenWidth: number;
  screenHeight: number;
  elements: VectorElement[];
  totalElementCount: number;
  interactiveCount: number;
  tokenSavingsPercent: number;           // Porcentaje estimado de ahorro de tokens (>70%)
  macroThumbnailBase64?: string;
}

export interface SvgWireframeResult {
  svg: string;
  elementCount: number;
  textElementCount: number;
  sizeBytes: number;
  aspectRatio: string;
}

export interface FoveatedCaptureResult {
  macroOverviewBase64: string;
  macroDimensions: { width: number; height: number };
  microCropBase64?: string;
  microCropDimensions?: { width: number; height: number };
  roi?: RoIBoundingBox;
  elementsInRoi?: VectorElement[];
  pixelRatio: number;
}
