#!/usr/bin/env node
import { listResources, readResource, listPrompts, getPrompt } from './mcp/prompts/index.js';
import { loadPlugins } from './core/PluginLoader.js';
import { findMcpHandler } from './mcp/handlers/index.js';
import { handleMainMenuToolCall } from './mcp/McpMenuRegistry.js';
import { getAllToolDefinitions, TIER1_TOOL_NAMES } from './mcp/definitions/index.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { logger } from './core/Logger.js';




import { dynamicPortManager } from './core/DynamicPortManager.js';










import { runDoctorAudit } from './doctor.js';
import { preflightToolchainInstaller } from './core/PreflightToolchainInstaller.js';
import { runModelsCli } from './core/ModelsCli.js';




import { spawn } from 'node:child_process';

const isMcpMode = process.argv.includes('--mcp') || !process.stdin.isTTY;
if (isMcpMode) {
  logger.enableStdioProtection(true);
}

/**
 * Opens the Mission Control dashboard in the user's default browser once the
 * server is confirmed live. Never touches stdout (Stdio Purity rule) and never
 * blocks startup — a failure here is logged to stderr and swallowed.
 */
function openInDefaultBrowser(url: string): void {
  // Tests, CI and automation start the dashboard without popping a browser window on the user's desktop.
  if (process.argv.includes('--no-open') || process.env.HYPERION_NO_OPEN === '1') return;
  if (process.platform !== 'win32') {
    logger.warn('BROWSER', `Auto-open not supported on ${process.platform}. Open manually: ${url}`);
    return;
  }
  try {
    const child = spawn('cmd', ['/c', 'start', '""', url], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    logger.info('BROWSER', `Opening Mission Control UI in default browser: ${url}`);
  } catch (err: any) {
    logger.warn('BROWSER', `Failed to auto-open browser: ${err.message}. Open manually: ${url}`);
  }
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
      resources: {},
    },
  }
);

// Set once the stdio transport connects (see main()) — lets every real tool
// call below record itself against a genuine MCP client connection instead
// of the connection tracker staying permanently empty.
let activeMcpClientId: string | null = null;
async function buildToolList(isFlatTools: boolean): Promise<{ tools: any[] }> {
  const all = await getAllToolDefinitions();
  if (isFlatTools) return { tools: all };
  const byName = new Map(all.map((t) => [t.name, t]));
  return { tools: TIER1_TOOL_NAMES.map((n) => byName.get(n)).filter(Boolean) };
}

/**
 * Strict MCP clients (Gemini/Antigravity, some IDEs) reject union types and objects without
 * properties. Expose a portable schema: type arrays collapse to their first type, free-form
 * objects become JSON strings (parsed back in validateToolArgs).
 */
function portableSchema(node: any, root = false): any {
  if (!node || typeof node !== 'object') return node;
  const out: any = Array.isArray(node) ? node.map((n) => portableSchema(n)) : { ...node };
  if (Array.isArray(out.type)) out.type = out.type.find((t: string) => t !== 'null') || 'string';
  if (!root && out.type === 'object' && !out.properties) {
    return { type: 'string', description: `${out.description || 'Object'} (write it as a JSON string)` };
  }
  if (out.properties) out.properties = Object.fromEntries(Object.entries(out.properties).map(([k, v]) => [k, portableSchema(v)]));
  if (out.items) out.items = portableSchema(out.items);
  return out;
}

function finalizeTools(tools: any[]): any[] {
  return tools.map((t) => ({ ...t, inputSchema: portableSchema(t.inputSchema, true) }));
}

let toolSchemaIndex: Map<string, any> | null = null;
async function getToolSchema(name: string): Promise<any | undefined> {
  if (!toolSchemaIndex) {
    toolSchemaIndex = new Map();
    for (const t of (await buildToolList(true)).tools) toolSchemaIndex.set(t.name, t.inputSchema);
  }
  return toolSchemaIndex.get(name);
}

/** Rejects missing required arguments with a clear message and decodes JSON-string objects. Returns an error text or null. */
async function validateToolArgs(name: string, args: any): Promise<string | null> {
  const schema = await getToolSchema(name);
  if (!schema) return null;
  const a = args || {};
  const missing = (schema.required || []).filter((k: string) => a[k] === undefined || a[k] === null || a[k] === '');
  if (missing.length) {
    const props = Object.keys(schema.properties || {}).join(', ');
    return `Missing required argument${missing.length > 1 ? 's' : ''}: ${missing.join(', ')} (tool ${name}). Accepted arguments: ${props}. Use omni_suggest if you are unsure which tool to use.`;
  }
  for (const [k, v] of Object.entries<any>(schema.properties || {})) {
    if (v?.type === 'array' && v.items?.type === 'object' && Array.isArray(a[k])) {
      a[k] = a[k].map((it: any) => {
        if (typeof it !== 'string') return it;
        try {
          return JSON.parse(it);
        } catch {
          return it;
        }
      });
    }
    if (v?.type === 'object' && typeof a[k] === 'string') {
      try {
        a[k] = JSON.parse(a[k]);
      } catch {
        return `Argument ${k} of ${name} must be a JSON object (got text that is not valid JSON).`;
      }
    }
  }
  return null;
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
  const r = await buildToolList(process.argv.includes('--flat-tools'));
  return { tools: finalizeTools(r.tools) };
});

// Handle Tool Calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  const argError = await validateToolArgs(name, args);
  if (argError) return { content: [{ type: 'text', text: argError }], isError: true };

  if (activeMcpClientId) {
    const { ServerUiController } = await import('./ui/controllers/ServerUiController.js');
    ServerUiController.recordClientRequest(activeMcpClientId);
  }

  try {
    const direct = await findMcpHandler(name);
    if (direct) return await direct(args, name);
    const dataRes = await handleMainMenuToolCall(name, args);
    if (dataRes !== null) {
      return { content: [{ type: 'text', text: JSON.stringify(dataRes, null, 2) }] };
    }
    throw new Error(`Unknown tool: ${name}`);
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

// Resources for Instant AI Context Hydration
server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: listResources() }));
server.setRequestHandler(ReadResourceRequestSchema, async (request) => readResource(request.params.uri));
server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: listPrompts() }));
server.setRequestHandler(GetPromptRequestSchema, async (request) => getPrompt(request.params.name));

async function main() {
  await loadPlugins();
  const args = process.argv.slice(2);

  // 1. Standalone Doctor Audit Mode
  if (args.includes('--doctor')) {
    const report = await runDoctorAudit();
    console.error(JSON.stringify(report, null, 2));
    process.exit(0);
  }

  // 1b. Standalone Model/Account Administration Mode
  const modelsIdx = args.indexOf('--models');
  if (modelsIdx !== -1) {
    await runModelsCli(args.slice(modelsIdx + 1));
    return;
  }

  // 2. Standalone Setup / Preflight Install Mode
  if (args.includes('--setup') || args.includes('--install-tools')) {
    logger.info('SETUP', 'Running Hyperion V5 autonomous preflight toolchain installer...');
    const result = await preflightToolchainInstaller.autoInstallAll((step, log) => {
      logger.info('SETUP', `[${step}] ${log}`);
    });
    logger.info('SETUP', `Auto-installation finished with overall status: ${result.overallStatus}`);
    if (!args.includes('--mcp') && !args.includes('--ui') && !args.includes('--both')) {
      process.exit(0);
    }
  }

  // 3. Port Mode Configuration via CLI
  if (args.includes('--cascade')) {
    const baseIdx = args.findIndex((a) => a === '--base-port');
    const basePort = baseIdx !== -1 && args[baseIdx + 1] ? parseInt(args[baseIdx + 1], 10) : 9900;
    // autoScan=true: never blindly assume the base block is free — probe and
    // shift to the next free contiguous block if something already holds it.
    await dynamicPortManager.setCascadeMode(basePort, true);
  } else if (args.includes('--manual')) {
    const overrides: any = {};
    const getArgVal = (flag: string) => {
      const idx = args.findIndex((a) => a === flag);
      return idx !== -1 && args[idx + 1] ? parseInt(args[idx + 1], 10) : undefined;
    };
    if (getArgVal('--chrome-port')) overrides.chrome_cdp = getArgVal('--chrome-port');
    if (getArgVal('--ui-port')) overrides.mission_control = getArgVal('--ui-port');
    if (getArgVal('--bridge-port')) overrides.desktop_bridge = getArgVal('--bridge-port');
    if (getArgVal('--adb-port')) overrides.android_adb = getArgVal('--adb-port');
    dynamicPortManager.setManualMode(overrides);
  } else if (dynamicPortManager.getMode() === 'cascade') {
    // No explicit flag: re-validate the persisted cascade block is still free
    // on every boot, so a stale/foreign process on the base port can't hijack it.
    await dynamicPortManager.setCascadeMode(dynamicPortManager.getCascadeBasePort(), true);
  }

  // The real `adb.exe` server reads this env var to pick its own port; every `adb ...` child
  // process spawned anywhere in the app inherits process.env, so this alone moves it off the
  // system default 5037 onto the cascade-allocated port — no server to start, so it has to happen
  // here (unconditionally) rather than in startAuxiliaryServers, which --no-aux-servers can skip.
  process.env.ANDROID_ADB_SERVER_PORT = String(dynamicPortManager.getAllocatedPort('android_adb_daemon'));

  // Tell any AI that opens the project where everything actually is this run (regenerated on every
  // boot — the .bat runs this — and on every port change).
  (await import('./core/LiveConnectionDoc.js')).startLiveConnectionDoc();

  // 4. Background Non-Blocking Preflight Audit (Self-Healing)
  preflightToolchainInstaller.auditToolchain().then((audit) => {
    if (audit.overallStatus !== 'READY') {
      logger.warn('PREFLIGHT', `Host environment degraded: Node=${audit.node.ok}, Python=${audit.python.ok}, ADB=${audit.adb.ok}, Playwright=${audit.playwright.ok}. Run 'npx hyperion-v5 --setup' to auto-repair.`);
    }
  }).catch(() => {});

  // 5. Mission Control Server UI Launch
  const shouldStartUi = args.includes('--ui') || args.includes('--pilot') || args.includes('--server') || args.includes('--both');
  if (shouldStartUi) {
    const portArgIdx = args.findIndex((a) => a === '--ui-port' || a === '--port');
    const portOverride = portArgIdx !== -1 && args[portArgIdx + 1] ? parseInt(args[portArgIdx + 1], 10) : undefined;
    const { missionControlServer } = await import('./ui/MissionControlServer.js');
    const livePort = await missionControlServer.start(portOverride, { lan: args.includes('--lan') });

    if (!args.includes('--no-browser')) {
      openInDefaultBrowser(`http://127.0.0.1:${livePort}`);
    }

    // 5b. Every Power-Grid surface gets a real, dedicated listener — no more
    // port numbers that are just labels with nothing behind them.
    if (!args.includes('--no-aux-servers')) {
      const { adminTerminalWorker } = await import('./terminal/AdminTerminalWorker.js');
      adminTerminalWorker.start(dynamicPortManager.getAllocatedPort('terminal_admin')).catch((err: any) => {
        logger.warn('AUX_SERVERS', `AdminTerminalWorker failed to start: ${err.message}`);
      });

      const { startAuxiliaryServers } = await import('./core/AuxiliaryServers.js');
      startAuxiliaryServers().catch((err: any) => {
        logger.warn('AUX_SERVERS', `startAuxiliaryServers failed: ${err.message}`);
      });

      const { desktopBridgeServer } = await import('./core/DesktopBridgeServer.js');
      desktopBridgeServer.ensureRunning().catch((err: any) => {
        logger.warn('AUX_SERVERS', `Desktop Bridge Server failed to start: ${err.message}`);
      });
      desktopBridgeServer.ensureVirtualRunning().catch((err: any) => {
        logger.warn('AUX_SERVERS', `Desktop Bridge Server (virtual desktop) failed to start: ${err.message}`);
      });
    }
  }

  // 6. Connect Stdio MCP Transport
  const shouldConnectMcp = args.includes('--mcp') || args.includes('--both') || !args.includes('--ui');
  if (shouldConnectMcp) {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    // registerMcpClient/recordClientRequest were fully implemented but had
    // zero callers anywhere — Mission Control's "N Activos" MCP client
    // counter always read 0 regardless of real connections. A stdio
    // transport connecting IS the real client-attached moment (one client
    // per process for this transport kind).
    const { ServerUiController } = await import('./ui/controllers/ServerUiController.js');
    activeMcpClientId = ServerUiController.registerMcpClient('stdio-client');
    logger.info('CORE', 'Hyperion V5 MCP Server successfully connected via Stdio transport.');
  }
}

main().catch((err) => {
  logger.error('CORE', 'Fatal error starting Hyperion V5 MCP server', err);
  process.exit(1);
});
