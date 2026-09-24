# Auditoría Hyperion V5: Plan Maestro vs. Realidad del Código

> Generado el 2026-09-22. Metodología: para cada una de las 10 fases de `_docs/implementation_plans/MASTER_IMPLEMENTATION_PLAN.md`, se verificó lo que el plan declara "✅ COMPLETADO" leyendo el código fuente real y las pruebas reales (no se confió en los checkmarks del documento). Cada hallazgo cita archivo:línea concreto.

## Resumen ejecutivo

De 10 fases auditadas, **7 tienen al menos un hallazgo real** (código que no hace lo que el plan/los tests dicen que hace). El más grave es **FASE 9**: varias funciones de "verificación" (WhatsApp, Gmail) atrapan sus propios errores y devuelven éxito de todas formas — sus tests estructuralmente no pueden fallar aunque la integración esté 100% rota. El más ya conocido es **FASE 5**: el "Puente Win32" nunca tuvo servidor HTTP real.

**Ya arreglado en esta sesión** (no requiere acción, incluido aquí solo como contexto):
- Migración completa de puertos de base 9000 → 9900 (cascada dinámica).
- Bug de codificación UTF-8/paréntesis en `START_HYPERION_ADMIN.bat` que cerraba la consola al instante.
- Unificación de las 3 conexiones CDP duplicadas (`ChromeConnection`, `ManusOverlayEngine`, `CdpSuperpowers`) en una sola.
- Auto-inyección de Manus y auto-conexión CDP al detectar Chrome vivo (vía polling de telemetría cada 2.5s).
- Auto-lanzamiento de Chrome aislado cuando no hay ninguno corriendo.

---

## 🔴 Crítico

### 0. Solo 3 de los 9 puertos del "Power-Grid" tienen un servidor real (todas las fases)
**Dónde**: `src/core/DynamicPortManager.ts` (`SURFACE_ORDER`, 9 superficies) contrastado contra búsqueda exhaustiva de `createServer`/`.listen(`/`http.` para cada una.

**Qué pasa**: De las 9 superficies declaradas en la cascada de puertos, verificado uno por uno:

| Puerto | Superficie | ¿Servidor real? | Evidencia |
|---|---|---|---|
| 9900 | Mission Control (frontend) | ✅ Real | `MissionControlServer.ts` sí hace `.listen()` |
| 9901 | Backend Core API | ❌ Ficticio | Cero referencias fuera de la etiqueta/allocator |
| 9902 | Master Orchestrator / EventBus | ❌ Ficticio | `MasterOrchestrator.ts` es una clase en memoria pura, cero `createServer`/`listen`/`http.` |
| 9903 | Desktop Bridge (Superpoderes Windows) | ❌ Ficticio | Ya documentado — `pyautogui_worker.py` no tiene servidor; todo pasa por spawn-por-comando |
| 9904 | Terminal Admin (CLI con permisos admin) | ❌ Ficticio | `AdminTerminalWorker.start()` (que sí crea un `http.createServer`) **nunca se llama en ningún lado** — el uso real es `adminTerminalWorker.executeCommand()` importado directo en el mismo proceso, sin pasar por HTTP ni por el puerto |
| 9905 | Chrome CDP visible (Hyperion) | ✅ Real | Chrome real lanzado por `ChromeLauncher` |
| 9906 | Android ADB Proxy | ❌ Ficticio | `PortsController.ts:29` ya lo reconoce internamente: sustituye este puerto por `config.android.adb_port` (5037) porque el ADB real nunca usa el puerto de la cascada |
| 9907 | Virtual Chrome (headless para la IA) | ✅ Real | `VirtualChromeEngine` sí lanza un Chrome real cuando se invoca |
| 9908 | SSE Event Stream | ❌ Ficticio | Cero ocurrencias de `text/event-stream`/`EventSource` en todo `src/` — no existe ni como esbozo |

**Resultado: 6 de 9 (67%) son solo una etiqueta y un número de puerto reservado, sin ningún proceso escuchando ahí jamás.** Esto no es un bug puntual — es que la "Power-Grid de 9 Puertos Consecutivos", el concepto arquitectónico repetido en CLAUDE.md, el master plan, y las 9 skills/personas de `.agents/`, describe una arquitectura de microservicios que **nunca se construyó como tal**. Lo que sí funciona (Mission Control, Chrome visible, Chrome virtual) funciona bien — pero el resto (backend separado, orquestador en red, terminal admin por HTTP, proxy ADB, stream SSE) es aspiracional.

**Por qué importa más que los hallazgos individuales de abajo**: explica de raíz por qué el panel de Mission Control muestra "OFFLINE" en Desktop/Mobile incluso arreglando la conexión de Chrome — no es que falte "encender" esos servicios, es que esos servicios no existen para encender.

**Remediación**: Ver el Plan de Remediación en Fases (`PLAN_DE_REMEDIACION_FASES.md`) — Fase R1.

### 1. Las "verificaciones" de WhatsApp y Gmail no pueden fallar nunca (FASE 9)
**Dónde**: `src/browser/tools/WhatsAppTools.ts:229-234`, `src/browser/tools/GmailTools.ts:39-107` y `:145-150`.

**Qué pasa**: Cada paso de `sendGmail()` está envuelto en try/catch con comentarios como `// En entorno sin CDP live, continuar a modo tolerante`, y la función devuelve `success: true, verified: true` **sin importar si algo realmente funcionó**. `auditDeliveryToast()` tiene un `return true` en el catch y OTRO `return true // Fallback optimista` al final del bucle — no existe ningún camino de código que devuelva `false`. Igual con `auditDoubleCheck()` de WhatsApp: si CDP falla, asigna `lastState = 'delivered'` de todas formas.

**Por qué importa**: Los tests `TEST-9.1`, `TEST-9.5`, `TEST-9.6` "verifican" envío de WhatsApp/Gmail — pero como las funciones simulan éxito en el catch, esos tests pasan en verde **aunque la automatización real de WhatsApp/Gmail esté completamente rota**. Es el peor tipo de bug: falsa sensación de seguridad.

**Remediación**: Que `auditDoubleCheck`/`auditDeliveryToast` devuelvan `false`/`success:false` cuando la evaluación CDP falla de verdad. Agregar un flag explícito de "modo simulación/offline" separado, para que los tests puedan optar por resultados simulados sin enmascarar fallos reales de integración.

---

## 🟠 Importante

### 2. El "Puente de Escritorio Win32" nunca tuvo servidor HTTP (FASE 5)
**Dónde**: `src/desktop/DesktopBridgeClient.ts` (cliente completo, 12 métodos) vs. `src/desktop/py_bridge/pyautogui_worker.py` (cero `bind`/`listen`/servidor).

**Qué pasa**: El cliente llama a `http://127.0.0.1:9903/...` en sus 12 métodos, pero **nada en el proyecto escucha en ese puerto**. Cada método tiene try/catch que cae automáticamente a `PyAutoGuiEngine`/`Win32Superpowers` (que sí funcionan, vía spawn de Python por comando). El test `desktop_bridge_12_api.test.ts` acepta tanto el modo `PORT_9003_REST` como `PYAUTOGUI_FALLBACK` como válidos — **nunca puede fallar** aunque el servidor REST sea inexistente (que lo es).

**Por qué importa**: La documentación entera (CLAUDE.md, planes, agentes) describe un "puente REST de 12 endpoints" que no existe. Todo funciona hoy solo porque el fallback a PyAutoGUI es real y bueno — pero el diseño documentado es ficción.

**Remediación**: Documentar `DesktopBridgeClient` como lo que realmente es (un wrapper de resiliencia sobre PyAutoGUI/Win32Superpowers, no un cliente REST a un servidor real), o construir el microservicio HTTP de verdad. Reescribir el test para que falle si el endpoint primario no responde en modo "live".

### 3. Las herramientas de Manus no están en el catálogo principal de MCP (FASE 3)
**Dónde**: `src/mcp/McpToolRegistry.ts` (sin `overlay_`/`manus_`) vs. `src/index.ts:634-644` (`omni_overlay_inject/get/clear`, registro paralelo separado).

**Qué pasa**: Un agente de IA que descubre herramientas vía el catálogo principal (`McpToolRegistry.ts`) nunca ve las herramientas de Manus — viven en un segundo camino de registro en `index.ts`, además de duplicarse otra vez como `BrowserOverlayTools.ts`/`CdpNativeTools.ts` sin ninguna registrada en absoluto.

**Remediación**: Unificar en un solo catálogo, o eliminar los wrappers muertos (`BrowserOverlayTools`/`CdpNativeTools` para overlay) si `omni_overlay_*` es el camino real.

### 4. "Self-Healing" del Preflight Installer es solo un log, no auto-reparación (FASE 10)
**Dónde**: `src/index.ts:1076-1081`.

**Qué pasa**: El comentario dice "Background Non-Blocking Preflight Audit (Self-Healing)", pero el código solo **avisa** al usuario que corra `--setup` a mano — nunca llama `autoInstallAll()` por sí solo. La auto-instalación real solo ocurre si se pasa `--setup`/`--install-tools` explícitamente.

**Remediación**: Cambiar el comentario/log para reflejar que es solo auditoría, no auto-reparación — o implementar la auto-reparación real si es lo que se quiere.

### 5. Variables de entorno de Antigravity son código muerto (FASE 10)
**Dónde**: `configs/antigravity_mcp_config.json` (`HYPERION_PORT_MODE`, `HYPERION_CASCADE_BASE_PORT`) — cero referencias en `src/`.

**Qué pasa**: Ya se sabía de esta sesión que nadie lee estas variables; el audit confirma que **sigue siendo cierto**. `DynamicPortManager` solo obedece flags de CLI (`--cascade`/`--manual`), nunca variables de entorno.

**Remediación**: O se conecta `DynamicPortManager` para leer esas env vars, o se eliminan del template de config de Antigravity para no prometer algo que no hace nada.

### 6. "Certificación Multi-IDE" es solo validación de JSON (FASE 10)
**Dónde**: `tests/e2e/multi_ide_mcp.test.ts:8-33`.

**Qué pasa**: El test solo verifica que 4 archivos de config JSON parseen y tengan un array `tools` con ≥10 entradas. Nunca lanza Antigravity/Cursor/VS Code real ni prueba el handshake MCP contra ellos. "Certificado contra Antigravity IDE, Cursor/Windsurf y VS Code" no está verificado más allá de "el JSON es válido".

**Remediación**: Cambiar el lenguaje de "certificado" a "esquema de config validado" hasta que exista una prueba real de handshake cruzado.

---

## 🟡 Menor / Cosmético

### 7. ~~Conteo de herramientas CDP no coincide con lo prometido~~ — CORREGIDO: el hallazgo original era incompleto (ver FASE R4)
**Dónde (hallazgo original)**: `McpToolRegistry.ts:368-505` expone 14 herramientas `browser_*`; el plan promete "20+"/"25+".

**Por qué era incompleto**: solo se contaron las `browser_*` de `McpToolRegistry.ts` en aislamiento. Un reconteo posterior (FASE R4 del plan de remediación) deduplicando nombres entre `index.ts`, `McpToolRegistry.ts` y `McpMenuRegistry.ts` encontró **27 herramientas CDP/browser/overlay únicas** en total — la promesa de "20+"/"25+" es honesta a nivel de catálogo completo. Sí se encontraron y corrigieron 3 nombres anunciados en el catálogo de *discovery* (`getToolsCatalog()`) sin `case` real en el dispatch (`omni_overlay_click`, `omni_overlay_highlight` — implementados de verdad; `omni_overlay_elements` — era duplicado de `omni_overlay_get`, ya real, corregido en el catálogo).

**Pendiente real**: mejorar `cdp_native_tools.test.ts`, que solo hace `typeof x === 'function'` sobre sus métodos — nunca ejecuta ninguno contra una página real (ver FASE R5 del plan de remediación).

### 8. Guarantía de "stdio puro" nunca se verificó con una prueba real (FASE 1)
**Dónde**: `tests/stdio_purity.test.ts` no existe. Los IDs `TEST-1.1`-`1.4` fueron reutilizados en `tests/phase1_foundations.test.ts` para asserts sin relación (Config, TokenEconomizer, etc).

**Remediación**: Escribir una prueba real que arranque el servidor compilado, mande un frame JSON-RPC por stdin, y confirme que cada línea de stdout es JSON válido sin bytes sueltos — esto es estructuralmente crítico para que el protocolo MCP-sobre-stdio funcione en absoluto.

### 9. Documentación de rangos de puertos desactualizada dentro del propio plan (FASE 2)
**Dónde**: `_docs/implementation_plans/MASTER_IMPLEMENTATION_PLAN.md` líneas ~701-705 todavía describen rangos estáticos viejos (Chrome 9222-9230, UI 9100-9110) en vez de la cascada dinámica base 9900 ya vigente.

**Remediación**: Actualizar esa tabla específica del plan (deuda menor, ya se corrigieron las tablas de puertos "vivas" en CLAUDE.md/README/MANUAL/BIBLIOTECA esta sesión).

### 10. Árbol de archivos del plan no coincide con nombres reales (FASE 6)
**Dónde**: El plan menciona `src/mobile/tools/MobileTools.ts` y `tests/adb_connectivity.test.ts`; el código real usa `ArtemisSuperpowers.ts`, `ArtemisRunner.ts`, etc. — funcionalmente equivalente, solo nombres distintos.

**Remediación**: Actualizar el árbol de archivos del plan para que describa rutas reales.

### 11. IDs de test de FASE 7 no coinciden con el plan
**Dónde**: El plan pide `TEST-7.1/7.2/7.3`; no existen con esos nombres, aunque `tests/meta_tools_router.test.ts` cubre la misma funcionalidad con otro naming.

**Remediación**: Renombrar o solo actualizar la trazabilidad del plan — la cobertura funcional ya existe.

---

## ✅ Fases sin hallazgos (verificado, no solo declarado)

- **FASE 8 (Playbook Studio / Delta Repair)**: la auto-reparación es genuinamente automática y cerrada en un solo ciclo (`PlaybookRuntime.ts:135-196` detecta fallo → repara → reintenta en la misma llamada). Los 5 endpoints REST están montados de verdad. Sin gaps.
- Las conexiones singleton de ADB (`AdbClient`) y Desktop Bridge (`DesktopBridgeClient`) en sí mismas — sin duplicación, a diferencia del bug de Chrome CDP que ya se arregló.

---

## Orden de prioridad sugerido

1. **#1 (Crítico)** — Gmail/WhatsApp fingiendo éxito. Esto puede estar ocultando fallos reales de negocio ahora mismo.
2. **#2** — Decidir el destino del "Desktop Bridge": documentarlo como lo que es, o construirlo de verdad.
3. **#3, #4, #5, #6** — Limpieza de honestidad en la documentación/tests (bajo riesgo, alto valor de confianza).
4. **#7-#11** — Deuda menor de documentación/nombres, sin urgencia.
