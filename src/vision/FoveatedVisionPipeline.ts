import sharp from 'sharp';
import { RoIBoundingBox, FoveatedCaptureResult, VectorElement } from './types/VectorVisionTypes.js';
import { logger } from '../core/Logger.js';

export class FoveatedVisionPipeline {
  private static instance: FoveatedVisionPipeline;

  private constructor() {}

  public static getInstance(): FoveatedVisionPipeline {
    if (!FoveatedVisionPipeline.instance) {
      FoveatedVisionPipeline.instance = new FoveatedVisionPipeline();
    }
    return FoveatedVisionPipeline.instance;
  }

  /**
   * Generates a compact low-res macro overview thumbnail (default: 512px width).
   */
  public async generateMacroOverview(
    imageBuffer: Buffer,
    targetWidth: number = 512
  ): Promise<{ base64: string; width: number; height: number }> {
    const meta = await sharp(imageBuffer).metadata();
    const originalWidth = meta.width || 1920;
    const originalHeight = meta.height || 1080;
    const aspectRatio = originalHeight / originalWidth;
    const targetHeight = Math.round(targetWidth * aspectRatio);

    const resizedBuffer = await sharp(imageBuffer)
      .resize(targetWidth, targetHeight, { fit: 'inside' })
      .jpeg({ quality: 40 })
      .toBuffer();

    return {
      base64: resizedBuffer.toString('base64'),
      width: targetWidth,
      height: targetHeight,
    };
  }

  /**
   * Extracts a 1:1 pixel-perfect micro-crop around an RoI bounding box.
   */
  public async extractMicroCrop(
    imageBuffer: Buffer,
    roi: RoIBoundingBox,
    padding: number = 10
  ): Promise<{ base64: string; width: number; height: number }> {
    const meta = await sharp(imageBuffer).metadata();
    const imgWidth = meta.width || 1920;
    const imgHeight = meta.height || 1080;

    // Apply padding with bounds clamping
    const left = Math.max(0, Math.floor(roi.x - padding));
    const top = Math.max(0, Math.floor(roi.y - padding));
    const width = Math.min(imgWidth - left, Math.ceil(roi.width + padding * 2));
    const height = Math.min(imgHeight - top, Math.ceil(roi.height + padding * 2));

    if (width <= 0 || height <= 0) {
      logger.warn('FOVEATED_VISION', `Invalid RoI crop bounds: ${JSON.stringify({ left, top, width, height })}`);
      return { base64: '', width: 0, height: 0 };
    }

    // 1:1 for readable digits, but capped (a huge RoI would cost thousands of tokens) and JPEG.
    const cap = 640;
    const scale = Math.min(1, cap / Math.max(width, height));
    const outW = Math.max(1, Math.round(width * scale));
    const outH = Math.max(1, Math.round(height * scale));
    const croppedBuffer = await sharp(imageBuffer)
      .extract({ left, top, width, height })
      .resize(outW, outH, { fit: 'fill' })
      .jpeg({ quality: 70 })
      .toBuffer();

    return {
      base64: croppedBuffer.toString('base64'),
      width: outW,
      height: outH,
    };
  }

  /**
   * Process a full foveated capture given an image buffer and optional RoI or target elements.
   */
  public async processFoveated(
    imageBuffer: Buffer,
    roi?: RoIBoundingBox,
    elements?: VectorElement[]
  ): Promise<FoveatedCaptureResult> {
    const macro = await this.generateMacroOverview(imageBuffer);

    let micro: { base64: string; width: number; height: number } | undefined;
    let elementsInRoi: VectorElement[] | undefined;

    if (roi) {
      micro = await this.extractMicroCrop(imageBuffer, roi);

      if (elements) {
        elementsInRoi = elements.filter((el) => {
          const cx = el.bbox.x + el.bbox.width / 2;
          const cy = el.bbox.y + el.bbox.height / 2;
          return (
            cx >= roi.x &&
            cx <= roi.x + roi.width &&
            cy >= roi.y &&
            cy <= roi.y + roi.height
          );
        });
      }
    }

    return {
      macroOverviewBase64: macro.base64,
      macroDimensions: { width: macro.width, height: macro.height },
      microCropBase64: micro?.base64,
      microCropDimensions: micro ? { width: micro.width, height: micro.height } : undefined,
      roi,
      elementsInRoi,
      pixelRatio: 1.0,
    };
  }
}

export const foveatedVisionPipeline = FoveatedVisionPipeline.getInstance();
