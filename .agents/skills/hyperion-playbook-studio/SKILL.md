---
name: hyperion-playbook-studio
description: Grabar flujos de trabajo repetitivos, sintetizar playbooks automatizados y compilar botones tácticos precompilados para la paleta de Mission Control Pilot UI. Usar para transformar tareas complejas de varios pasos en operaciones push-button de 0 tokens.
---

# Hyperion Playbook Studio & Tactical Macros — Master Runbook

Este runbook instruye al agente sobre la filosofía "Push-Button" de Hyperion V5: cómo convertir secuencias de exploración cognitiva en macros deterministas de ejecución en sub-250ms.

## 1. La Filosofía de Ahorro Extremo de Tokens

- La IA no debe re-explorar ni analizar árboles de DOM de 200,000 caracteres para acciones que el usuario o el sistema ya conocen.
- **1 Botón = 1 Acción Completa Determinista**:
  Una vez que se identifica la secuencia de interacción óptima (por ejemplo, "Calibrar Recibo Star TSP100" o "Reconciliar Factura Proveedor 1:1"), se sintetiza como un playbook TypeScript en `.hyperion/learned_skills/playbooks/`.

## 2. Síntesis y Compilación de Playbooks

- El módulo `PlaybookSynthesizer` (`src/core/PlaybookSynthesizer.ts`) convierte un plan de pasos en un playbook ejecutable:
  ```typescript
  import { playbookSynthesizer } from '../core/PlaybookSynthesizer.js';

  const playbookCode = playbookSynthesizer.synthesize({
    id: 'emitir_comprobante_odoo',
    title: 'Emitir Comprobante Odoo POS',
    description: 'Navega a la orden activa, valida el total y dispara la impresión térmica',
    surface: 'web',
    steps: [
      { action: 'click', target: 'badge:14', description: 'Botón Validar Pago' },
      { action: 'wait', target: '400ms' },
      { action: 'click', target: 'badge:22', description: 'Botón Imprimir Recibo' }
    ]
  });
  ```
- Al compilarse, el botón táctico queda inmediatamente disponible en:
  1. La paleta web interactiva de **Mission Control Pilot UI** (`http://127.0.0.1:9100`).
  2. La herramienta MCP `omni_button_press(button_id)`.

## 3. Registro y Auditoría en el Diario de Workflow

- Cada ejecución de una macro táctica se archiva en:
  - `.hyperion/workflows/workflow_journal.jsonl`: Registro cronológico persistente.
  - `configs/WORKFLOW_USER_JOURNAL.md`: Bitácora formateada para lectura humana y digest diario.
- El sincronizador `WorkflowDocSync` propaga automáticamente los nuevos eventos relevantes a los documentos de contexto de AERA SYSTEM sin intervención manual.
