#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { logger } from './core/Logger.js';
import { orchestrator } from './core/TrinityOrchestrator.js';
import { playbookEngine } from './core/PlaybookEngine.js';
import { TokenEconomizer } from './core/TokenEconomizer.js';
import { environmentPresetManager } from './core/EnvironmentPresetManager.js';
import { dynamicPortManager } from './core/DynamicPortManager.js';
import { runDoctorAudit } from './doctor.js';

const isMcpMode = process.argv.includes('--mcp') || !process.stdin.isTTY;
if (isMcpMode) {
  logger.enableStdioProtection(true);
}

const server = new Server(
  {
    name: 'hyperion-v5',
    version: '5.0.0',
  },
  {
    capabilities: {
      tools: {},
      prompts: {},
    },
  }
);

// Register MCP Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'hyperion_status',
        description: 'Get live connection health and status of Chrome CDP, Win32 Desktop Bridge, and Android Mobile (Trinity Engine).',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'hyperion_doctor',
        description: 'Audits all system dependencies (Node packages, Python packages, ADB platform-tools, Playwright, live ports) and returns actionable fix instructions.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'omni_env_get',
        description: 'Retrieves the complete preconfigured host environment profile (OS, resolution, DPI, virtual desktops, active ports, Python venv, and markdown representation).',
        inputSchema: {
          type: 'object',
          properties: {
            refresh: { type: 'boolean', description: 'Force a live hardware/network re-probe' },
          },
        },
      },
      {
        name: 'omni_env_save',
        description: 'Saves the active environment profile as a named preset (e.g., "office_erick_pc") for fast auto-recall.',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Name identifier for the preset' },
          },
          required: ['name'],
        },
      },
      {
        name: 'omni_env_list',
        description: 'Lists all available saved host environment presets in .hyperion/learned_skills/environments/.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'omni_button_press',
        description: 'Push-Button Automation ("Como aplastar botones"). Executes a pre-compiled, deterministic macro with zero exploratory tokens and sub-250ms latency.',
        inputSchema: {
          type: 'object',
          properties: {
            button: {
              type: 'string',
              description: 'Name of the tactical button (e.g., "system:ping", "desktop:info")',
            },
            params: {
              type: 'object',
              description: 'Optional parameters for the macro',
            },
          },
          required: ['button'],
        },
      },
      {
        name: 'omni_button_list',
        description: 'Lists all available tactical buttons in the Playbook Engine palette.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'omni_set_ports',
        description: 'Dynamically configure and hot-reconnect ports for Chrome CDP, Win32 Desktop Bridge, Android ADB, or Mission Control UI without restarting, syncing live to host profile.',
        inputSchema: {
          type: 'object',
          properties: {
            chrome_port: { type: 'number', description: 'Port for Chrome CDP (e.g., 9222, 9223, 9225)' },
            bridge_port: { type: 'number', description: 'Port for Win32 Desktop Bridge (e.g., 9000, 9001)' },
            android_target: { type: 'string', description: 'ADB port or wireless target (e.g., "192.168.137.175:41443")' },
            ui_port: { type: 'number', description: 'Port for Mission Control Web UI (e.g., 9100)' },
          },
        },
      },
      {
        name: 'omni_compress_state',
        description: 'Compresses bloated DOM element arrays down to a semantic, minimal representation saving 90%+ of LLM context tokens.',
        inputSchema: {
          type: 'object',
          properties: {
            elements: {
              type: 'array',
              description: 'Raw array of DOM elements to compress',
              items: { type: 'object' },
            },
          },
          required: ['elements'],
        },
      },
    ],
  };
});

// Handle Tool Calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'hyperion_status': {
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
                  buttons_count: playbookEngine.listButtons().length,
                  timestamp: new Date().toISOString(),
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'hyperion_doctor': {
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
                  setup_guide: 'Refer to SETUP_AND_DEPENDENCIES.md or run setup.bat / setup.sh',
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'omni_env_get': {
        const forceRefresh = Boolean(args?.refresh);
        const profile = await environmentPresetManager.getActiveProfile(forceRefresh);
        const markdown = await environmentPresetManager.getActiveProfileMarkdown();
        const fingerprint = environmentPresetManager.getHostFingerprint();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  fingerprint,
                  profile,
                  markdown,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'omni_env_save': {
        const presetName = (args?.name as string) || 'default_preset';
        const profile = await environmentPresetManager.getActiveProfile();
        const savedPath = environmentPresetManager.saveNamedPreset(presetName, profile);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  success: true,
                  name: presetName,
                  saved_path: savedPath,
                  message: `Preset "${presetName}" saved successfully.`,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'omni_env_list': {
        const presets = environmentPresetManager.listPresets();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  presets,
                  count: presets.length,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'omni_button_press': {
        const buttonName = (args?.button as string) || '';
        const params = (args?.params as Record<string, any>) || {};
        const result = await playbookEngine.pressButton(buttonName, params);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case 'omni_button_list': {
        const buttons = playbookEngine.listButtons();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ available_buttons: buttons }, null, 2),
            },
          ],
        };
      }

      case 'omni_set_ports': {
        const { config } = await import('./core/Config.js');
        if (args?.chrome_port) {
          await dynamicPortManager.setCustomPort('chrome_cdp', args.chrome_port as number);
        }
        if (args?.bridge_port) {
          await dynamicPortManager.setCustomPort('desktop_bridge', args.bridge_port as number);
        }
        if (args?.ui_port) {
          await dynamicPortManager.setCustomPort('mission_control', args.ui_port as number);
        }
        if (args?.android_target) {
          config.android.wireless_fallback = args.android_target as string;
        }

        const activeProfile = await environmentPresetManager.getActiveProfile();

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  success: true,
                  message: 'Ports successfully updated in dynamic memory & host profile',
                  active_ports: {
                    chrome_cdp: config.ports.chrome_cdp_primary,
                    desktop_bridge: config.ports.desktop_bridge_primary,
                    android_target: config.android.wireless_fallback,
                    mission_control: config.ports.mission_control_primary,
                  },
                  profile_status: activeProfile.ports,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case 'omni_compress_state': {
        const rawEls = (args?.elements as any[]) || [];
        const compressed = TokenEconomizer.compressElements(rawEls);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(compressed, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err: any) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Error executing ${name}: ${err.message}`,
        },
      ],
    };
  }
});

// Prompts for AI Onboarding
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: 'hyperion_guide',
        description: 'Master guidelines and live preconfigured host environment profile for AI coding agents connecting to Hyperion V5.',
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name === 'hyperion_guide') {
    const liveProfileMd = await environmentPresetManager.getActiveProfileMarkdown();

    const masterPromptText = `${liveProfileMd}

---

# ⚡ HYPERION V5: REGLAS MAESTRAS Y OPERACIÓN PUSH-BUTTON

1. 🎛️ PUERTOS 100% DINÁMICOS — EL USUARIO ELIGE EN LA UI CON QUÉ PUERTO SE CONECTA CADA HERRAMIENTA:
   - En Hyperion V5 NINGÚN puerto es estático ni asumido por defecto.
   - El usuario abre la UI de Mission Control y en los campos interactivos introduce y elige el puerto para cada herramienta:
     * Puerto de Google Chrome CDP (Navegador)
     * Puerto del Puente de Escritorio Windows Win32
     * Host/Puerto de Android Móvil ADB (USB o Wireless Debugging)
     * Puerto de la interfaz Web / Mission Control
   - La IA NUNCA debe asumir puertos fijos (como 9222 o 9000). SIEMPRE debe consultar 'hyperion_status' para leer los puertos activos elegidos por el usuario, o utilizar 'omni_set_ports' para adaptarse si el usuario le indica un puerto específico en el chat.

2. 🔘 FILOSOFÍA PUSH-BUTTON ("COMO APLASTAR BOTONES"):
   - Ejecuta tareas recurrentes con 'omni_button_press' para ahorrar 99% de tokens de contexto.
   - Si una tarea no tiene botón, explórala una sola vez; Hyperion la compilará en un playbook reutilizable para todas las IAs.

3. 📦 DEPENDENCIAS Y REPARACIÓN CON 'hyperion_doctor':
   - Hyperion requiere librerías Node.js (@modelcontextprotocol/sdk, playwright, ws, sharp, etc.) y Python (pywin32, pyautogui, mss, opencv, adbutils, uiautomator2).
   - Ante cualquier falla o al iniciar en una nueva máquina, ejecuta la herramienta MCP 'hyperion_doctor'. Te listará el estado exacto y los comandos de instalación requeridos (ver SETUP_AND_DEPENDENCIES.md).

4. 🛑 LEYES DE SEGURIDAD:
   - JAMÁS ejecutes 'taskkill /f /im chrome.exe'.
   - Respeta los escritorios virtuales de Windows (ventanas con coordenadas -32000 o DWMWA_CLOAKED están vivas en el otro escritorio virtual; usa 'omni_switch_desktop').
   - Mantén stdout reservado 100% para JSON-RPC 2.0 en Stdio.`;

    return {
      description: 'Master guidelines and live host preconfiguration profile for Hyperion V5',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: masterPromptText,
          },
        },
      ],
    };
  }
  throw new Error(`Unknown prompt: ${request.params.name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('CORE', 'Hyperion V5 MCP Server successfully connected via Stdio transport.');
}

main().catch((err) => {
  logger.error('CORE', 'Fatal error starting Hyperion V5 MCP server', err);
  process.exit(1);
});
