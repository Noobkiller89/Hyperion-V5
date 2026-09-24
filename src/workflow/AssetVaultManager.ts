import { stateRoot } from '../core/StatePaths.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { logger } from '../core/Logger.js';

export interface VaultAsset {
  id: string;
  name: string;
  category: 'mails' | 'images' | 'vouchers' | 'templates' | 'docs' | 'other';
  filePath: string;
  sizeBytes: number;
  tags: string[];
  metadata?: Record<string, any>;
  createdAt: number;
  updatedAt: number;
}

export interface MailTemplate {
  id: string;
  name: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  tags: string[];
}

export class AssetVaultManager {
  private static instance: AssetVaultManager;
  private vaultDir: string;
  private indexFile: string;
  private assets: Map<string, VaultAsset> = new Map();
  private mailTemplates: Map<string, MailTemplate> = new Map();

  private constructor() {
    this.vaultDir = path.join(stateRoot(), 'vault');
    this.indexFile = path.join(this.vaultDir, 'vault_index.json');
    this.initDirs();
    this.loadIndex();
  }

  public static getInstance(): AssetVaultManager {
    if (!AssetVaultManager.instance) {
      AssetVaultManager.instance = new AssetVaultManager();
    }
    return AssetVaultManager.instance;
  }

  private initDirs(): void {
    const subdirs = ['mails', 'images', 'vouchers', 'templates', 'docs', 'other'];
    for (const sub of subdirs) {
      const d = path.join(this.vaultDir, sub);
      if (!fs.existsSync(d)) {
        fs.mkdirSync(d, { recursive: true });
      }
    }
  }

  private loadIndex(): void {
    if (fs.existsSync(this.indexFile)) {
      try {
        const raw = fs.readFileSync(this.indexFile, 'utf8');
        const data = JSON.parse(raw);
        if (Array.isArray(data.assets)) {
          for (const a of data.assets) {
            this.assets.set(a.id, a);
          }
        }
        if (Array.isArray(data.mailTemplates)) {
          for (const t of data.mailTemplates) {
            this.mailTemplates.set(t.id, t);
          }
        }
      } catch (err: any) {
        logger.warn('VAULT', `Failed to load vault index: ${err.message}`);
      }
    } else {
      // Seed default essential mail templates
      this.seedDefaultTemplates();
    }
  }

  private saveIndex(): void {
    const data = {
      updatedAt: Date.now(),
      assets: Array.from(this.assets.values()),
      mailTemplates: Array.from(this.mailTemplates.values()),
    };
    fs.writeFileSync(this.indexFile, JSON.stringify(data, null, 2), 'utf8');
  }

  private seedDefaultTemplates(): void {
    this.saveMailTemplate({
      id: 'sample_notification',
      name: 'Sample notification',
      to: '[RECIPIENT]',
      cc: '',
      subject: 'Notification - [REFERENCE]',
      body: 'Hello,\n\nPlease find attached the document for [CONCEPT].\n\nBest regards',
      tags: ['sample'],
    });
  }

  public saveAsset(
    sourcePath: string,
    category: VaultAsset['category'],
    customName?: string,
    tags: string[] = [],
    metadata: Record<string, any> = {}
  ): VaultAsset {
    const absSource = path.resolve(sourcePath);
    if (!fs.existsSync(absSource)) {
      throw new Error(`Source file does not exist: ${absSource}`);
    }

    const stat = fs.statSync(absSource);
    const fileName = customName || path.basename(absSource);
    const id = `ast_${crypto.randomBytes(4).toString('hex')}`;
    const targetPath = path.join(this.vaultDir, category, `${id}_${fileName}`);

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.copyFileSync(absSource, targetPath);

    const asset: VaultAsset = {
      id,
      name: fileName,
      category,
      filePath: targetPath,
      sizeBytes: stat.size,
      tags,
      metadata,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.assets.set(id, asset);
    this.saveIndex();
    logger.info('VAULT', `Saved asset ${id} (${fileName}) in vault under ${category}`);
    return asset;
  }

  public getAsset(id: string): VaultAsset | undefined {
    return this.assets.get(id);
  }

  public listAssets(category?: VaultAsset['category'], tag?: string): VaultAsset[] {
    return Array.from(this.assets.values()).filter((a) => {
      if (category && a.category !== category) return false;
      if (tag && !a.tags.includes(tag)) return false;
      return true;
    });
  }

  public saveMailTemplate(template: MailTemplate): MailTemplate {
    this.mailTemplates.set(template.id, template);
    this.saveIndex();
    logger.info('VAULT', `Saved mail template: ${template.name} (${template.id})`);
    return template;
  }

  public getMailTemplate(id: string): MailTemplate | undefined {
    return this.mailTemplates.get(id);
  }

  public listMailTemplates(): MailTemplate[] {
    return Array.from(this.mailTemplates.values());
  }
}

export const assetVaultManager = AssetVaultManager.getInstance();
