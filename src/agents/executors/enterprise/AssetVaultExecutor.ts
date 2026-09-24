/**
 * 🔒 AssetVaultExecutor.ts
 * ============================================================================
 * Enterprise Executor (Level 3 Tactical Layer).
 * AES-256 encrypted asset vault, workflow journal, and document synchronization.
 * Implements ITacticalExecutor with AgentBlackboard integration.
 * ============================================================================
 */

import { ITacticalExecutor, ExecutionContext, ExecutionOutput } from '../../types/AgentTypes.js';
import { assetVaultManager, VaultAsset } from '../../../workflow/AssetVaultManager.js';
import { getPluginService } from '../../../core/PluginLoader.js';
import { agentBlackboard } from '../../core/AgentBlackboard.js';
import { logger } from '../../../core/Logger.js';

export class AssetVaultExecutor implements ITacticalExecutor {
  public readonly id = 'AssetVaultExecutor';
  public readonly domain = 'enterprise' as const;
  public readonly description = 'Manages AES-256 encrypted storage, voucher archiving, and workflow documentation sync';
  public readonly capabilities = ['save_asset', 'list_assets', 'sync_docs'];

  public async execute(context: ExecutionContext): Promise<ExecutionOutput> {
    const start = performance.now();
    try {
      const { action, params, traceId } = context;

      if (action === 'save_asset') {
        const sourcePath = params.sourcePath || params.path || agentBlackboard.get('last_voucher_path');
        if (!sourcePath) {
          return {
            success: false,
            error: 'sourcePath is required to save asset to vault',
            durationMs: Math.round(performance.now() - start),
          };
        }
        const category = params.category || 'vouchers';
        const tags = params.tags || [];
        const asset = await this.saveAsset(sourcePath, category, tags);

        // Store reference in shared blackboard
        agentBlackboard.set('last_vault_asset_id', asset.id, traceId, 'enterprise');
        agentBlackboard.setArtifactRef('vault', asset.name, asset.filePath, traceId);

        return {
          success: true,
          data: asset,
          artifacts: [asset.filePath],
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'list_assets') {
        const assets = await this.listAssets(params.category, params.tag);
        return {
          success: true,
          data: { assets, count: assets.length },
          durationMs: Math.round(performance.now() - start),
        };
      }

      if (action === 'sync_docs') {
        const ok = await this.syncWorkflowDocs();
        return {
          success: ok,
          data: { synced: ok },
          durationMs: Math.round(performance.now() - start),
        };
      }

      return {
        success: false,
        error: `Unknown action [${action}] for AssetVaultExecutor`,
        durationMs: Math.round(performance.now() - start),
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async validate(context: ExecutionContext): Promise<boolean> {
    if (context.action === 'save_asset') {
      const path = context.params?.sourcePath || context.params?.path || agentBlackboard.get('last_voucher_path');
      return Boolean(path);
    }
    return true;
  }

  // Domain-specific convenience methods
  public async saveAsset(
    sourcePath: string,
    category: 'mails' | 'images' | 'vouchers' | 'templates' | 'docs' | 'other',
    tags: string[] = []
  ): Promise<VaultAsset> {
    logger.info('EXECUTOR:VAULT', `Saving asset to vault [${category}]: ${sourcePath}`);
    return assetVaultManager.saveAsset(sourcePath, category, undefined, tags);
  }

  public async listAssets(category?: string, tag?: string): Promise<VaultAsset[]> {
    return assetVaultManager.listAssets(category as any, tag);
  }

  public async syncWorkflowDocs(): Promise<boolean> {
    logger.info('EXECUTOR:VAULT', 'Synchronizing workflow journal into Master Prompt');
    const sync = await getPluginService('workflowDocSync');
    if (!sync) return false; // no plugin provides the documentation sync in this build
    const res = await sync.syncWorkflowDocumentation();
    return res.journalUpdated;
  }
}

export const assetVaultExecutor = new AssetVaultExecutor();
