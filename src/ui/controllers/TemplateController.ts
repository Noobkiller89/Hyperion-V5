import { Request, Response } from 'express';
import { emailTemplateEngine, EmailTemplate } from '../../workflow/EmailTemplateEngine.js';
import { logger } from '../../core/Logger.js';

export class TemplateController {
  public static list(req: Request, res: Response): void {
    try {
      const domain = req.query.domain as any;
      const tag = req.query.tag as string | undefined;
      const templates = emailTemplateEngine.listTemplates(domain, tag);
      res.json({ success: true, count: templates.length, templates });
    } catch (err: any) {
      logger.error('TEMPLATE_CTRL', `Failed to list templates: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static get(req: Request, res: Response): void {
    try {
      const { id } = req.params;
      const template = emailTemplateEngine.getTemplate(id);
      if (!template) {
        res.status(404).json({ success: false, error: `Template not found: ${id}` });
        return;
      }
      res.json({ success: true, template });
    } catch (err: any) {
      logger.error('TEMPLATE_CTRL', `Failed to get template: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static render(req: Request, res: Response): void {
    try {
      const { templateId, variables, overrides } = req.body;
      if (!templateId || !variables) {
        res.status(400).json({ success: false, error: 'Missing templateId or variables in payload' });
        return;
      }

      const rendered = emailTemplateEngine.renderTemplate(templateId, variables, overrides);
      res.json({ success: true, rendered });
    } catch (err: any) {
      logger.error('TEMPLATE_CTRL', `Render error: ${err.message}`);
      res.status(400).json({ success: false, error: err.message });
    }
  }

  public static save(req: Request, res: Response): void {
    try {
      const template = req.body as EmailTemplate;
      if (!template.id || !template.name || !template.subjectTemplate || !template.bodyTemplate) {
        res.status(400).json({ success: false, error: 'Invalid template structure. Missing required fields.' });
        return;
      }

      const saved = emailTemplateEngine.saveTemplate(template);
      res.json({ success: true, template: saved });
    } catch (err: any) {
      logger.error('TEMPLATE_CTRL', `Save error: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static delete(req: Request, res: Response): void {
    try {
      const { id } = req.params;
      const ok = emailTemplateEngine.deleteTemplate(id);
      res.json({ success: ok });
    } catch (err: any) {
      logger.error('TEMPLATE_CTRL', `Delete error: ${err.message}`);
      res.status(500).json({ success: false, error: err.message });
    }
  }
}
