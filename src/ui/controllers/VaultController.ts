import { Request, Response } from 'express';
import { assetVaultManager } from '../../workflow/AssetVaultManager.js';
import { workflowArchiver } from '../../workflow/WorkflowArchiver.js';
import { logger } from '../../core/Logger.js';

export class VaultController {
  public static async getAssets(_req: Request, res: Response): Promise<void> {
    try {
      const assets = await assetVaultManager.listAssets();
      res.json({ success: true, count: assets.length, assets });
    } catch (err: any) {
      logger.error('VAULT_CONTROLLER', `Failed to list assets: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async getJournal(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    try {
      const entries = await workflowArchiver.getRecentHistory(limit);
      res.json({ success: true, count: entries.length, entries });
    } catch (err: any) {
      logger.error('VAULT_CONTROLLER', `Failed to read journal: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async getDigest(_req: Request, res: Response): Promise<void> {
    try {
      const digest = await workflowArchiver.generateDailyDigest();
      res.json({ success: true, digest });
    } catch (err: any) {
      logger.error('VAULT_CONTROLLER', `Failed to generate digest: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }
}
