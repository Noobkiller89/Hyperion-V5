import { stateRoot } from '../core/StatePaths.js';
import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../core/Logger.js';

export type TemplateDomain = 'outlook' | 'odoo';

export interface EmailTemplate {
  id: string;
  domain: TemplateDomain;
  name: string;
  description: string;
  subjectTemplate: string;
  bodyTemplate: string;
  defaultTo?: string;
  defaultCc?: string;
  requiredVariables: string[];
  tags: string[];
  dogmaticRuleRef?: string;
  updatedAt: number;
}

export interface RenderedEmail {
  success: boolean;
  templateId: string;
  domain: TemplateDomain;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  renderedBody: string;
  renderedSubject: string;
  metadata: Record<string, any>;
  dogmaticRuleRef?: string;
}

export class EmailTemplateEngine {
  private static instance: EmailTemplateEngine;
  private templatesDir: string;
  private templates: Map<string, EmailTemplate> = new Map();

  private constructor() {
    this.templatesDir = path.join(stateRoot(), 'vault', 'templates');
    this.initDirs();
    this.loadTemplates();
  }

  public static getInstance(): EmailTemplateEngine {
    if (!EmailTemplateEngine.instance) {
      EmailTemplateEngine.instance = new EmailTemplateEngine();
    }
    return EmailTemplateEngine.instance;
  }

  private initDirs(): void {
    const domains: TemplateDomain[] = ['outlook', 'odoo'];
    for (const d of domains) {
      const p = path.join(this.templatesDir, d);
      if (!fs.existsSync(p)) {
        fs.mkdirSync(p, { recursive: true });
      }
    }
  }

  private loadTemplates(): void {
    const domains: TemplateDomain[] = ['outlook', 'odoo'];
    let loadedCount = 0;

    for (const d of domains) {
      const dir = path.join(this.templatesDir, d);
      if (!fs.existsSync(dir)) continue;

      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        try {
          const raw = fs.readFileSync(path.join(dir, file), 'utf8');
          const template = JSON.parse(raw) as EmailTemplate;
          if (template.id) {
            this.templates.set(template.id, template);
            loadedCount++;
          }
        } catch (err: any) {
          logger.warn('TEMPLATE_ENGINE', `Failed to load template ${file} in ${d}: ${err.message}`);
        }
      }
    }

    if (loadedCount === 0) {
      this.seedDefaultTemplates();
    } else {
      logger.info('TEMPLATE_ENGINE', `Loaded ${loadedCount} email templates from vault`);
    }
  }

  public seedDefaultTemplates(): void {
    // A neutral sample so a fresh install has something to render; real templates live in the user's vault.
    this.saveTemplate({
      id: 'outlook:sample_followup',
      domain: 'outlook',
      name: 'Sample follow-up',
      description: 'Example template: copy and adapt it.',
      defaultTo: '',
      defaultCc: '',
      subjectTemplate: 'Follow-up: {{topic}}',
      bodyTemplate: 'Hello {{name}},\n\nA quick follow-up about {{topic}}.\n\nBest regards',
      requiredVariables: ['name', 'topic'],
      tags: ['sample'],
      updatedAt: Date.now(),
    });
  }

  public saveTemplate(template: EmailTemplate): EmailTemplate {
    template.updatedAt = Date.now();
    this.templates.set(template.id, template);

    const domainDir = path.join(this.templatesDir, template.domain);
    if (!fs.existsSync(domainDir)) {
      fs.mkdirSync(domainDir, { recursive: true });
    }

    const cleanFilename = template.id.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json';
    const filePath = path.join(domainDir, cleanFilename);
    fs.writeFileSync(filePath, JSON.stringify(template, null, 2), 'utf8');

    logger.info('TEMPLATE_ENGINE', `Saved email template ${template.id} (${template.name}) in ${template.domain}`);
    return template;
  }

  public getTemplate(id: string): EmailTemplate | undefined {
    return this.templates.get(id);
  }

  public listTemplates(domain?: TemplateDomain, tag?: string): EmailTemplate[] {
    return Array.from(this.templates.values()).filter((t) => {
      if (domain && t.domain !== domain) return false;
      if (tag && !t.tags.includes(tag)) return false;
      return true;
    });
  }

  public deleteTemplate(id: string): boolean {
    const template = this.templates.get(id);
    if (!template) return false;

    this.templates.delete(id);
    const cleanFilename = template.id.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json';
    const filePath = path.join(this.templatesDir, template.domain, cleanFilename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    logger.info('TEMPLATE_ENGINE', `Deleted email template ${id}`);
    return true;
  }

  public validateVariables(
    template: EmailTemplate,
    variables: Record<string, any>
  ): { valid: boolean; missing: string[] } {
    const missing = template.requiredVariables.filter((k) => variables[k] === undefined || variables[k] === null || variables[k] === '');
    return {
      valid: missing.length === 0,
      missing,
    };
  }

  public renderTemplate(
    templateId: string,
    variables: Record<string, any>,
    overrides: { to?: string; cc?: string; subject?: string } = {}
  ): RenderedEmail {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Email template not found: ${templateId}`);
    }

    const validation = this.validateVariables(template, variables);
    if (!validation.valid) {
      throw new Error(
        `Template [${templateId}] validation error: Missing required variables: ${validation.missing.join(', ')}`
      );
    }

    const interpolate = (text: string) => {
      return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
        return variables[key] !== undefined && variables[key] !== null ? String(variables[key]) : `{{${key}}}`;
      });
    };

    const renderedSubject = overrides.subject || interpolate(template.subjectTemplate);
    const renderedBody = interpolate(template.bodyTemplate);
    const renderedTo = overrides.to || (template.defaultTo ? interpolate(template.defaultTo) : '');
    const renderedCc = overrides.cc || (template.defaultCc ? interpolate(template.defaultCc) : undefined);

    return {
      success: true,
      templateId: template.id,
      domain: template.domain,
      to: renderedTo,
      cc: renderedCc,
      subject: renderedSubject,
      body: renderedBody,
      renderedBody,
      renderedSubject,
      metadata: { ...variables },
      dogmaticRuleRef: template.dogmaticRuleRef,
    };
  }
}

export const emailTemplateEngine = EmailTemplateEngine.getInstance();
