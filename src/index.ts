#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from './core/Logger.js';
import { orchestrator } from './core/TrinityOrchestrator.js';
import { playbookEngine } from './core/PlaybookEngine.js';
import { TokenEconomizer } from './core/TokenEconomizer.js';
import { environmentPresetManager } from './core/EnvironmentPresetManager.js';
import { dynamicPortManager } from './core/DynamicPortManager.js';
import { terminalEngine } from './terminal/TerminalEngine.js';
import { processManager } from './terminal/ProcessManager.js';
import { manusOverlayEngine } from './overlay/ManusOverlayEngine.js';
import { antiSelfDeception } from './overlay/AntiSelfDeception.js';
import { cdpSuperpowers } from './browser/CdpSuperpowers.js';
import { win32Superpowers } from './desktop/Win32Superpowers.js';
import { artemisSuperpowers } from './mobile/ArtemisSuperpowers.js';
import { runDoctorAudit } from './doctor.js';
import { PHASE4_TOOLS, handlePhase4ToolCall } from './mcp/McpToolRegistry.js';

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
      // --- CORE & SYSTEM ---
      {
        name: 'hyperion_status',
        description: 'Get live connection health and status of Chrome CDP, Win32 Desktop Bridge, and Android Mobile (Trinity Engine).',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'hyperion_doctor',
        description: 'Audits all system dependencies (Node packages, Python packages, ADB platform-tools, Playwright, live ports) and returns actionable fix instructions.',
        inputSchema: { type: 'object', properties: {} },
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
        inputSchema: { type: 'object', properties: {} },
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

      // --- SUPERPODERES DE TERMINAL ---
      {
        name: 'omni_terminal_exec',
        description: 'Executes a command synchronously or asynchronously with custom shell (PowerShell, CMD, Bash), timeout, and cwd.',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'Command string to execute' },
            cwd: { type: 'string', description: 'Working directory path' },
            timeout_ms: { type: 'number', description: 'Timeout in milliseconds (default 30000)' },
            shell: { type: 'string', enum: ['powershell', 'cmd', 'bash', 'default'] },
          },
          required: ['command'],
        },
      },
      {
        name: 'omni_terminal_spawn',
        description: 'Spawns a long-running background process (daemon, dev server, watcher) and returns a managed task ID.',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'Command to run in background' },
            cwd: { type: 'string', description: 'Working directory' },
          },
          required: ['command'],
        },
      },
      {
        name: 'omni_terminal_input',
        description: 'Sends input text to the standard input (stdin) of a running background process.',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: { type: 'string', description: 'The managed task ID' },
            input: { type: 'string', description: 'Input text to send' },
          },
          required: ['task_id', 'input'],
        },
      },
      {
        name: 'omni_terminal_status',
        description: 'Checks status, uptime, PID, and exitCode of a background task or lists all tasks.',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: { type: 'string', description: 'Optional task ID to inspect (if omitted, lists all)' },
          },
        },
      },
      {
        name: 'omni_terminal_logs',
        description: 'Retrieves the last N lines of stdout and stderr from a background process.',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: { type: 'string', description: 'The task ID' },
            lines: { type: 'number', description: 'Number of recent lines to retrieve (default 50)' },
          },
          required: ['task_id'],
        },
      },
      {
        name: 'omni_terminal_kill',
        description: 'Terminates a background process and its entire child process tree cleanly without leaving orphan zombies.',
        inputSchema: {
          type: 'object',
          properties: {
            task_id: { type: 'string', description: 'The task ID to kill' },
          },
          required: ['task_id'],
        },
      },

      // --- SUPERPODERES DE CHROME DEV (CDP V2) & CAPA MANUS ---
      {
        name: 'omni_overlay_inject',
        description: 'Injects the reactive Capa Manus V5 into the active Chrome tab, rendering 10-color semantic badges [1..N].',
        inputSchema: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'Optional Chrome CDP port override' },
          },
        },
      },
      {
        name: 'omni_overlay_get',
        description: 'Retrieves all currently active Manus badges with their tag, role, text, physical pixels, and normalized (0..1) coordinates.',
        inputSchema: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'Optional Chrome CDP port override' },
          },
        },
      },
      {
        name: 'omni_overlay_clear',
        description: 'Destroys and clears the Capa Manus overlay completely from the active browser tab.',
        inputSchema: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'Optional Chrome CDP port override' },
          },
        },
      },
      {
        name: 'omni_verify_mutation',
        description: 'Anti-Self-Deception Verifier: Compares Pre and Post action UI states to ensure real DOM, URL, or visual mutation occurred.',
        inputSchema: {
          type: 'object',
          properties: {
            pre_state: { type: 'object', description: 'Pre-action snapshot created by createSnapshot' },
            post_state: { type: 'object', description: 'Post-action snapshot' },
          },
          required: ['pre_state', 'post_state'],
        },
      },
      {
        name: 'omni_chrome_storage_get',
        description: 'Retrieves all cookies and LocalStorage key-value pairs from the active Chrome session.',
        inputSchema: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'Optional Chrome CDP port override' },
          },
        },
      },
      {
        name: 'omni_chrome_storage_set',
        description: 'Sets a cookie in the active Chrome session.',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            value: { type: 'string' },
            domain: { type: 'string' },
            path: { type: 'string', description: 'Path (default "/")' },
            port: { type: 'number' },
          },
          required: ['name', 'value', 'domain'],
        },
      },

      // --- SUPERPODERES DE WINDOWS (WIN32 BRIDGE P9000) ---
      {
        name: 'omni_windows_list',
        description: 'Lists all open desktop windows with HWND, titles, bounds, PID, and virtual desktop cloaked status (Regla 18).',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'omni_windows_focus',
        description: 'Brings a native Windows window to the foreground and focuses it by HWND.',
        inputSchema: {
          type: 'object',
          properties: {
            hwnd: { type: 'number', description: 'Window handle HWND' },
          },
          required: ['hwnd'],
        },
      },
      {
        name: 'omni_windows_click',
        description: 'Simulates a physical mouse click at (X, Y) physical coordinates with DPI awareness.',
        inputSchema: {
          type: 'object',
          properties: {
            x: { type: 'number', description: 'X coordinate' },
            y: { type: 'number', description: 'Y coordinate' },
            button: { type: 'string', enum: ['left', 'right', 'middle'] },
          },
          required: ['x', 'y'],
        },
      },
      {
        name: 'omni_windows_press',
        description: 'Sends hardware scancodes via SendInput for direct physical keyboard input (DirectInput compatible for games & native apps).',
        inputSchema: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'Key name (e.g., "Enter", "Space", "F5", "a")' },
            modifiers: { type: 'array', items: { type: 'string' }, description: 'Modifier keys (e.g., ["ctrl", "alt"])' },
          },
          required: ['key'],
        },
      },
      {
        name: 'omni_windows_clipboard',
        description: 'Reads or writes atomic text from/to the Windows clipboard.',
        inputSchema: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'If provided, writes this text to clipboard; if omitted, reads clipboard' },
          },
        },
      },
      {
        name: 'omni_switch_desktop',
        description: 'Cleanly switches between Windows Virtual Desktops (Regla 18 compliant) without killing apps.',
        inputSchema: {
          type: 'object',
          properties: {
            desktop_id: { type: 'number', description: 'Desktop index (e.g., 0, 1)' },
          },
          required: ['desktop_id'],
        },
      },

      // --- SUPERPODERES DE ARTEMIS (ANDROID MOBILE) ---
      {
        name: 'omni_mobile_dump_ui',
        description: 'Dumps the complete UIAutomator2 XML hierarchy of the connected Android device and calculates element bounds.',
        inputSchema: {
          type: 'object',
          properties: {
            target: { type: 'string', description: 'Optional device serial or wireless target' },
          },
        },
      },
      {
        name: 'omni_mobile_click',
        description: 'Taps an Android element using Dynamic-First (resource-id / text) with coordinate fallback.',
        inputSchema: {
          type: 'object',
          properties: {
            resource_id: { type: 'string', description: 'Target resource ID' },
            text: { type: 'string', description: 'Target button text' },
            x: { type: 'number', description: 'Fallback X coordinate' },
            y: { type: 'number', description: 'Fallback Y coordinate' },
            target: { type: 'string', description: 'Optional device serial' },
          },
        },
      },
      {
        name: 'omni_mobile_pull_file',
        description: 'Directly extracts a file from Android storage (/sdcard/...) to host PC, bypassing app sandbox limits.',
        inputSchema: {
          type: 'object',
          properties: {
            device_path: { type: 'string', description: 'Path on Android (e.g., "/sdcard/Download/receipt.pdf")' },
            local_path: { type: 'string', description: 'Local path on host PC' },
            target: { type: 'string', description: 'Optional device serial' },
          },
          required: ['device_path', 'local_path'],
        },
      },
      {
        name: 'omni_mobile_get_otp',
        description: 'Extracts the most recent 2FA / SMS verification code received on the Android device from system notifications.',
        inputSchema: {
          type: 'object',
          properties: {
            target: { type: 'string', description: 'Optional device serial' },
          },
        },
      },

      // --- PUSH-BUTTON AUTOMATION & TOKEN ECONOMY ---
      {
        name: 'omni_button_press',
        description: 'Push-Button Automation ("Como aplastar botones"). Executes a pre-compiled, deterministic macro with zero exploratory tokens and sub-250ms latency.',
        inputSchema: {
          type: 'object',
          properties: {
            button: { type: 'string', description: 'Name of the tactical button' },
            params: { type: 'object', description: 'Optional parameters' },
          },
          required: ['button'],
        },
      },
      {
        name: 'omni_button_list',
        description: 'Lists all available tactical buttons in the Playbook Engine palette.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'omni_compress_state',
        description: 'Compresses bloated DOM element arrays down to a semantic, minimal representation saving 90%+ of LLM context tokens.',
        inputSchema: {
          type: 'object',
          properties: {
            elements: { type: 'array', items: { type: 'object' } },
          },
          required: ['elements'],
        },
      },
      ...PHASE4_TOOLS,
    ],
  };
});

// Handle Tool Calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // --- CORE & SYSTEM ---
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
              text: JSON.stringify({ fingerprint, profile, markdown }, null, 2),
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
              text: JSON.stringify({ success: true, name: presetName, saved_path: savedPath }, null, 2),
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
              text: JSON.stringify({ presets, count: presets.length }, null, 2),
            },
          ],
        };
      }

      case 'omni_set_ports': {
        const { config } = await import('./core/Config.js');
        if (args?.chrome_port) await dynamicPortManager.setCustomPort('chrome_cdp', args.chrome_port as number);
        if (args?.bridge_port) await dynamicPortManager.setCustomPort('desktop_bridge', args.bridge_port as number);
        if (args?.ui_port) await dynamicPortManager.setCustomPort('mission_control', args.ui_port as number);
        if (args?.android_target) config.android.wireless_fallback = args.android_target as string;

        const activeProfile = await environmentPresetManager.getActiveProfile();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ success: true, active_ports: config.ports, profile_status: activeProfile.ports }, null, 2),
            },
          ],
        };
      }

      // --- SUPERPODERES DE TERMINAL ---
      case 'omni_terminal_exec': {
        const cmd = args?.command as string;
        const res = await terminalEngine.execCommand(cmd, {
          cwd: args?.cwd as string,
          timeoutMs: args?.timeout_ms as number,
          shell: args?.shell as any,
        });
        return {
          content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
        };
      }

      case 'omni_terminal_spawn': {
        const cmd = args?.command as string;
        const taskId = processManager.spawnProcess(cmd, { cwd: args?.cwd as string });
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: true, task_id: taskId, command: cmd }, null, 2) }],
        };
      }

      case 'omni_terminal_input': {
        const ok = processManager.sendInput(args?.task_id as string, args?.input as string);
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }],
        };
      }

      case 'omni_terminal_status': {
        if (args?.task_id) {
          const status = processManager.getStatus(args.task_id as string);
          return { content: [{ type: 'text', text: JSON.stringify(status, null, 2) }] };
        }
        const all = processManager.listProcesses();
        return { content: [{ type: 'text', text: JSON.stringify({ processes: all }, null, 2) }] };
      }

      case 'omni_terminal_logs': {
        const logs = processManager.getLogs(args?.task_id as string, (args?.lines as number) || 50);
        return { content: [{ type: 'text', text: JSON.stringify({ logs, count: logs.length }, null, 2) }] };
      }

      case 'omni_terminal_kill': {
        const ok = processManager.killProcessTree(args?.task_id as string);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, task_id: args?.task_id }, null, 2) }] };
      }

      // --- SUPERPODERES DE CHROME DEV ---
      case 'omni_overlay_inject': {
        const res = await manusOverlayEngine.injectOverlay(args?.port as number);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      }

      case 'omni_overlay_get': {
        const res = await manusOverlayEngine.getBadgedElements(args?.port as number);
        return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
      }

      case 'omni_overlay_clear': {
        const res = await manusOverlayEngine.clearOverlay(args?.port as number);
        return { content: [{ type: 'text', text: JSON.stringify({ success: res }, null, 2) }] };
      }

      case 'omni_verify_mutation': {
        const verdict = antiSelfDeception.evaluateMutation(args?.pre_state as any, args?.post_state as any);
        return { content: [{ type: 'text', text: JSON.stringify(verdict, null, 2) }] };
      }

      case 'omni_chrome_storage_get': {
        const cookies = await cdpSuperpowers.getCookies(undefined, args?.port as number);
        const localStorage = await cdpSuperpowers.getLocalStorage(args?.port as number);
        return { content: [{ type: 'text', text: JSON.stringify({ cookies, localStorage }, null, 2) }] };
      }

      case 'omni_chrome_storage_set': {
        const ok = await cdpSuperpowers.setCookie(
          args?.name as string,
          args?.value as string,
          args?.domain as string,
          args?.path as string,
          args?.port as number
        );
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
      }

      // --- SUPERPODERES DE WINDOWS ---
      case 'omni_windows_list': {
        const windows = await win32Superpowers.listWindows();
        return { content: [{ type: 'text', text: JSON.stringify({ windows, count: windows.length }, null, 2) }] };
      }

      case 'omni_windows_focus': {
        const ok = await win32Superpowers.focusWindow(args?.hwnd as number);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, hwnd: args?.hwnd }, null, 2) }] };
      }

      case 'omni_windows_click': {
        const ok = await win32Superpowers.click(args?.x as number, args?.y as number, args?.button as string);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, x: args?.x, y: args?.y }, null, 2) }] };
      }

      case 'omni_windows_press': {
        const ok = await win32Superpowers.sendHardwareScancode(args?.key as string, args?.modifiers as string[]);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, key: args?.key }, null, 2) }] };
      }

      case 'omni_windows_clipboard': {
        if (args?.text !== undefined) {
          const ok = await win32Superpowers.setClipboard(args.text as string);
          return { content: [{ type: 'text', text: JSON.stringify({ success: ok, action: 'set' }, null, 2) }] };
        }
        const text = await win32Superpowers.getClipboard();
        return { content: [{ type: 'text', text: JSON.stringify({ text, action: 'get' }, null, 2) }] };
      }

      case 'omni_switch_desktop': {
        const ok = await win32Superpowers.switchDesktop(args?.desktop_id as number);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, desktop_id: args?.desktop_id }, null, 2) }] };
      }

      // --- SUPERPODERES DE ARTEMIS ---
      case 'omni_mobile_dump_ui': {
        const elements = await artemisSuperpowers.dumpUiHierarchy(args?.target as string);
        return { content: [{ type: 'text', text: JSON.stringify({ elements, count: elements.length }, null, 2) }] };
      }

      case 'omni_mobile_click': {
        const ok = await artemisSuperpowers.click(
          {
            resourceId: args?.resource_id as string,
            text: args?.text as string,
            coordinates: args?.x && args?.y ? { x: args.x as number, y: args.y as number } : undefined,
          },
          args?.target as string
        );
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
      }

      case 'omni_mobile_pull_file': {
        const ok = await artemisSuperpowers.pullFile(args?.device_path as string, args?.local_path as string, args?.target as string);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
      }

      case 'omni_mobile_get_otp': {
        const otp = await artemisSuperpowers.readRecentSmsOtp(args?.target as string);
        return { content: [{ type: 'text', text: JSON.stringify({ otp }, null, 2) }] };
      }

      // --- PUSH-BUTTON & TOKEN ECONOMY ---
      case 'omni_button_press': {
        const buttonName = (args?.button as string) || '';
        const params = (args?.params as Record<string, any>) || {};
        const result = await playbookEngine.pressButton(buttonName, params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }

      case 'omni_button_list': {
        const buttons = playbookEngine.listButtons();
        return { content: [{ type: 'text', text: JSON.stringify({ available_buttons: buttons }, null, 2) }] };
      }

      case 'omni_compress_state': {
        const rawEls = (args?.elements as any[]) || [];
        const compressed = TokenEconomizer.compressElements(rawEls);
        return { content: [{ type: 'text', text: JSON.stringify(compressed, null, 2) }] };
      }

      default: {
        const phase4Res = await handlePhase4ToolCall(name, args);
        if (phase4Res !== null) {
          return { content: [{ type: 'text', text: JSON.stringify(phase4Res, null, 2) }] };
        }
        throw new Error(`Unknown tool: ${name}`);
      }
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
        description: 'Master guidelines, live host preconfiguration profile, and the 4 Superpowers of Hyperion V5.',
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name === 'hyperion_guide') {
    const liveProfileMd = await environmentPresetManager.getActiveProfileMarkdown();

    const masterPromptText = `${liveProfileMd}

---

# ⚡ HYPERION V5: REGLAS MAESTRAS Y LOS 4 MOTORES DE SUPERPODERES

1. 💻 SUPERPODERES DE TERMINAL:
   - Ejecuta comandos nativos sin bloquear con 'omni_terminal_exec' o lanza procesos en background con 'omni_terminal_spawn'.
   - Consulta logs en memoria con 'omni_terminal_logs' y termina árboles de procesos con 'omni_terminal_kill'.

2. 🌐 SUPERPODERES DE CHROME DEV (CDP V2) & CAPA MANUS V5:
   - Inyecta la Capa Manus con 'omni_overlay_inject' para etiquetar elementos en 10 colores semánticos con badges [1..N].
   - Ante cualquier acción, valida con 'omni_verify_mutation' para prevenir autoengaño si la interfaz no cambió.
   - Sube archivos sin popups del SO y consulta storage/cookies con 'omni_chrome_storage_get'.

3. 🖥️ SUPERPODERES DE WINDOWS (WIN32 PUERTO 9000):
   - Conmuta entre escritorios virtuales con 'omni_switch_desktop' (Regla 18: ventanas en (-32000, -32000) están vivas en el otro escritorio).
   - Inyecta scancodes de hardware DirectInput para videojuegos y emuladores con 'omni_windows_press'.
   - Lee y escribe en el portapapeles atómicamente con 'omni_windows_clipboard'.

4. 📱 SUPERPODERES DE ARTEMIS (ANDROID MOBILE):
   - Extrae el árbol XML y bounds con 'omni_mobile_dump_ui'.
   - Toca elementos con Dynamic-First ('omni_mobile_click') y extrae archivos directo de /sdcard/ con 'omni_mobile_pull_file'.
   - Lee códigos 2FA y SMS en tiempo real desde notificaciones con 'omni_mobile_get_otp'.

5. 🎛️ PUERTOS 100% DINÁMICOS:
   - El usuario elige los puertos en la UI o los reconfigura con 'omni_set_ports'. Jamás asumas puertos estáticos.
   - Zero-Taskkill: Jamás ejecutes 'taskkill /f /im chrome.exe'.`;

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
  if (process.argv.includes('--ui') || process.argv.includes('--pilot')) {
    const portArgIdx = process.argv.findIndex((a) => a === '--ui-port' || a === '--port');
    const portOverride = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? parseInt(process.argv[portArgIdx + 1], 10) : undefined;
    const { missionControlServer } = await import('./ui/MissionControlServer.js');
    await missionControlServer.start(portOverride);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('CORE', 'Hyperion V5 MCP Server successfully connected via Stdio transport.');
}

main().catch((err) => {
  logger.error('CORE', 'Fatal error starting Hyperion V5 MCP server', err);
  process.exit(1);
});
