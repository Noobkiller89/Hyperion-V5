import { describe, it, expect } from 'vitest';
import { UiaTreeEngine, UiaNode } from '../src/desktop/UiaTreeEngine.js';

describe('🌲 UiaTreeEngine — UIAutomation Hierarchy Inspector', () => {
  const engine = UiaTreeEngine.getInstance();

  const mockTree: UiaNode = {
    id: 'root-1',
    name: 'AERA Contabilidad - Odoo Desktop Client',
    controlType: 'Window',
    rect: { left: 100, top: 50, right: 1100, bottom: 850, width: 1000, height: 800 },
    isEnabled: true,
    children: [
      {
        id: 'pane-toolbar',
        name: 'Main Toolbar',
        controlType: 'Pane',
        rect: { left: 100, top: 50, right: 1100, bottom: 100, width: 1000, height: 50 },
        isEnabled: true,
        children: [
          {
            id: 'btn-save',
            name: 'Save Voucher',
            controlType: 'Button',
            automationId: 'btn_save_voucher',
            rect: { left: 120, top: 60, right: 220, bottom: 90, width: 100, height: 30 },
            isEnabled: true,
            isKeyboardFocusable: true,
          },
          {
            id: 'btn-print',
            name: 'Star TSP100 Print',
            controlType: 'Button',
            automationId: 'btn_print_thermal',
            rect: { left: 240, top: 60, right: 360, bottom: 90, width: 120, height: 30 },
            isEnabled: true,
            isKeyboardFocusable: true,
          },
        ],
      },
      {
        id: 'edit-ref',
        name: 'Reference Number',
        controlType: 'Edit',
        automationId: 'txt_reference',
        rect: { left: 150, top: 150, right: 450, bottom: 180, width: 300, height: 30 },
        isEnabled: true,
        isKeyboardFocusable: true,
        value: 'PCU/2026/00142',
      },
      {
        id: 'cloaked-offscreen',
        name: 'Background Service',
        controlType: 'Button',
        rect: { left: -32000, top: -32000, right: -31800, bottom: -31900, width: 200, height: 100 },
        isEnabled: true,
      },
    ],
  };

  it('TEST-5.6.1: should extract and flatten only interactive visible nodes', () => {
    const interactive = engine.flattenInteractiveNodes(mockTree);
    expect(interactive).toHaveLength(3); // Save Voucher, Star TSP100 Print, Reference Number (ignores Window, Pane, and cloaked node)
    expect(interactive.some((n) => n.name === 'Save Voucher')).toBe(true);
    expect(interactive.some((n) => n.name === 'Star TSP100 Print')).toBe(true);
    expect(interactive.some((n) => n.name === 'Reference Number')).toBe(true);
    expect(interactive.some((n) => n.name === 'Background Service')).toBe(false);
  });

  it('TEST-5.6.2: should locate elements by accessible name or automationId', () => {
    const saveBtn = engine.findElement(mockTree, 'save');
    expect(saveBtn?.name).toBe('Save Voucher');
    expect(saveBtn?.controlType).toBe('Button');

    const printBtn = engine.findElement(mockTree, 'btn_print_thermal');
    expect(printBtn?.name).toBe('Star TSP100 Print');

    const notFound = engine.findElement(mockTree, 'non_existent_id');
    expect(notFound).toBeNull();
  });

  it('TEST-5.6.3: should convert UIA nodes into VectorElement SOM objects for vision engine', () => {
    const interactive = engine.flattenInteractiveNodes(mockTree);
    const vectorElements = engine.toVectorElements(interactive, 1920, 1080);

    expect(vectorElements).toHaveLength(3);
    const first = vectorElements[0];
    expect(first.surface).toBe('desktop');
    expect(first.interactive).toBe(true);
    expect(first.role).toBe('button');
    expect(first.normalizedBbox.u).toBeCloseTo(120 / 1920);
    expect(first.normalizedBbox.v).toBeCloseTo(60 / 1080);
    expect(first.color).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
