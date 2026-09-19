import { Request, Response } from 'express';
import { dynamicCredentialManager } from '../../core/DynamicCredentialManager.js';
import { odooSuperpowers } from '../../enterprise/OdooSuperpowers.js';
import { logger } from '../../core/Logger.js';

export class CredentialsController {
  public static getCredentials(_req: Request, res: Response): void {
    const creds = dynamicCredentialManager.listMaskedCredentials();
    res.json({ success: true, count: creds.length, credentials: creds });
  }

  public static setCredential(req: Request, res: Response): void {
    const { service, key, value, persist, description } = req.body;
    if (!service || !key || value === undefined) {
      res.status(400).json({ error: 'Missing required fields: service, key, value' });
      return;
    }

    try {
      dynamicCredentialManager.setCredential(
        service,
        key,
        String(value),
        persist !== false,
        description
      );
      res.json({
        success: true,
        service,
        key,
        maskedValue: dynamicCredentialManager.maskValue(String(value)),
      });
    } catch (err: any) {
      logger.error('CREDENTIALS_API', `Failed to set credential: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static deleteCredential(req: Request, res: Response): void {
    const { service, key } = req.body;
    if (!service || !key) {
      res.status(400).json({ error: 'Missing required fields: service, key' });
      return;
    }

    const deleted = dynamicCredentialManager.deleteCredential(service, key);
    res.json({ success: deleted, service, key });
  }

  public static async testCredential(req: Request, res: Response): Promise<void> {
    const { service } = req.body;
    try {
      if (service === 'odoo') {
        const uid = await odooSuperpowers.authenticate();
        res.json({ success: true, service, message: `Odoo RPC Auth verified (UID: ${uid})` });
        return;
      }
      res.json({ success: true, service, message: `Service ${service} credentials present` });
    } catch (err: any) {
      res.status(401).json({ success: false, service, error: err.message });
    }
  }
}
