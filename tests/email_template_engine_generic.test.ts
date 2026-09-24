import { describe, it, expect } from 'vitest';
import { emailTemplateEngine } from '../src/workflow/EmailTemplateEngine.js';

describe('EmailTemplateEngine (generic behaviour, no installation-specific templates)', () => {
  it('ships a neutral sample template on a fresh install', () => {
    const ids = emailTemplateEngine.listTemplates().map((t: any) => t.id);
    expect(ids).toContain('outlook:sample_followup');
  });

  it('renders a template replacing every variable', () => {
    const out = emailTemplateEngine.renderTemplate('outlook:sample_followup', { name: 'Ana', topic: 'the invoice' });
    expect(out.renderedSubject).toBe('Follow-up: the invoice');
    expect(out.renderedBody).toContain('Hello Ana');
    expect(out.renderedBody).toContain('the invoice');
  });

  it('rejects a render with missing variables and names them', () => {
    expect(() => emailTemplateEngine.renderTemplate('outlook:sample_followup', { name: 'Ana' })).toThrow(/Missing required variables: topic/);
  });

  it('rejects an unknown template id', () => {
    expect(() => emailTemplateEngine.renderTemplate('outlook:does_not_exist', {})).toThrow(/not found/);
  });
});
