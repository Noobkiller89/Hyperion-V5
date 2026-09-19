import fs from 'node:fs';
import path from 'node:path';
import { workflowArchiver, WorkflowEvent } from './WorkflowArchiver.js';
import { assetVaultManager } from './AssetVaultManager.js';
import { logger } from '../core/Logger.js';

export const USER_MASTER_PROMPT_PATH = 'c:\\AERA SYSTEM\\MASTER_PROMPT_WORKFLOW_AERA.md';

export class WorkflowDocSync {
  private static instance: WorkflowDocSync;
  private journalDocPath: string;

  private constructor() {
    this.journalDocPath = path.resolve(process.cwd(), 'configs', 'WORKFLOW_USER_JOURNAL.md');
  }

  public static getInstance(): WorkflowDocSync {
    if (!WorkflowDocSync.instance) {
      WorkflowDocSync.instance = new WorkflowDocSync();
    }
    return WorkflowDocSync.instance;
  }

  /**
   * Updates and synchronizes the user's workflow documentation with recent events,
   * learned macros, templates, and patterns.
   */
  public async syncWorkflowDocumentation(): Promise<{
    journalUpdated: boolean;
    masterPromptSynced: boolean;
    summary: string;
  }> {
    const recent = workflowArchiver.getRecentEvents(50);
    const templates = assetVaultManager.listMailTemplates();
    const assets = assetVaultManager.listAssets();

    const timestamp = new Date().toISOString();

    let docContent = `# 🔄 HYPERION V5: WORKFLOW JOURNAL & MEMORIA OPERATIVA VIVA\n\n`;
    docContent += `> **Última Actualización Autónoma**: ${timestamp}\n`;
    docContent += `> **Eventos Recientes Registrados**: ${recent.length} | **Plantillas Activas**: ${templates.length} | **Assets en Vault**: ${assets.length}\n\n`;

    docContent += `## 📬 1. Plantillas de Comunicación y Correo Listas para Uso\n\n`;
    for (const t of templates) {
      docContent += `### ✉️ ${t.name} (\`${t.id}\`)\n`;
      docContent += `- **Para**: \`${t.to}\`\n`;
      if (t.cc) docContent += `- **CC**: \`${t.cc}\`\n`;
      docContent += `- **Asunto**: \`${t.subject}\`\n`;
      docContent += `- **Tags**: ${t.tags.map((tg) => `\`#${tg}\``).join(' ')}\n\n`;
    }

    docContent += `## 📁 2. Catálogo de Assets en Bóveda Persistente (\`.hyperion/vault/\`)\n\n`;
    docContent += `| ID | Nombre | Categoría | Tamaño | Tags |\n`;
    docContent += `|---|---|---|---|---|\n`;
    for (const a of assets) {
      docContent += `| \`${a.id}\` | ${a.name} | \`${a.category}\` | ${(a.sizeBytes / 1024).toFixed(1)} KB | ${a.tags.join(', ')} |\n`;
    }
    docContent += `\n`;

    docContent += `## 📜 3. Últimas Acciones Registradas del Usuario y Agente\n\n`;
    docContent += `| Hora | Área | Acción | Resultado | Detalle |\n`;
    docContent += `|---|---|---|---|---|\n`;
    for (const e of recent.slice(-15).reverse()) {
      const timeStr = new Date(e.timestamp).toLocaleTimeString();
      docContent += `| ${timeStr} | \`${e.area}\` | \`${e.action}\` | **${e.outcome}** | ${e.summary} |\n`;
    }
    docContent += `\n`;

    // Write to configs/WORKFLOW_USER_JOURNAL.md
    fs.writeFileSync(this.journalDocPath, docContent, 'utf8');
    logger.info('WORKFLOW', `Synchronized ${this.journalDocPath}`);

    // Check if user Master Prompt file exists in c:\AERA SYSTEM\
    let masterPromptSynced = false;
    if (fs.existsSync(USER_MASTER_PROMPT_PATH)) {
      try {
        let masterContent = fs.readFileSync(USER_MASTER_PROMPT_PATH, 'utf8');
        const syncMarker = '\n\n## ⚡ HYPERION V5 — WORKFLOW & ASSETS LIVE SYNC\n';
        const syncSection = `${syncMarker}> *Sincronizado automáticamente por Hyperion V5 el ${timestamp}*\n- **Plantillas Disponibles en Bóveda**: ${templates.length} registradas.\n- **Assets en Vault**: ${assets.length} comprobantes y archivos.\n- **Historial de Operaciones**: Disponible en [\`configs/WORKFLOW_USER_JOURNAL.md\`](file:///c:/Hyperion%20V5/configs/WORKFLOW_USER_JOURNAL.md).\n`;

        if (masterContent.includes(syncMarker)) {
          masterContent = masterContent.split(syncMarker)[0] + syncSection;
        } else {
          masterContent = masterContent + syncSection;
        }
        fs.writeFileSync(USER_MASTER_PROMPT_PATH, masterContent, 'utf8');
        masterPromptSynced = true;
        logger.info('WORKFLOW', `Synced live section into ${USER_MASTER_PROMPT_PATH}`);
      } catch (err: any) {
        logger.warn('WORKFLOW', `Could not update Master Prompt: ${err.message}`);
      }
    }

    return {
      journalUpdated: true,
      masterPromptSynced,
      summary: `Updated workflow journal with ${recent.length} events, ${templates.length} templates, ${assets.length} assets.`,
    };
  }

  public async syncWorkflowDocs(): Promise<{ journalUpdated: boolean; masterPromptSynced: boolean; summary: string }> {
    return this.syncWorkflowDocumentation();
  }
}

export const workflowDocSync = WorkflowDocSync.getInstance();
