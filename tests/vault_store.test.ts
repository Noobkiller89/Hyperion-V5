import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VaultStore, legacyVaultKey } from '../src/core/VaultStore.js';

type Entry = [string, { value: string }];
const SAMPLE: Entry[] = [['odoo:password', { value: 's3cret' }]];

let tmp: string;
let vaultFile: string;
let keysDir: string;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hyp-vault-'));
  vaultFile = path.join(tmp, 'project', '.hyperion', 'vault', 'credentials.enc');
  keysDir = path.join(tmp, 'profile', 'keys');
  fs.mkdirSync(path.dirname(vaultFile), { recursive: true });
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

function writeLegacyVault(entries: Entry[]): void {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', legacyVaultKey(), iv);
  const data = cipher.update(JSON.stringify(entries), 'utf8', 'hex') + cipher.final('hex');
  fs.writeFileSync(vaultFile, JSON.stringify({ iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex'), data, updatedAt: 1 }));
}

const backups = (suffix: string) => fs.readdirSync(path.dirname(vaultFile)).filter((f) => f.includes(suffix));

describe('VaultStore', () => {
  it('round-trips with a random key kept outside the project', () => {
    new VaultStore(vaultFile, keysDir).save(SAMPLE);
    const payload = JSON.parse(fs.readFileSync(vaultFile, 'utf8'));
    expect(payload.v).toBe(2);
    expect(fs.readFileSync(vaultFile, 'utf8')).not.toContain('s3cret');
    expect(fs.readdirSync(keysDir)).toEqual([`vault-${payload.keyId}.key`]);
    expect(fs.readdirSync(path.dirname(vaultFile))).toEqual(['credentials.enc']); // no key next to the vault
    expect(new VaultStore(vaultFile, keysDir).load<Entry>()).toEqual(SAMPLE);
  });

  it('can no longer be opened with the old hostname+username key', () => {
    new VaultStore(vaultFile, keysDir).save(SAMPLE);
    const payload = JSON.parse(fs.readFileSync(vaultFile, 'utf8'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', legacyVaultKey(), Buffer.from(payload.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(payload.authTag, 'hex'));
    expect(() => decipher.update(payload.data, 'hex', 'utf8') + decipher.final('utf8')).toThrow();
  });

  it('upgrades a legacy vault without losing anything and keeps a backup', () => {
    writeLegacyVault(SAMPLE);
    expect(new VaultStore(vaultFile, keysDir).load<Entry>()).toEqual(SAMPLE);
    expect(JSON.parse(fs.readFileSync(vaultFile, 'utf8')).v).toBe(2);
    expect(backups('.v1.bak')).toHaveLength(1);
    // Next start reads the upgraded file.
    expect(new VaultStore(vaultFile, keysDir).load<Entry>()).toEqual(SAMPLE);
  });

  it('keeps using the legacy format when the key folder cannot be created', () => {
    writeLegacyVault(SAMPLE);
    fs.mkdirSync(path.dirname(keysDir), { recursive: true });
    fs.writeFileSync(keysDir, 'not a folder'); // mkdir(keysDir) now fails
    const store = new VaultStore(vaultFile, keysDir);
    expect(store.load<Entry>()).toEqual(SAMPLE);
    store.save([...SAMPLE, ['gemini:apikey', { value: 'k' }]]);
    // Still readable by the legacy path (a fresh store upgrades it once the folder works again).
    fs.rmSync(keysDir);
    expect(new VaultStore(vaultFile, keysDir).load<Entry>()).toHaveLength(2);
  });

  it('still finds its key after the project folder moves', () => {
    new VaultStore(vaultFile, keysDir).save(SAMPLE);
    const moved = path.join(tmp, 'elsewhere', 'credentials.enc');
    fs.mkdirSync(path.dirname(moved), { recursive: true });
    fs.renameSync(vaultFile, moved);
    expect(new VaultStore(moved, keysDir).load<Entry>()).toEqual(SAMPLE);
  });

  it('never overwrites a vault whose key is missing: it is moved aside first', () => {
    new VaultStore(vaultFile, keysDir).save(SAMPLE);
    const original = fs.readFileSync(vaultFile, 'utf8');
    fs.rmSync(keysDir, { recursive: true });
    const store = new VaultStore(vaultFile, keysDir);
    expect(store.load<Entry>()).toEqual([]);
    store.save([['new:one', { value: 'x' }]]);
    const kept = backups('.unreadable-');
    expect(kept).toHaveLength(1);
    expect(fs.readFileSync(path.join(path.dirname(vaultFile), kept[0]), 'utf8')).toBe(original);
  });

  it('moves a corrupted vault aside instead of discarding it', () => {
    fs.writeFileSync(vaultFile, '{not json');
    expect(new VaultStore(vaultFile, keysDir).load<Entry>()).toEqual([]);
    expect(backups('.unreadable-')).toHaveLength(1);
  });
});
