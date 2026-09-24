---
name: hyperion-agent-swarm
description: Orquestar, supervisar y comandar el Enjambre Multi-Agente Jerárquico de 3 Niveles en Hyperion V5 (Master Orchestrator, 4 Subjefes de Dominio y 16 Ejecutores Tácticos con simetría 4x4). Usar cuando se requiera ejecutar metas complejas de alto nivel, verificar salud del enjambre, operar en los espacios aislados de la IA (Virtual Chrome 9907 y Desktop 3 AI Sandbox) o inspeccionar eventos en tiempo real.
---

# 🐝 Hyperion Multi-Agent Swarm — Manual Operativo y de Orquestación

Este manual instruye a agentes de IA y operadores humanos sobre cómo comandar el **Enjambre Multi-Agente Jerárquico de 3 Niveles** de Hyperion V5, preservando la economía radical de tokens (<250 tokens por turno o 0 tokens en Tier 0), respetando la soberanía de los espacios del usuario y activando la auto-curación multinivel ante incidentes.

---

## 🏛️ 1. Pirámide de Mando de 3 Niveles (Simetría Perfecta 4x4)

```text
                     👑 [NIVEL 1] MASTER ORCHESTRATOR
                    /         |              |          \
      🌐 [NIVEL 2] WEB     🖥️ DESKTOP    📱 MOBILE   💼 ENTERPRISE
     (ChiefWebOfficer)   (ChiefDesktop) (ChiefMobile) (ChiefEnterprise)
        /  |  |  \          /  |  |  \      /  |  |  \      /  |  |  \
     [NIVEL 3: 16 EJECUTORES TÁCTICOS ESTANDARIZADOS DE ACCIÓN DETERMINISTA (<250ms)]
```

### Nivel 1: Master Orchestrator (Apex Commander)
- Gobierna la **Cascada Cognitiva de 4 Tiers**:
  - **Tier 0 Playbook Fast-Path**: Coincidencia exacta con playbooks precompilados (**0 tokens de razonamiento**).
  - **Tier 1 Delta Repair**: Reparación quirúrgica de selectores o coordenadas (<500 tokens).
  - **Tier 2 Swarm DAG + Saga**: Descomposición multi-agente con rollback y transacciones compensatorias.
  - **Tier 3 Auto-Synthesis**: Síntesis automática del flujo ejecutado en un nuevo playbook reusable.
- Administra el **`AgentBlackboard`** para intercambio de datos en memoria entre superficies (OTPs, vouchers, balances).
- Asigna un `traceId` universal e inmutable a cada ciclo de orquestación.

### Nivel 2: Los 4 Subjefes de Dominio (Domain Subchiefs)
1. **`ChiefWebOfficer`**: Comanda Chrome CDP (dinámico, ~9905), la Capa Manus V5, el limpiador `OverlayReaperExecutor`, flujos B2B y el **Chrome Virtual Headless (:9907)**.
2. **`ChiefDesktopOfficer`**: Comanda Win32 OS (dinámico, ~9903), la **Regla 18 de Escritorios Virtuales**, el **Escritorio 3 (AI Sandbox)**, scancodes DirectInput y el `ProcessJanitorExecutor`.
3. **`ChiefMobileOfficer`**: Comanda Android Artemis ADB (dinámico, ~9906), el **Escudo de Sigilo Bancario Zero-Disconnect**, auto-wake/unlock, gestos biomecánicos y extracción quirúrgica de comprobantes/OTP.
4. **`ChiefEnterpriseOfficer`**: Comanda Odoo 18 RPC (conciliaciones 1:1, Regla 14 filtro departed), Outlook Desktop MAPI (Regla 12: `.Reply()` estricto, cero `.Save()`), Star Micronics TSP100III (Regla 17) y la Bóveda Cifrada AES-256-GCM.

### Nivel 3: Los 16 Ejecutores Tácticos (Simetría 4x4)
Acciones atómicas deterministas ejecutadas en < 250 ms:
- **Web**: `ManusOverlayExecutor`, `OverlayReaperExecutor`, `B2bWebExecutor`, `VirtualChromeExecutor`.
- **Desktop**: `VirtualDesktopExecutor` (VD3), `DirectInputExecutor`, `MultiScaleVisionExecutor`, `ProcessJanitorExecutor`.
- **Mobile**: `BankingShieldExecutor`, `HardwareStateExecutor`, `TouchBiomechanicalExecutor`, `MediaOtpSnifferExecutor`.
- **Enterprise**: `OdooAccountingExecutor`, `OutlookComExecutor`, `StarReceiptExecutor`, `AssetVaultExecutor`.

Consulta el índice completo de dossiers en: [`.agents/agents/README.md`](file:///c:/Hyperion%20V5/.agents/agents/README.md).

---

## 🚀 2. Despacho de Metas de Alto Nivel (Macro Goals)

### Vía TypeScript / API Interna
```typescript
import { masterOrchestrator } from 'src/agents/chief/MasterOrchestrator.js';

const result = await masterOrchestrator.orchestrateGoal({
  goal: 'Extraer comprobante de pago de WhatsApp y conciliar factura en Odoo',
  context: { partnerId: 4311, invoiceId: 1054 }
});

console.log(`Éxito: ${result.success}, Traza: ${result.traceId}, Pasos: ${result.stepsExecuted}/${result.totalPlannedSteps}`);
```

### Vía REST API (Mission Control Pilot :9100)
```bash
# Despachar meta al enjambre
curl -X POST http://127.0.0.1:9100/api/swarm/orchestrate \
  -H "Content-Type: application/json" \
  -d '{"goal": "Limpiar zombies y purgar capas viejas", "context": {}}'
```

---

## 🩺 3. Monitoreo de Salud y Matriz de Estado

Para auditar el estado y la latencia de cada dominio del enjambre:

```bash
# Obtener matriz completa de salud de los 4 Subjefes
curl http://127.0.0.1:9100/api/swarm/status
```

**Respuesta de ejemplo:**
```json
{
  "success": true,
  "matrix": {
    "web": { "domain": "web", "status": "HEALTHY", "surfaceReady": true, "latencyMs": 4 },
    "desktop": { "domain": "desktop", "status": "HEALTHY", "surfaceReady": true, "latencyMs": 2 },
    "mobile": { "domain": "mobile", "status": "HEALTHY", "surfaceReady": true, "latencyMs": 18 },
    "enterprise": { "domain": "enterprise", "status": "HEALTHY", "surfaceReady": true, "latencyMs": 1 }
  },
  "overall": "HEALTHY",
  "virtualChrome": { "active": true, "port": 9907 }
}
```

---

## 👻 4. Operación en los Espacios Aislados de la IA

Para no perturbar a the user mientras trabaja en sus escritorios 1 y 2 o en su navegador personal:

### A. Chrome Virtual Headless (Puerto 9907)
- Lanzar o consultar Chrome Virtual:
  ```bash
  # Encender Chrome Virtual aislado
  curl -X POST http://127.0.0.1:9100/api/swarm/virtual-chrome \
    -H "Content-Type: application/json" \
    -d '{"action": "launch", "port": 9907}'
  ```
- Este navegador corre con perfil aislado en `.hyperion/profiles/virtual_headless_port_9907/` sin ventanas visibles ni colisiones de *SingletonLock*.

### B. Windows Virtual Desktop 3 (AI Sandbox)
- Para mover consolas de prueba, emuladores o herramientas de fondo al Escritorio 3:
  ```typescript
  import { chiefDesktopOfficer } from 'src/agents/subchiefs/ChiefDesktopOfficer.js';
  await chiefDesktopOfficer.executeDirective({ action: 'switch_to_ai_sandbox' });
  ```

---

## 🧹 5. Protocolo de Auto-Higiene y Purgado de Capas DOM

Cuando se han abierto múltiples overlays o se requiere reciclaje de memoria V8:

```bash
curl -X POST http://127.0.0.1:9100/api/swarm/reap-overlays
```

Esto ejecuta `OverlayReaperExecutor.purgeStaleOverlays()`, removiendo elementos con `z-index > 999999` y restableciendo `window.__HY_MANUS_SINGLETON`.

---

## 📡 6. Transmisión de Eventos en Tiempo Real

El bus de eventos en memoria (`AgentEventBus`) publica los hitos de ejecución tanto internamente como hacia la interfaz gráfica de Mission Control Pilot a través del canal Socket.IO `swarm:event`.

Eventos emitidos:
- `swarm:plan_started`: Inicio del plan DAG con `traceId` y lista de pasos.
- `swarm:step_executed`: Ejecución exitosa de un paso táctico por un Subjefe.
- `swarm:step_failed`: Fallo de un paso y activación del ciclo `selfHeal()`.
- `swarm:self_healed`: Auto-recuperación exitosa de un Subjefe.
- `swarm:plan_completed`: Finalización del plan con resumen consolidado.
