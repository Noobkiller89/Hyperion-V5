import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { statePath } from './StatePaths.js';
import { logger } from './Logger.js';

/**
 * Encrypted file store behind DynamicCredentialManager (AES-256-GCM).
 *
 * Format v2: the key is 32 random bytes kept OUTSIDE the project, in the user's own profile
 * (%APPDATA%\hyperion-v5\keys on Windows, ~/.config/hyperion-v5/keys elsewhere), named by a random
 * keyId stored in the vault. Copying, zipping or syncing the project folder no longer carries the
 * key with it, and moving the folder still finds it.
 *
 * Format v1 (legacy) derived the key from hostname + platform + arch + username. Anyone who knows
 * those can decrypt it, so a v1 vault is re-encrypted as v2 on first load; the original stays next
 * to it as credentials.enc.v1.bak. A vault that cannot be decrypted is backed up before anything
 * overwrites it, never silently replaced.
 */
export function defaultVaultKeysDir(): string {
  if (process.env.HYPERION_VAULT_KEYS_DIR) return path.resolve(process.env.HYPERION_VAULT_KEYS_DIR);
  // Tests (and anyone who relocates state on purpose) keep keys with that state.
  if (process.env.HYPERION_STATE_DIR) return statePath('vault', 'keys');
  const base =
    process.platform === 'win32'
      ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
      : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'hyperion-v5', 'keys');
}

export function legacyVaultKey(): Buffer {
  const machineSeed = `${os.hostname()}-${os.platform()}-${os.arch()}-${process.env.USERNAME || process.env.USER || 'hyperion_host'}`;
  return crypto.createHash('sha256').update(machineSeed).digest();
}

interface VaultPayloadV2 {
  v: 2;
  keyId: string;
  iv: string;
  authTag: string;
  data: string;
  updatedAt: number;
}

export class VaultStore {
  private keyId: string | null = null;
  private key: Buffer | null = null;
  /** Set when an unreadable vault could not be moved aside: saving would destroy it. */
  private writeBlocked = false;
  /** Set when a v1 vault could not be upgraded: keep writing v1 instead of losing it. */
  private legacy = false;

  constructor(
    private readonly vaultFile: string,
    private readonly keysDir: string = defaultVaultKeysDir()
  ) {}

  /** Decrypted entries, or [] when there is no vault yet or it could not be read (after backing it up). */
  public load<T>(): T[] {
    if (!fs.existsSync(this.vaultFile)) return [];
    let payload: any;
    try {
      payload = JSON.parse(fs.readFileSync(this.vaultFile, 'utf8'));
    } catch (err: any) {
      this.quarantine(`not valid JSON (${err.message})`);
      return [];
    }

    if (payload?.v === 2) {
      const key = this.readKey(String(payload.keyId));
      if (!key) {
        this.quarantine(`its key ${payload.keyId} was not found in ${this.keysDir}`);
        return [];
      }
      try {
        const entries = JSON.parse(decrypt(payload, key)) as T[];
        this.keyId = String(payload.keyId);
        this.key = key;
        return entries;
      } catch (err: any) {
        this.quarantine(`decryption failed (${err.message})`);
        return [];
      }
    }

    // Legacy v1: re-encrypt with a random key, keeping the original as a backup.
    let entries: T[];
    try {
      entries = JSON.parse(decrypt(payload, legacyVaultKey())) as T[];
    } catch (err: any) {
      this.quarantine(`legacy decryption failed (${err.message}); the host name or user name may have changed`);
      return [];
    }
    try {
      const backup = `${this.vaultFile}.v1.bak`;
      if (!fs.existsSync(backup)) fs.copyFileSync(this.vaultFile, backup);
      this.save(entries);
      logger.info('CREDENTIALS', `Vault upgraded to a random key stored outside the project (${this.keysDir}). Old file kept as ${path.basename(backup)}.`);
    } catch (err: any) {
      // Could not create the key (read-only profile?): keep working on the old format rather than lose anything.
      this.keyId = null;
      this.key = null;
      this.legacy = true;
      logger.warn('CREDENTIALS', `Vault upgrade postponed, still using the legacy key: ${err.message}`);
    }
    return entries;
  }


  public save<T>(entries: T[]): void {
    if (this.writeBlocked) {
      throw new Error('The existing vault could not be read nor moved aside; refusing to overwrite it.');
    }
    if (this.legacy) {
      this.writeAtomically(encryptLegacy(entries));
      return;
    }
    if (!this.key || !this.keyId) this.createKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key!, iv);
    let data = cipher.update(JSON.stringify(entries), 'utf8', 'hex');
    data += cipher.final('hex');
    const payload: VaultPayloadV2 = {
      v: 2,
      keyId: this.keyId!,
      iv: iv.toString('hex'),
      authTag: cipher.getAuthTag().toString('hex'),
      data,
      updatedAt: Date.now(),
    };
    this.writeAtomically(payload);
  }

  /** Write-then-rename so a crash mid-write never leaves a half-written vault. */
  private writeAtomically(payload: object): void {
    fs.mkdirSync(path.dirname(this.vaultFile), { recursive: true });
    const tmp = `${this.vaultFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.vaultFile);
  }

  private keyFile(keyId: string): string {
    return path.join(this.keysDir, `vault-${keyId}.key`);
  }

  private readKey(keyId: string): Buffer | null {
    if (!/^[a-f0-9]{16,64}$/.test(keyId)) return null;
    try {
      const key = Buffer.from(fs.readFileSync(this.keyFile(keyId), 'utf8').trim(), 'hex');
      return key.length === 32 ? key : null;
    } catch {
      return null;
    }
  }

  private createKey(): void {
    this.keyId = crypto.randomBytes(12).toString('hex');
    this.key = crypto.randomBytes(32);
    fs.mkdirSync(this.keysDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.keyFile(this.keyId), this.key.toString('hex'), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  }

  /** Moves an unreadable vault aside so the next save cannot destroy it. */
  private quarantine(reason: string): void {
    const backup = `${this.vaultFile}.unreadable-${Date.now()}.bak`;
    try {
      fs.renameSync(this.vaultFile, backup);
      logger.error('CREDENTIALS', `Could not open the credentials vault: ${reason}. It was kept intact as ${path.basename(backup)}; starting with an empty vault.`);
    } catch (err: any) {
      this.writeBlocked = true;
      logger.error('CREDENTIALS', `Could not open the credentials vault (${reason}) nor back it up: ${err.message}. Changes will not be saved until this is fixed.`);
    }
  }
}

/** The pre-v2 format, only written while an upgrade is postponed. */
function encryptLegacy<T>(entries: T[]): object {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', legacyVaultKey(), iv);
  let data = cipher.update(JSON.stringify(entries), 'utf8', 'hex');
  data += cipher.final('hex');
  return { iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex'), data, updatedAt: Date.now() };
}

function decrypt(payload: { iv: string; authTag: string; data: string }, key: Buffer): string {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(payload.authTag, 'hex'));
  return decipher.update(payload.data, 'hex', 'utf8') + decipher.final('utf8');
}
