import { Request, Response } from 'express';
import { semanticVectorVisionEngine } from '../../vision/SemanticVectorVisionEngine.js';
import { logger } from '../../core/Logger.js';

export class VisionController {
  /**
   * GET /api/vision/vector/:surface
   * Returns structured SOM-V semantic vector elements.
   */
  public async getVectorSnapshot(req: Request, res: Response): Promise<void> {
    const surface = (req.params.surface as 'web' | 'desktop' | 'mobile') || 'web';
    const includeThumbnail = req.query.thumbnail === 'true';

    try {
      const snapshot = await semanticVectorVisionEngine.captureVectorized(surface, { includeThumbnail });
      res.json({ success: true, snapshot });
    } catch (err: any) {
      logger.error('VISION_API', `Failed to get vector snapshot: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/vision/svg/:surface
   * Generates and returns crisp SVG wireframe XML.
   */
  public async getSvgWireframe(req: Request, res: Response): Promise<void> {
    const surface = (req.params.surface as 'web' | 'desktop' | 'mobile') || 'web';

    try {
      const result = await semanticVectorVisionEngine.exportSvg(surface);
      if (req.query.format === 'xml') {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.send(result.svg);
      } else {
        res.json({ success: true, result });
      }
    } catch (err: any) {
      logger.error('VISION_API', `Failed to generate SVG wireframe: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * GET /api/vision/foveated/:surface?x=..&y=..&w=..&h=..
   * Returns dual-channel foveated vision (macro overview + micro crop).
   */
  public async getFoveated(req: Request, res: Response): Promise<void> {
    const surface = (req.params.surface as 'web' | 'desktop' | 'mobile') || 'web';

    const x = req.query.x ? parseInt(req.query.x as string, 10) : undefined;
    const y = req.query.y ? parseInt(req.query.y as string, 10) : undefined;
    const w = req.query.w ? parseInt(req.query.w as string, 10) : undefined;
    const h = req.query.h ? parseInt(req.query.h as string, 10) : undefined;

    const roi = x !== undefined && y !== undefined && w !== undefined && h !== undefined
      ? { x, y, width: w, height: h }
      : undefined;

    try {
      const result = await semanticVectorVisionEngine.captureFoveated(surface, roi);
      res.json({ success: true, result });
    } catch (err: any) {
      logger.error('VISION_API', `Failed to process foveated capture: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }
}

export const visionController = new VisionController();
