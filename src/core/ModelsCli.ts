import { modelProviderManager, ProviderId } from './ModelProviderManager.js';
import { dynamicCredentialManager } from './DynamicCredentialManager.js';

/**
 * Standalone `hyperion-v5 --models <subcommand>` administrative CLI.
 * Mirrors the existing `--doctor` convention: everything is printed via
 * console.error (Stdio Purity — stdout stays reserved for JSON-RPC even
 * outside --mcp mode) and the process exits when done.
 */
export async function runModelsCli(args: string[]): Promise<void> {
  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case 'list':
    case undefined: {
      const active = modelProviderManager.getActiveSelection();
      console.error('🧠 Hyperion V5 — Model Providers\n');
      for (const info of modelProviderManager.listProviders()) {
        const isActive = active?.provider === info.provider;
        const statusTag = info.requiresApiKey ? (info.configured ? '[key set]' : '[no key]') : '[no key needed]';
        console.error(`${isActive ? '➤' : ' '} ${info.provider.padEnd(10)} ${info.label.padEnd(24)} ${statusTag}`);
        console.error(`    suggested models: ${info.suggestedModels.join(', ')} (any model id string is accepted)`);
      }
      console.error(active ? `\nActive: ${active.provider}:${active.model}` : '\nNo active model set yet. Use: hyperion-v5 --models use <provider> <model>');
      break;
    }

    case 'use': {
      const [provider, model] = rest;
      if (!provider || !model) {
        console.error('Usage: hyperion-v5 --models use <provider> <model>');
        process.exitCode = 1;
        break;
      }
      try {
        const selection = modelProviderManager.setActiveSelection(provider as ProviderId, model);
        console.error(`Active model set to ${selection.provider}:${selection.model}`);
      } catch (err: any) {
        console.error(`Error: ${err.message}`);
        process.exitCode = 1;
      }
      break;
    }

    case 'status': {
      const active = modelProviderManager.getActiveSelection();
      console.error(active ? JSON.stringify(active, null, 2) : 'No active model set.');
      break;
    }

    case 'set-key': {
      const [provider, value] = rest;
      if (!provider || !value) {
        console.error('Usage: hyperion-v5 --models set-key <provider> <api-key>');
        process.exitCode = 1;
        break;
      }
      if (!modelProviderManager.isKnownProvider(provider)) {
        console.error(`Unknown provider "${provider}".`);
        process.exitCode = 1;
        break;
      }
      dynamicCredentialManager.setCredential(provider, 'apikey', value, true, `${provider} API key (set via --models set-key)`);
      console.error(`Stored API key for "${provider}" in the encrypted vault (${dynamicCredentialManager.maskValue(value)}).`);
      break;
    }

    case 'set-url': {
      const [provider, value] = rest;
      if (!provider || !value) {
        console.error('Usage: hyperion-v5 --models set-url <provider> <base-url>');
        process.exitCode = 1;
        break;
      }
      if (!modelProviderManager.isKnownProvider(provider)) {
        console.error(`Unknown provider "${provider}".`);
        process.exitCode = 1;
        break;
      }
      dynamicCredentialManager.setCredential(provider, 'baseurl', value, true, `${provider} base URL (set via --models set-url)`);
      console.error(`Stored base URL for "${provider}": ${value}`);
      break;
    }

    case 'test': {
      const [providerArg, modelArg] = rest;
      const active = modelProviderManager.getActiveSelection();
      const provider = (providerArg as ProviderId) || active?.provider;
      if (!provider) {
        console.error('No provider given and no active model set. Usage: hyperion-v5 --models test [provider] [model]');
        process.exitCode = 1;
        break;
      }
      if (!modelProviderManager.isKnownProvider(provider)) {
        console.error(`Unknown provider "${provider}".`);
        process.exitCode = 1;
        break;
      }
      const model = modelArg || (provider === active?.provider ? active?.model : undefined);
      console.error(`Testing ${provider}${model ? ':' + model : ''} ...`);
      const result = await modelProviderManager.testConnection(provider, model);
      if (result.success) {
        console.error(`OK — ${result.provider}:${result.model} responded.`);
      } else {
        console.error(`FAILED — ${result.provider}:${result.model}: ${result.error}`);
        process.exitCode = 1;
      }
      break;
    }

    default: {
      console.error(`Unknown subcommand "${subcommand}".`);
      console.error('Available: list, use <provider> <model>, status, set-key <provider> <key>, set-url <provider> <url>, test [provider] [model]');
      process.exitCode = 1;
    }
  }

  process.exit(process.exitCode ?? 0);
}
