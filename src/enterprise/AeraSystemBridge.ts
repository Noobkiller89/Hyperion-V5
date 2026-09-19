import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../core/Logger.js';

import { dynamicCredentialManager } from '../core/DynamicCredentialManager.js';

export const AERA_DATA_DIR = 'c:\\AERA SYSTEM\\AERA DATA';
export const CIERRES_DIR = 'c:\\AERA SYSTEM\\CIERRES_2026';

export class AeraSystemBridge {
  private static instance: AeraSystemBridge;
  private baseUrl = process.env.AERA_BASE_URL || 'http://127.0.0.1:3001';
  private get apiKey(): string {
    return dynamicCredentialManager.getCredential('aera', 'apikey') || process.env.AERA_API_KEY || '';
  }

  public static getInstance(): AeraSystemBridge {
    if (!AeraSystemBridge.instance) {
      AeraSystemBridge.instance = new AeraSystemBridge();
    }
    return AeraSystemBridge.instance;
  }

  public async getStatus(): Promise<{ online: boolean; message: string; data?: any }> {
    try {
      const res = await axios.get(`${this.baseUrl}/api/status`, {
        headers: { 'x-api-key': this.apiKey },
        timeout: 1500,
      });
      return { online: true, message: 'AERA SYSTEM Backend is ONLINE', data: res.data };
    } catch (err: any) {
      return { online: false, message: `AERA SYSTEM Backend offline on :3001 (${err.message})` };
    }
  }

  public listAeraDataFiles(): string[] {
    if (!fs.existsSync(AERA_DATA_DIR)) return [];
    const results: string[] = [];

    const walk = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          walk(full);
        } else if (e.isFile()) {
          results.push(path.relative(AERA_DATA_DIR, full));
        }
      }
    };

    walk(AERA_DATA_DIR);
    return results;
  }

  public listCierresMensuales(): string[] {
    if (!fs.existsSync(CIERRES_DIR)) return [];
    return fs.readdirSync(CIERRES_DIR).filter((f) => {
      const full = path.join(CIERRES_DIR, f);
      return fs.statSync(full).isDirectory() && f.startsWith('CIERRE_');
    });
  }
}

export const aeraSystemBridge = AeraSystemBridge.getInstance();
