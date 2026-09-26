import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../core/StatePaths.js';
import { logger } from '../core/Logger.js';

export interface WorkflowEvent {
  id: string;
  timestamp: number;
  area: 'MAILS' | 'ERP_ODOO' | 'GAMES_BRIDGE' | 'TERMINAL' | 'WEB' | 'DESKTOP' | 'SYSTEM';
  action: string;
  parameters?: Record<string, any>;
  outcome: 'SUCCESS' | 'FAILED' | 'MUTATED';
  summary: string;
  tokensSaved?: number;
}

export class WorkflowArchiver {
  private static instance: WorkflowArchiver;
  private workflowDir: string;
  private journalFile: string;
  private digestFile: string;
  private recentEvents: WorkflowEvent[] = [];

  private constructor() {
    this.workflowDir = statePath('workflows');
    if (!fs.existsSync(this.workflowDir)) {
      fs.mkdirSync(this.workflowDir, { recursive: true });
    }
    this.journalFile = path.join(this.workflowDir, 'workflow_journal.jsonl');
    this.digestFile = path.join(this.workflowDir, 'DAILY_WORKFLOW_DIGEST.md');
    this.loadRecentEvents();
  }

  public static getInstance(): WorkflowArchiver {
    if (!WorkflowArchiver.instance) {
      WorkflowArchiver.instance = new WorkflowArchiver();
    }
    return WorkflowArchiver.instance;
  }

  private loadRecentEvents(): void {
    if (fs.existsSync(this.journalFile)) {
      try {
        const lines = fs.readFileSync(this.journalFile, 'utf8').split('\n').filter((l) => l.trim().length > 0);
        const tail = lines.slice(-100);
        for (const line of tail) {
          try {
            this.recentEvents.push(JSON.parse(line));
          } catch {}
        }
      } catch {}
    }
  }

  public recordEvent(event: Omit<WorkflowEvent, 'id' | 'timestamp'>): WorkflowEvent {
    const fullEvent: WorkflowEvent = {
      id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      ...event,
    };

    this.recentEvents.push(fullEvent);
    if (this.recentEvents.length > 200) {
      this.recentEvents.shift();
    }

    // Append to JSONL
    fs.appendFileSync(this.journalFile, JSON.stringify(fullEvent) + '\n', 'utf8');
    logger.info('WORKFLOW', `Archived workflow event: [${fullEvent.area}] ${fullEvent.summary}`);

    // Update markdown digest
    this.updateDigest();
    return fullEvent;
  }

  public updateDigest(): void {
    const dateStr = new Date().toISOString().split('T')[0];
    const todayEvents = this.recentEvents.filter(
      (e) => new Date(e.timestamp).toISOString().split('T')[0] === dateStr
    );

    const totalSaved = todayEvents.reduce((acc, e) => acc + (e.tokensSaved || 0), 0);

    let md = `# 📓 WORKFLOW DIARIO DEL USUARIO & AGENTE (${dateStr})\n\n`;
    md += `> **Total de Eventos Registrados**: ${todayEvents.length} | **Tokens Ahorrados**: ~${totalSaved.toLocaleString()}\n\n`;
    md += `| Hora (UTC) | Área | Acción | Estado | Resumen |\n`;
    md += `|---|---|---|---|---|\n`;

    for (const e of todayEvents.slice(-40).reverse()) {
      const timeStr = new Date(e.timestamp).toISOString().split('T')[1].slice(0, 8);
      md += `| ${timeStr} | \`${e.area}\` | \`${e.action}\` | **${e.outcome}** | ${e.summary.replace(/\|/g, '-')} |\n`;
    }

    fs.writeFileSync(this.digestFile, md, 'utf8');
  }

  public getRecentEvents(limit = 20): WorkflowEvent[] {
    return this.recentEvents.slice(-limit);
  }

  public getRecentHistory(limit = 20): WorkflowEvent[] {
    return this.getRecentEvents(limit);
  }

  public generateDailyDigest(): string {
    this.updateDigest();
    if (fs.existsSync(this.digestFile)) {
      return fs.readFileSync(this.digestFile, 'utf8');
    }
    return '';
  }
}

export const workflowArchiver = WorkflowArchiver.getInstance();
