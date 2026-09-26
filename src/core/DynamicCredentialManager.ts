import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { statePath } from './StatePaths.js';
import os from 'node:os';
import { logger } from './Logger.js';

export interface CredentialEntry {
  service: string;
  key: string;
  value: string;
  updatedAt: number;
  description?: string;
  isDynamic: boolean;
}

export interface MaskedCredentialEntry {
  service: string;
  key: string;
  maskedValue: string;
  updatedAt: number;
  description?: string;
  isSet: boolean;
}

export class DynamicCredentialManager {
  private static instance: DynamicCredentialManager;
  private vaultDir: string;
  private vaultFile: string;
  private inMemoryCreds: Map<string, CredentialEntry> = new Map();
  private encryptionKey: Buffer;

  private constructor() {
    this.vaultDir = statePath('vault');
    this.vaultFile = path.join(this.vaultDir, 'credentials.enc');

    if (!fs.existsSync(this.vaultDir)) {
      fs.mkdirSync(this.vaultDir, { recursive: true });
    }

    // Machine-unique key derivation (deterministic per host machine)
    const machineSeed = `${os.hostname()}-${os.platform()}-${os.arch()}-${process.env.USERNAME || process.env.USER || 'hyperion_host'}`;
    this.encryptionKey = crypto.createHash('sha256').update(machineSeed).digest();

    this.loadFromVault();
    this.loadFromEnvironment();
    this.loadFromLocalCredentialsFile();
  }

  public static getInstance(): DynamicCredentialManager {
    if (!DynamicCredentialManager.instance) {
      DynamicCredentialManager.instance = new DynamicCredentialManager();
    }
    return DynamicCredentialManager.instance;
  }

  /**
   * Set or dynamically rotate a credential in memory and optionally persist to encrypted vault.
   */
  public setCredential(
    service: string,
    key: string,
    value: string,
    persist: boolean = true,
    description?: string
  ): void {
    const canonicalKey = `${service.toLowerCase()}:${key.toLowerCase()}`;
    const entry: CredentialEntry = {
      service: service.toLowerCase(),
      key: key.toLowerCase(),
      value,
      updatedAt: Date.now(),
      description,
      isDynamic: true,
    };

    this.inMemoryCreds.set(canonicalKey, entry);
    logger.info('CREDENTIALS', `Dynamic credential updated for [${service}:${key}] (Value: ${this.maskValue(value)})`);

    if (persist) {
      this.saveToVault();
    }

    // Hot propagation to active subsystems
    this.propagateCredential(service.toLowerCase(), key.toLowerCase(), value);
  }

  /**
   * Retrieve a secret credential value.
   * Priority: 1. In-memory dynamic override -> 2. Process env -> 3. Fallback
   */
  public getCredential(service: string, key: string, fallback?: string): string | undefined {
    const canonicalKey = `${service.toLowerCase()}:${key.toLowerCase()}`;
    const entry = this.inMemoryCreds.get(canonicalKey);
    if (entry && entry.value) {
      return entry.value;
    }

    // Check environment variable fallback (e.g. ODOO_PASSWORD, GEMINI_API_KEY)
    const envName = `${service.toUpperCase()}_${key.toUpperCase()}`;
    if (process.env[envName]) {
      return process.env[envName];
    }

    return fallback;
  }

  /**
   * Check if a credential exists and is non-empty.
   */
  public hasCredential(service: string, key: string): boolean {
    const val = this.getCredential(service, key);
    return Boolean(val && val.length > 0);
  }

  /**
   * Delete a dynamic credential.
   */
  public deleteCredential(service: string, key: string): boolean {
    const canonicalKey = `${service.toLowerCase()}:${key.toLowerCase()}`;
    const existed = this.inMemoryCreds.delete(canonicalKey);
    if (existed) {
      this.saveToVault();
      logger.info('CREDENTIALS', `Deleted credential [${service}:${key}]`);
    }
    return existed;
  }

  /**
   * Returns list of all credentials with values securely masked for UI/telemetry display.
   */
  public listMaskedCredentials(): MaskedCredentialEntry[] {
    const result: MaskedCredentialEntry[] = [];
    for (const entry of this.inMemoryCreds.values()) {
      result.push({
        service: entry.service,
        key: entry.key,
        maskedValue: this.maskValue(entry.value),
        updatedAt: entry.updatedAt,
        description: entry.description,
        isSet: Boolean(entry.value && entry.value.length > 0),
      });
    }
    return result;
  }

  /**
   * Masks a secret string safely (e.g. "secret123" -> "se***23")
   */
  public maskValue(val: string): string {
    if (!val || val.length === 0) return '***';
    if (val.length <= 4) return '****';
    const prefix = val.slice(0, 2);
    const suffix = val.slice(-2);
    return `${prefix}****${suffix}`;
  }

  /**
   * Hot propagation to OdooSuperpowers or other running instances.
   */
  private async propagateCredential(service: string, key: string, value: string): Promise<void> {
    try {
      if (service === 'odoo') {
        const { odooSuperpowers } = await import('../enterprise/OdooSuperpowers.js');
        const creds: any = {};
        if (key === 'url') creds.url = value;
        if (key === 'db') creds.db = value;
        if (key === 'username' || key === 'user') creds.username = value;
        if (key === 'password' || key === 'pass') creds.password = value;
        odooSuperpowers.setCredentials(creds);
      }
    } catch (err: any) {
      logger.warn('CREDENTIALS', `Propagation to ${service} failed: ${err.message}`);
    }
  }

  /**
   * Encrypted storage using AES-256-GCM.
   */
  private saveToVault(): void {
    try {
      const serialized = JSON.stringify(Array.from(this.inMemoryCreds.entries()));
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
      
      let encrypted = cipher.update(serialized, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      const authTag = cipher.getAuthTag().toString('hex');

      const payload = JSON.stringify({
        iv: iv.toString('hex'),
        authTag,
        data: encrypted,
        updatedAt: Date.now(),
      });

      fs.writeFileSync(this.vaultFile, payload, 'utf8');
      logger.debug('CREDENTIALS', 'Encrypted vault saved successfully');
    } catch (err: any) {
      logger.error('CREDENTIALS', `Failed to encrypt credentials vault: ${err.message}`);
    }
  }

  /**
   * Load and decrypt credentials from vault.
   */
  private loadFromVault(): void {
    if (!fs.existsSync(this.vaultFile)) return;

    try {
      const raw = fs.readFileSync(this.vaultFile, 'utf8');
      const payload = JSON.parse(raw);

      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        Buffer.from(payload.iv, 'hex')
      );
      decipher.setAuthTag(Buffer.from(payload.authTag, 'hex'));

      let decrypted = decipher.update(payload.data, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      const entries: Array<[string, CredentialEntry]> = JSON.parse(decrypted);
      for (const [k, v] of entries) {
        this.inMemoryCreds.set(k, v);
      }
      logger.info('CREDENTIALS', `Loaded ${entries.length} credentials from encrypted vault`);
    } catch (err: any) {
      logger.warn('CREDENTIALS', `Could not decrypt credentials vault (will reinitialize): ${err.message}`);
    }
  }

  /**
   * Load initial defaults from environment variables if not already present.
   */
  private loadFromEnvironment(): void {
    const envMappings: Array<{ env: string; service: string; key: string }> = [
      { env: 'ODOO_URL', service: 'odoo', key: 'url' },
      { env: 'ODOO_DB', service: 'odoo', key: 'db' },
      { env: 'ODOO_USERNAME', service: 'odoo', key: 'username' },
      { env: 'ODOO_PASSWORD', service: 'odoo', key: 'password' },
      { env: 'GEMINI_API_KEY', service: 'gemini', key: 'apikey' },
    ];

    for (const mapping of envMappings) {
      const val = process.env[mapping.env];
      const canonicalKey = `${mapping.service}:${mapping.key}`;
      if (val && !this.inMemoryCreds.has(canonicalKey)) {
        this.inMemoryCreds.set(canonicalKey, {
          service: mapping.service,
          key: mapping.key,
          value: val,
          updatedAt: Date.now(),
          description: `Loaded from ${mapping.env}`,
          isDynamic: false,
        });
      }
    }
  }

  /**
   * Load from untracked local credentials file (configs/credentials.local.json).
   */
  private loadFromLocalCredentialsFile(): void {
    const localCredsPath = path.resolve(process.cwd(), 'configs', 'credentials.local.json');
    if (!fs.existsSync(localCredsPath)) return;

    try {
      const raw = fs.readFileSync(localCredsPath, 'utf8');
      const data = JSON.parse(raw);
      let count = 0;
      for (const [service, keys] of Object.entries(data)) {
        if (typeof keys === 'object' && keys !== null) {
          for (const [k, v] of Object.entries(keys as Record<string, any>)) {
            if (typeof v === 'string') {
              const canonicalKey = `${service.toLowerCase()}:${k.toLowerCase()}`;
              this.inMemoryCreds.set(canonicalKey, {
                service: service.toLowerCase(),
                key: k.toLowerCase(),
                value: v,
                updatedAt: Date.now(),
                description: 'Loaded from configs/credentials.local.json',
                isDynamic: false,
              });
              count++;
            }
          }
        }
      }
      logger.info('CREDENTIALS', `Loaded ${count} dynamic credentials from configs/credentials.local.json`);
    } catch (err: any) {
      logger.warn('CREDENTIALS', `Could not load local credentials file: ${err.message}`);
    }
  }
}

export const dynamicCredentialManager = DynamicCredentialManager.getInstance();
