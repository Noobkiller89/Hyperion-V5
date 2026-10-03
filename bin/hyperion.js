#!/usr/bin/env node
/**
 * 🌌 Hyperion V5: Universal CLI Launcher
 * ============================================================================
 * Official global entrypoint for `npx hyperion-v5` or `hyperion-v5`.
 * ============================================================================
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);

// Fast Help Display
if (args.includes('-h') || args.includes('--help')) {
  console.log(`
🌌 HYPERION V5: OMNI-CONTROL TRINITY ENGINE (CLI v5.0.0)
=============================================================================
Uso:
  npx hyperion-v5 [opciones]
  node bin/hyperion.js [opciones]

Comandos Principales:
  --mcp                     Inicia el Servidor MCP en Stdio puro (Default para IDEs)
  --ui, --pilot, --server   Inicia la UI de Mission Control y la abre en el navegador predeterminado
  --both                    Inicia tanto el servidor MCP en Stdio como la UI (y la abre en el navegador)
  --no-browser              Con --ui/--pilot/--both: no abrir el navegador automáticamente
  --lan                     Con --ui/--pilot/--both: accesible desde otros equipos de la red (pide el token impreso al arrancar)
  --setup, --install-tools  Ejecuta el Asistente Preflight Autónomo de Instalación
  --doctor                  Ejecuta una auditoría completa del host y dependencias
  --profile                 Genera y actualiza configs/ENVIRONMENT_HOST_PROFILE.md
  --models <subcomando>     Administra proveedores/modelos/cuentas de IA (list, use, status,
                             set-key, set-url, test). Ej: hyperion-v5 --models list

Opciones de Puertos:
  --cascade                 Fuerza el Modo Cascada Dinámico (9900..9908, auto-detecta libres - Predeterminado)
  --base-port <N>           Define el puerto base de la cascada (ej. 9900)
  --manual                  Fuerza el Modo de Selección Manual Libre
  --chrome-port <N>         Define el puerto de Chrome CDP (ej. 9222 o 9905)
  --ui-port <N>             Define el puerto de la UI del Servidor (ej. 9900)
  --bridge-port <N>         Define el puerto del Desktop Bridge (ej. 9903)
  --adb-port <N>            Define el puerto o socket de Android ADB (ej. 5037)

Otras Opciones:
  -v, --version             Muestra la versión de Hyperion V5
  -h, --help                Muestra esta ayuda
=============================================================================
`);
  process.exit(0);
}

if (args.includes('-v') || args.includes('--version')) {
  console.log('hyperion-v5 v5.0.0 (Trinity Engine + Swarm 4x4)');
  process.exit(0);
}

// Check if production build exists, otherwise run via tsx
const distIndex = path.resolve(projectRoot, 'dist', 'index.js');
const srcIndex = path.resolve(projectRoot, 'src', 'index.ts');

let runner = 'node';
let entrypoint = distIndex;

if (!fs.existsSync(distIndex)) {
  runner = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  entrypoint = 'tsx';
  args.unshift(srcIndex);
} else {
  args.unshift(distIndex);
}

// Spawn the Hyperion core process
const child = spawn(runner, args, {
  cwd: projectRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
  },
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
