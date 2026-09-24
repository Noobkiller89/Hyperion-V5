#!/usr/bin/env node
/**
 * 🛠️ show_tools_catalog.ts
 * ============================================================================
 * Fast interactive CLI to inspect and search all 140+ Hyperion V5 tools.
 * Usage:
 *   npx tsx scripts/diagnostics/show_tools_catalog.ts [domain] [query]
 * ============================================================================
 */

import { getToolsCatalog } from '../../src/mcp/McpMenuRegistry.js';

async function main() {
  const domain = process.argv[2] || 'all';
  const query = process.argv[3] || undefined;

  console.log('\n==================================================================');
  console.log('⚡ HYPERION V5: REPERTORIO Y CATÁLOGO TOTAL DE HERRAMIENTAS MCP');
  console.log('==================================================================\n');

  const catalog = await getToolsCatalog(domain, query, false);

  console.log(`📊 Herramientas Registradas: ${catalog.total_hyperion_tools}`);
  console.log(`🎯 Herramientas Coincidentes: ${catalog.matched_tools_count}`);
  console.log(`🏷️  Filtro de Dominio:       ${catalog.domain_filter}`);
  if (catalog.query_filter) {
    console.log(`🔍 Búsqueda por Texto:      "${catalog.query_filter}"`);
  }

  console.log('\n🔌 POWER-GRID DE PUERTOS EN CASCADA DINÁMICA:');
  for (const [port, desc] of Object.entries(catalog.consecutive_ports_power_grid)) {
    console.log(`   • Puerto ${port}: ${desc}`);
  }

  console.log('\n🔘 PLAYBOOKS PUSH-BUTTON (0 TOKENS):');
  for (const btn of catalog.precompiled_b2b_playbooks) {
    console.log(`   • [${btn}]`);
  }

  console.log('\n🏛️ TAXONOMÍA DE DIRECTIVAS DE SUBJEFES (omni_subchief_invoke):');
  for (const [subchief, actions] of Object.entries(catalog.subchief_directives_taxonomy)) {
    console.log(`   • Subjefe "${subchief}":`);
    for (const act of actions as string[]) {
      console.log(`       - ${act}`);
    }
  }

  console.log('\n🛠️ LISTA DE HERRAMIENTAS DISPONIBLES:');
  console.log('------------------------------------------------------------------');

  // Group by domain
  const grouped: Record<string, any[]> = {};
  for (const tool of catalog.tools) {
    if (!grouped[tool.domain]) grouped[tool.domain] = [];
    grouped[tool.domain].push(tool);
  }

  for (const [dom, tools] of Object.entries(grouped)) {
    console.log(`\n📂 DOMINIO: [${dom.toUpperCase()}] (${tools.length} herramientas)`);
    for (const t of tools) {
      const paramStr = t.params && t.params.length > 0 ? `(${t.params.join(', ')})` : '()';
      console.log(`   ▶ ${t.name.padEnd(30)} ${paramStr}`);
      console.log(`     ↳ ${t.description.slice(0, 85)}${t.description.length > 85 ? '...' : ''}`);
    }
  }

  console.log('\n==================================================================');
  console.log('✅ Fin del catálogo. Todas las herramientas están activas en Hyperion V5.');
  console.log('==================================================================\n');
}

main().catch((err) => {
  console.error('Error generando catálogo:', err);
  process.exit(1);
});
