import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { suggestTools, TOOL_TABLE_NAMES } from '../src/mcp/ToolSuggester.js';

const readDir = (dir: string) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.ts'))
        .map((f) => fs.readFileSync(`${dir}/${f}`, 'utf8'))
        .join('\n')
    : '';

describe('suggestTools (secretary for AI agents)', () => {
  it('routes a web task in Spanish to omni_web first', () => {
    const r = suggestTools('abrir el estado de cuenta de un cliente en Odoo');
    expect(r[0].tool).toBe('omni_web');
  });

  it('routes screenshot requests to omni_shot', () => {
    expect(suggestTools('necesito una captura de la pantalla')[0].tool).toBe('omni_shot');
  });

  it('routes phone tasks to the ADB tools', () => {
    expect(suggestTools('leer el codigo sms del celular android').map((s) => s.tool)).toContain('mobile_read_otp_sms');
  });

  it('never invents a tool: unknown tasks fall back to the catalog', () => {
    const r = suggestTools('xyzzy plugh');
    expect(r).toHaveLength(1);
    expect(r[0].tool).toBe('omni_tools_catalog');
  });

  it('only suggests tools that really exist in the server', () => {
    const src = readDir('src/mcp/definitions') + readDir('src/mcp/handlers') + readDir('src/personal/mcp') + fs.readFileSync('src/index.ts', 'utf8');
    for (const name of TOOL_TABLE_NAMES) expect(src.includes(`'${name}'`) || src.includes(`${name}:`), name).toBe(true);
  });

  it('proposes a learned playbook before exploring again', () => {
    const r = suggestTools('registrar el nombre en la pagina de clientes', 3, [
      { name: 'registrar_nombre_cliente', description: 'Recorded from flow "registrar nombre"', surface: 'web' },
    ]);
    expect(r[0].tool).toBe('omni_playbook_run');
    expect(r[0].call).toEqual({ name: 'registrar_nombre_cliente' });
  });
});
