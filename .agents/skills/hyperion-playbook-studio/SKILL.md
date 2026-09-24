---
name: hyperion-playbook-studio
description: Grabar flujos de trabajo repetitivos, sintetizar playbooks automatizados, ejecutar acciones push-button de 0 tokens con PlaybookRuntime, aplicar auto-curación quirúrgica con DeltaRepairEngine (<500 tokens), y supervisar la paleta de Mission Control Pilot UI en su puerto dinámico (base 9900).
---

# ⚡ Hyperion Playbook Studio & Tactical Macros — Master Runbook

Este runbook instruye al agente sobre la filosofía **"Push-Button" ("Como aplastar botones")** de Hyperion V5: cómo convertir secuencias de exploración cognitiva en macros deterministas de ejecución en sub-250ms con **0 tokens de inferencia** y **auto-reparación quirúrgica**.

---

## 🛑 1. La Ley Dogmática del Push-Button (0 Tokens)
* Si una tarea ya fue resuelta con éxito una vez, la IA tiene **ESTRICTAMENTE PROHIBIDO volver a re-explorarla desde cero**.
* No analizar árboles DOM de 200,000 caracteres ni consumir capturas de pantalla si existe un playbook compilado.
* **1 Botón = 1 Acción Completa Determinista**: Ejecución directa vía `omni_playbook_run(name, params)` o `omni_button_press(button)`.

---

## 🔧 2. Motor de Auto-Reparación: `DeltaRepairEngine` (<500 Tokens)
Cuando una interfaz web, desktop o móvil muta (desfase de badges, delay de red, ventana oculta en escritorio virtual o modal inesperado), `DeltaRepairEngine` interviene en caliente:

### Estrategias de Reparación Quirúrgica:
1. **`badge_remap`**: Corrige el `[sid]` desplazado comparando la firma semántica (`tag`, `role`, `text`) en la Capa Manus.
2. **`timeout_extension`**: Aplica retroceso exponencial acotado para elementos lentos en responder.
3. **`desktop_focus_fallback`**: En cumplimiento de la **Regla 18** (the user en Escritorios 1 y 2), conmuta al escritorio virtual adecuado y espera la estabilización DWM.
4. **`selector_shift`**: Mapea selectores caídos usando el árbol vectorial SOM-V normalizado.
5. **`modal_dismiss`**: Detecta modales bloqueantes (`.modal-backdrop`, SweetAlert) y despacha `Escape` antes del clic.
6. **`shadow_root_pierce`**: Perfora Shadow DOMs encapsulados.

### Linaje y Control de Versiones:
* Cada hot-patch genera un respaldo `.bak.<timestamp>` y archiva la versión en `.hyperion/learned_skills/playbooks/.history/<nombre>.v<timestamp>.ts`.
* Registro cronológico en `<nombre>.lineage.jsonl`.
* Reversión instantánea disponible vía `omni_playbook_rollback(name)`.

---

## 💼 3. Catálogo de Playbooks B2B de Producción Precompilados

| Playbook | Superficie | Reglas Maestras Aplicadas | Parámetros Aceptados | Ahorro |
|---|---|---|---|---|
| **`odoo_monthly_statement`** | Odoo 18 RPC | **Reglas 9, 14**: Solo plantilla nativa Odoo, exclusión estricta de `DEPARTED` (Martini, Slepski fuera), lotes de 10. | `month`, `batchSize`, `excludeDeparted` | **~9,200 tokens** |
| **`whatsapp_dispatch_receipt`** | Web + Star TSP100 | **Reglas 12, 17**: Rollo continuo `72mm x Receipt`, RUC `<RUC>`, feed 12mm, verificación de idempotencia 24h. | `recipient`, `memberName`, `amount`, `invoiceNumber` | **~8,400 tokens** |
| **`banking_voucher_pipeline`** | Artemis + Win32 | **Reglas 2, 8**: Imputación a `BNK1` the bank, máscara `BankingShieldEngine` activa para no cerrar ADB. | `bank`, `journalCode`, `minAmount` | **~11,500 tokens** |
| **`system_sandbox_sanitizer`** | Trinity System | **Reglas 18, 19**: Sanitización de Virtual Chrome (dinámico, ~9907), Escritorio 3 (AI Sandbox), cero `taskkill` en Chrome del usuario. | *(ninguno)* | **~6,800 tokens** |
| **`outlook_thread_reply`** | Enterprise Outlook | **Regla 12**: Búsqueda del correo original en Inbox, invocación estricta de `.Reply()`, prohibición absoluta de `.Save()`, Outbox==0. | `threadKeyword`, `replyBody`, `recipient` | **~7,500 tokens** |

---

## 🛠️ 4. Herramientas MCP para el Agente

```typescript
// 1. Listar todos los playbooks disponibles
await omni_playbook_list();

// 2. Ejecutar un playbook con parámetros e inyección de auto-reparación
await omni_playbook_run({
  name: 'odoo_monthly_statement',
  params: { month: 'September 2026', excludeDeparted: true }
});

// 3. Forzar auto-reparación en un playbook roto
await omni_playbook_repair({
  name: 'whatsapp_dispatch_receipt',
  error: 'Element [12] not found in DOM',
  context: { expectedTarget: 12, actualTarget: 15 }
});

// 4. Consultar métricas de ahorro de tokens y ROI
await omni_playbook_metrics();

// 5. Revertir a la versión anterior si un parche no satisface
await omni_playbook_rollback({ name: 'odoo_monthly_statement' });
```

---

## ⚡ 5. Power-Grid de Puertos en Cascada Dinámica (base 9900..9908)
El sistema opera estrictamente en la cuadrícula contigua, base dinámica 9900:
* **`9900`**: Mission Control Pilot UX & Dashboard (Botonera Táctica Web)
* **`9901`**: Backend Core API
* **`9902`**: Master Orchestrator / SurfaceRouter / EventBus
* **`9903`**: Win32 Desktop Bridge (12 REST APIs)
* **`9904`**: Terminal Admin Elevated Worker (UIPI Bypass)
* **`9905`**: Chrome CDP Primary (Capa Manus Dinámica)
* **`9906`**: Android ADB Proxy (Google Artemis Stream)
* **`9907`**: Virtual Chrome Headless (Dedicado para la IA en segundo plano)
* **`9908`**: SSE Real-time Agent Event Stream

---

## 📊 6. Telemetría y Diario de Auditoría
* Cada ejecución de un playbook se registra en:
  * `.hyperion/learned_skills/telemetry/token_savings_ledger.jsonl`
  * `.hyperion/learned_skills/telemetry/repair_audit.jsonl`
  * `configs/WORKFLOW_USER_JOURNAL.md`
