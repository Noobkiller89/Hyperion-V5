/**
 * 📁 MediaExtractor.ts
 * ============================================================================
 * Android Storage & WhatsApp Media Direct Extractor for Hyperion V5.
 * 
 * Direct zero-popup extraction of WhatsApp bank vouchers, receipts and photos.
 * Pulls from `/sdcard/Android/media/com.whatsapp/...` to `.hyperion/vault/vouchers/`.
 * Computes SHA-256 hashes and integrates with AssetVaultManager.
 * ============================================================================
 */

import { stateRoot } from '../core/StatePaths.js';
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { adbClient } from './AdbClient.js';
import { logger } from '../core/Logger.js';
import { config } from '../core/Config.js';

export interface MediaFileEntry {
  filename: string;
  remotePath: string;
  sizeBytes: number;
  modifiedTimeStr?: string;
}

export class MediaExtractor {
  private static instance: MediaExtractor;

  // Rutas conocidas de WhatsApp en Android
  public static readonly WHATSAPP_PATHS = [
    '/sdcard/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Images/',
    '/sdcard/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Documents/',
    '/sdcard/WhatsApp/Media/WhatsApp Images/',
    '/sdcard/WhatsApp/Media/WhatsApp Documents/',
    '/sdcard/DCIM/Camera/',
    '/sdcard/Download/',
  ];

  private constructor() {}

  public static getInstance(): MediaExtractor {
    if (!MediaExtractor.instance) {
      MediaExtractor.instance = new MediaExtractor();
    }
    return MediaExtractor.instance;
  }

  /**
   * List recent media files from WhatsApp or camera on device.
   */
  public async listMediaFiles(targetDevice?: string, limit = 10): Promise<MediaFileEntry[]> {
    const entries: MediaFileEntry[] = [];

    for (const folder of MediaExtractor.WHATSAPP_PATHS) {
      try {
        // ls -t sorts by mtime descending
        const out = await adbClient.executeShell(`ls -t "${folder}" 2>/dev/null | head -n ${limit}`, targetDevice, 3000);
        const files = out
          .split('\n')
          .map((f) => f.trim())
          .filter((f) => f && !f.endsWith('.nomedia') && !f.startsWith('.'));

        for (const file of files) {
          entries.push({
            filename: file,
            remotePath: `${folder}${file}`,
            sizeBytes: 0,
          });
          if (entries.length >= limit) break;
        }

        if (entries.length >= limit) break;
      } catch {
        // Ignore path if not present
      }
    }

    return entries;
  }

  /**
   * Pull the most recent WhatsApp voucher / receipt directly to .hyperion/vault/vouchers/.
   */
  public async pullLatestVoucher(
    targetDevice?: string,
    destinationDir?: string
  ): Promise<{ localPath: string; hash: string; filename: string } | null> {
    const media = await this.listMediaFiles(targetDevice, 1);
    if (media.length === 0) {
      return null;
    }

    const latest = media[0];
    const outDir = destinationDir || path.join(stateRoot(), 'vault', 'vouchers');
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    const localFile = path.join(outDir, latest.filename);
    const success = await adbClient.pullFile(latest.remotePath, localFile, targetDevice);

    if (success && fs.existsSync(localFile)) {
      const fileBuf = fs.readFileSync(localFile);
      const hash = crypto.createHash('sha256').update(fileBuf).digest('hex');
      logger.info('MOBILE:MEDIA', `Successfully extracted WhatsApp voucher: ${latest.filename} (SHA256: ${hash.substring(0, 12)}...)`);
      return { localPath: localFile, hash, filename: latest.filename };
    }

    return null;
  }
}

export const mediaExtractor = MediaExtractor.getInstance();
