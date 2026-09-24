// Tool handlers: system. Generated from the former giant dispatch switches; edit freely.
import { masterOrchestrator } from '../../agents/chief/MasterOrchestrator.js';
import { chiefDesktopOfficer } from '../../agents/subchiefs/ChiefDesktopOfficer.js';
import { chiefEnterpriseOfficer } from '../../agents/subchiefs/ChiefEnterpriseOfficer.js';
import { chiefMobileOfficer } from '../../agents/subchiefs/ChiefMobileOfficer.js';
import { chiefWebOfficer } from '../../agents/subchiefs/ChiefWebOfficer.js';

import { config } from '../../core/Config.js';
import { conversationHistoryReader } from '../../core/ConversationHistoryReader.js';
import { crossSurfacePipeline } from '../../core/CrossSurfacePipeline.js';
import { DynamicPortManager, dynamicPortManager } from '../../core/DynamicPortManager.js';
import { environmentPresetManager } from '../../core/EnvironmentPresetManager.js';

import { playbookEngine } from '../../core/PlaybookEngine.js';

import { TokenEconomizer } from '../../core/TokenEconomizer.js';
import { orchestrator } from '../../core/TrinityOrchestrator.js';

import { runDoctorAudit } from '../../doctor.js';

import { getToolsCatalog } from '../McpMenuRegistry.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  hyperion_status: async (args: any, name: string) => {
    {
      const surfaces = await orchestrator.getFullTrinityStatus();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                engine: 'HYPERION-V5-TRINITY',
                version: '5.0.0',
                surfaces,
                // Every port, live from the allocator (never a static default),
                // so any AI can find each capability without guessing.
                ports: {
                  mode: dynamicPortManager.getMode(),
                  allocations: dynamicPortManager.getAllAllocations(),
                  adb_daemon: config.android.adb_port,
                },
                controlled_browser_profile:
                  (await import('../../browser/ChromeProfileManager.js')).chromeProfileManager.getSelected() ??
                  '(none: Hyperion never launches or changes your real browser; use omni_agent_profile for its own profiles)',
                buttons_count: playbookEngine.listButtons().length,
                timestamp: new Date().toISOString(),
              },
              null,
              2,
            ),
          },
        ],
      };
    }
  },

  hyperion_doctor: async (args: any, name: string) => {
    {
      const audit = await runDoctorAudit();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                audit_summary: 'HYPERION V5 ENVIRONMENT AUDIT',
                timestamp: new Date().toISOString(),
                results: audit,
              },
              null,
              2,
            ),
          },
        ],
      };
    }
  },

  omni_env_get: async (args: any, name: string) => {
    {
      const forceRefresh = Boolean(args?.refresh);
      const profile = await environmentPresetManager.getActiveProfile(forceRefresh);
      const markdown = await environmentPresetManager.getActiveProfileMarkdown();
      const fingerprint = environmentPresetManager.getHostFingerprint();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ fingerprint, profile, markdown }, null, 2),
          },
        ],
      };
    }
  },

  omni_env_save: async (args: any, name: string) => {
    {
      const presetName = (args?.name as string) || 'default_preset';
      const profile = await environmentPresetManager.getActiveProfile();
      const savedPath = environmentPresetManager.saveNamedPreset(presetName, profile);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, name: presetName, saved_path: savedPath }, null, 2),
          },
        ],
      };
    }
  },

  omni_env_list: async (args: any, name: string) => {
    {
      const presets = environmentPresetManager.listPresets();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ presets, count: presets.length }, null, 2),
          },
        ],
      };
    }
  },

  omni_suggest: async (args: any, name: string) => {
    {
      const { suggestTools } = await import('../ToolSuggester.js');
      const { playbookRuntime } = await import('../../engines/PlaybookRuntime.js');
      const known = playbookRuntime
        .listPlaybooks()
        .filter((p) => p.filePath !== 'builtin:memory')
        .map((p) => ({ name: p.name, description: p.description, surface: p.surface }));
      return { content: [{ type: 'text', text: JSON.stringify({ suggestions: suggestTools(String(args?.task || ''), 3, known) }) }] };
    }
  },

  omni_history_discover: async (args: any, name: string) => {
    {
      const sources = conversationHistoryReader.discoverSources();
      return { content: [{ type: 'text', text: JSON.stringify(sources, null, 2) }] };
    }
  },

  omni_history_list: async (args: any, name: string) => {
    {
      const limit = (args?.limit as number) || 20;
      const sessions = args?.source
        ? conversationHistoryReader.listSessions(args.source as any, limit)
        : (['claude_code', 'antigravity', 'cursor_cli', 'codex_cli', 'opencode_cli'] as const)
            .flatMap((src) => conversationHistoryReader.listSessions(src, limit))
            .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
            .slice(0, limit);
      return { content: [{ type: 'text', text: JSON.stringify({ sessions, count: sessions.length }, null, 2) }] };
    }
  },

  omni_history_read: async (args: any, name: string) => {
    {
      const ref = {
        source: args?.source as any,
        id: String(args?.file_path).split(/[\\/]/).pop() || '',
        filePath: args?.file_path as string,
        modifiedAt: '',
        sizeBytes: 0,
      };
      const messages = await conversationHistoryReader.readSession(ref);
      return { content: [{ type: 'text', text: JSON.stringify({ messages, count: messages.length }, null, 2) }] };
    }
  },

  omni_set_ports: async (args: any, name: string) => {
    {
      // Generic: any of the 11 surfaces can be set via `ports`, plus the
      // legacy shortcut args. Reports the LIVE allocation afterwards (this
      // used to echo the static config defaults, which never reflected the
      // real cascade).
      const overrides: Record<string, number> = { ...((args?.ports as Record<string, number>) || {}) };
      if (args?.chrome_port) overrides.chrome_cdp = args.chrome_port as number;
      if (args?.bridge_port) overrides.desktop_bridge = args.bridge_port as number;
      if (args?.ui_port) overrides.mission_control = args.ui_port as number;
      const valid = new Set<string>(DynamicPortManager.SURFACE_ORDER);
      const rejected = Object.keys(overrides).filter((k) => !valid.has(k));
      for (const [surface, port] of Object.entries(overrides)) {
        if (valid.has(surface)) dynamicPortManager.setCustomPort(surface as any, Number(port));
      }
      if (args?.android_target) config.android.wireless_fallback = args.android_target as string;

      const activeProfile = await environmentPresetManager.getActiveProfile();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: rejected.length === 0,
                rejected_surfaces: rejected,
                valid_surfaces: DynamicPortManager.SURFACE_ORDER,
                mode: dynamicPortManager.getMode(),
                active_ports: dynamicPortManager.getAllAllocations(),
                adb_daemon: config.android.adb_port,
                profile_status: activeProfile.ports,
              },
              null,
              2,
            ),
          },
        ],
      };
    }
  },

  omni_compress_state: async (args: any, name: string) => {
    {
      const rawEls = (args?.elements as any[]) || [];
      const compressed = TokenEconomizer.compressElements(rawEls);
      return { content: [{ type: 'text', text: JSON.stringify(compressed, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  omni_pilot_start: async (args: any, name: string) => {
    {
      const { missionControlServer } = await import('../../ui/MissionControlServer.js');
      const port = await missionControlServer.start(args.port);
      return { success: true, url: `http://localhost:${port}`, port };
    }
  },

  omni_pilot_status: async (args: any, name: string) => {
    {
      const { missionControlServer } = await import('../../ui/MissionControlServer.js');
      return {
        running: missionControlServer.isServerRunning(),
        port: missionControlServer.getActivePort(),
        url: missionControlServer.isServerRunning() ? `http://localhost:${missionControlServer.getActivePort()}` : null,
      };
    }
  },

  omni_pilot_stop: async (args: any, name: string) => {
    {
      const { missionControlServer } = await import('../../ui/MissionControlServer.js');
      await missionControlServer.stop();
      return { success: true, stopped: true };
    }
  },

  omni_transfer_file: async (args: any, name: string) => {
    {
      const { crossSurfacePipeline } = await import('../../core/CrossSurfacePipeline.js');
      return crossSurfacePipeline.transferFile(args.direction, args.source_path, args.dest_path);
    }
  },

  omni_compress_state: async (args: any, name: string) => {
    {
      const { TokenEconomizer } = await import('../../core/TokenEconomizer.js');
      return TokenEconomizer.compressElements(args.elements);
    }
  },

  omni_credential_set: async (args: any, name: string) => {
    {
      const { dynamicCredentialManager } = await import('../../core/DynamicCredentialManager.js');
      dynamicCredentialManager.setCredential(args.service, args.key, args.value, args.persist !== false, args.description);
      return { success: true, service: args.service, key: args.key, masked: dynamicCredentialManager.maskValue(args.value) };
    }
  },

  omni_credential_get: async (args: any, name: string) => {
    {
      const { dynamicCredentialManager } = await import('../../core/DynamicCredentialManager.js');
      const val = dynamicCredentialManager.getCredential(args.service, args.key);
      if (args.raw === true) {
        return { success: Boolean(val), value: val };
      }
      return { success: Boolean(val), masked: val ? dynamicCredentialManager.maskValue(val) : null };
    }
  },

  omni_credential_list: async (args: any, name: string) => {
    {
      const { dynamicCredentialManager } = await import('../../core/DynamicCredentialManager.js');
      return { credentials: dynamicCredentialManager.listMaskedCredentials() };
    }
  },

  omni_orchestrate_goal: async (args: any, name: string) => {
    return masterOrchestrator.orchestrateGoal({ goal: args.goal, context: args.context });
  },

  omni_subchief_invoke: async (args: any, name: string) => {
    {
      const { domain, directive } = args;
      if (domain === 'web') return chiefWebOfficer.executeDirective(directive);
      if (domain === 'desktop') return chiefDesktopOfficer.executeDirective(directive);
      if (domain === 'mobile') return chiefMobileOfficer.executeDirective(directive);
      if (domain === 'enterprise') return chiefEnterpriseOfficer.executeDirective(directive);
      throw new Error(`Unknown subchief domain: ${domain}`);
    }
  },

  omni_tools_catalog: async (args: any, name: string) => {
    return getToolsCatalog(args?.domain, args?.query, args?.include_schemas);
  },
};
