import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { assetVaultManager } from '../src/workflow/AssetVaultManager.js';
import { workflowArchiver } from '../src/workflow/WorkflowArchiver.js';
import { workflowDocSync } from '../src/workflow/WorkflowDocSync.js';
import { aeraSystemBridge } from '../src/enterprise/AeraSystemBridge.js';

describe('Enterprise Workflow & Asset Vault Suite', () => {
  const dummyAsset = path.resolve(process.cwd(), '.hyperion', 'test_dummy_asset.txt');

  beforeEach(() => {
    fs.writeFileSync(dummyAsset, 'DUMMY ASSET CONTENT FOR VAULT TEST', 'utf8');
  });

  afterEach(() => {
    try { fs.unlinkSync(dummyAsset); } catch {}
  });

  it('should seed and retrieve essential mail templates', () => {
    const template = assetVaultManager.getMailTemplate('netlife_cancellation');
    expect(template).toBeDefined();
    expect(template?.to).toContain('netlife.net.ec');
    expect(template?.cc).toContain('EstevesRA@state.gov');
    expect(template?.subject).toContain('Cancelar servicio Netlife');
  });

  it('should save and list assets in the vault with metadata', () => {
    const asset = assetVaultManager.saveAsset(
      dummyAsset,
      'vouchers',
      'test_voucher.txt',
      ['test', 'voucher', 'aera'],
      { amount: 150.0 }
    );
    expect(asset.id).toBeDefined();
    expect(asset.category).toBe('vouchers');
    expect(fs.existsSync(asset.filePath)).toBe(true);

    const list = assetVaultManager.listAssets('vouchers');
    expect(list.some((a) => a.id === asset.id)).toBe(true);
  });

  it('should record workflow events and update daily digest', () => {
    const event = workflowArchiver.recordEvent({
      area: 'ERP_ODOO',
      action: 'reconcile_invoice',
      summary: 'Reconciled supplier invoice 1:1',
      outcome: 'SUCCESS',
      tokensSaved: 4200,
    });
    expect(event.id).toBeDefined();
    expect(event.outcome).toBe('SUCCESS');

    const recent = workflowArchiver.getRecentEvents(5);
    expect(recent.some((e) => e.id === event.id)).toBe(true);
  });

  it('should synchronize workflow documentation and journal', async () => {
    const syncRes = await workflowDocSync.syncWorkflowDocumentation();
    expect(syncRes.journalUpdated).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'configs', 'WORKFLOW_USER_JOURNAL.md'))).toBe(true);
  });

  it('should check AERA SYSTEM bridge and list monthly closing folders', () => {
    const cierres = aeraSystemBridge.listCierresMensuales();
    expect(Array.isArray(cierres)).toBe(true);
  });
});
