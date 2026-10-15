# 🤖 HYPERION V5: DIRECTIVAS DEL SISTEMA E INSTRUCCIONES PARA AGENTES DE IA
## Guía Operativa para Google Antigravity, Anthropic Claude Code, OpenAI Codex y Asistentes Autónomos

> [!NOTE]
> Este documento es trasfondo conceptual (filosofía, leyes dogmáticas). Los puertos mencionados abajo
> (9222, 9000, 8080, 5037...) son solo ejemplos ilustrativos, no valores reales ni por defecto. Para el
> punto de entrada operativo con los puertos REALES de la ejecución actual, usa
> [`AI_MASTER_PROMPT.md`](AI_MASTER_PROMPT.md) (se auto-edita en cada arranque) y
> `.hyperion/AI_LIVE_CONNECTION.md`.

---

## ⚡ 1. LEY DOGMÁTICA DE PUERTOS 100% DINÁMICOS: EL USUARIO ELIGE EN LA UI CON QUÉ PUERTO SE CONECTA CADA HERRAMIENTA

> [!IMPORTANT]
> **PROHIBICIÓN TOTAL DE ASUMIR PUERTOS FIJOS O HARDCODEADOS**
> En Hyperion V5 **ninguna herramienta tiene un puerto predeterminado ni fijo**.
> 
> * **El Usuario Elige en la UI con qué Puerto se Conecta Cada Herramienta**:
>   - El usuario abre la interfaz visual **Trinity Mission Control Web UI** (o panel de control de Hyperion).
>   - En la UI, el usuario dispone de campos y selectores interactivos donde escribe y asigna libremente el puerto para cada herramienta:
>     1. **Puerto de Google Chrome / Navegador (CDP)**: El usuario escribe en la UI a qué puerto conectarse (ej. 9222, 9223, 9225 o el que tenga activo).
>     2. **Puerto del Puente de Escritorio Windows Win32**: El usuario escribe en la UI a qué puerto se conecta el bridge (ej. 9000, 9001, 8080).
>     3. **Host y Puerto de Android Móvil ADB (USB / Wireless)**: El usuario escribe en la UI la IP y el puerto de depuración inalámbrica (ej. `192.168.137.175:41443`) o el puerto del daemon ADB local.
>     4. **Puerto de la Interfaz Web y Servidores Auxiliares**: El usuario define el puerto donde corre la UI.
> 
> * **Obligación para la IA (Antigravity, Claude Code, Codex, etc.)**:
>   - **NUNCA asumas un puerto estático**: No intentes conectarte a ciegas a 9222, 9000 o 5037 asumiendo que "siempre están ahí".
>   - **Consulta qué puertos eligió el usuario**: Antes de actuar o ante cualquier reconexión, invoca `hyperion_status` para leer la configuración viva seleccionada por el usuario en la UI.
>   - **Respeta las indicaciones directas del usuario**: Si el usuario te indica en su mensaje "conecté Chrome en el puerto 9230" o "el puente está en el 8080", usa inmediatamente ese puerto.
>   - **Ajuste en Caliente vía MCP**: La IA puede invocar `omni_set_ports({ surface: 'chrome' | 'bridge' | 'android', port: ... })` para reflejar en el sistema el puerto indicado por el usuario sin reiniciar el servidor.
> 
> * **Reconexión en Caliente (Hot-Reconnect)**:
>   - Cuando el usuario cambia el puerto de cualquier herramienta en la UI, Hyperion desengancha la conexión previa y se reconecta al nuevo puerto de forma inmediata y sin pérdida de estado.
> 
> * **Aislamiento Multi-Instancia**:
>   - Si el navegador principal del usuario está abierto, Hyperion respeta su perfil y permite enlazar a una instancia secundaria en el puerto que el usuario elija en la UI, clonando cookies vía `seedProfileIfNew` sin interferir jamás con sus sesiones.

---

## 🔘 2. FILOSOFÍA DE OPERACIÓN PUSH-BUTTON ("COMO APLASTAR BOTONES")

La interacción de la IA con Hyperion V5 debe ser **tan sencilla, instantánea y directa como aplastar un botón físico**:

1. **Cero Fatiga Cognitiva**: Prohibido que la IA ejecute bucles ciegos de 20 turnos analizando árboles DOM gigantescos o calculando offsets inciertos.
2. **1 Botón = 1 Acción Completa Determinista = 0 Gasto de Tokens = Éxito Inmediato**:
   ```typescript
   // Para la IA, es literalmente aplastar un botón táctico:
   await use_tool("omni_button_press", { 
     button: "odoo:send_monthly_statement", 
     params: { partner_id: 195, month: "2026-08" } 
   });
   ```
3. **Auto-Síntesis de Nuevos Botones**: Cuando una tarea no tiene un botón pre-existente, la IA la explora **una sola vez**. Hyperion compila automáticamente el flujo en un nuevo script en `.hyperion/learned_skills/playbooks/` y lo registra como un botón permanente.
4. **Memoria Compartida entre Modelos**: Si **Antigravity** compila un botón hoy, mañana **Claude Code** o **Codex** pueden aplastar ese mismo botón en $< 250\text{ ms}$ sin gastar un solo token de re-exploración.

---

## 🗜️ 3. ECONOMÍA EXTREMA DE TOKENS (TOKEN ECONOMIZER)

Para evitar la quema innecesaria de contexto y cuotas de API:
* **Compresión Semántica de DOM (Reducción $> 90\%$)**: Antes de recibir elementos web, Hyperion poda estilos inline, SVGs complejos y contenedores vacíos, transformando volcados de 150 KB en listas compactas de 3.5 KB con badges `[sid]`.
* **Caché Perceptual Visual (`pHash` Delta)**: Si una acción en pantalla no provocó cambios visuales (delta $< 2.0\%$), Hyperion retorna un hash `unchanged` en lugar de transmitir capturas base64 pesadas de 1,600 tokens.
* **Proyección de Consultas**: Respuestas de bases de datos o APIs aplican filtros específicos tipo `jq`, evitando volcados masivos de JSON crudo.

---

## 🩺 4. DIAGNÓSTICO RÁPIDO CON `hyperion_doctor`

Si alguna superficie falla, arroja errores de conexión o faltan dependencias:
1. Invoca de inmediato la herramienta MCP `hyperion_doctor`.
2. El reporte detalla:
   - Estado de librerías Node.js (`playwright`, `ws`, `sharp`, `imghash`, etc.).
   - Estado de librerías Python (`pywin32`, `pyautogui`, `mss`, `opencv`, `adbutils`, `uiautomator2`, etc.).
   - Puertos dinámicos activos y salud de endpoints (`web`, `desktop`, `mobile`).
   - Dispositivos ADB conectados (USB o Wireless).
   - Comandos de reparación precisos para instalar cualquier paquete faltante (`setup.bat`, `setup.sh` o `SETUP_AND_DEPENDENCIES.md`).

---

## 🛑 5. LAS 6 LEYES DOGMÁTICAS INQUEBRANTABLES

1. **STDIO PURITY ABSOLUTA**: En modo `--mcp`, `stdout` está reservado exclusivamente para JSON-RPC 2.0. Todos los logs, depuraciones y advertencias van a `stderr` a través de `SafeLogger`.
2. **PROHIBICIÓN TOTAL DE TASKKILL EN CHROME**: Queda estrictamente prohibido ejecutar `taskkill /f /im chrome.exe`. Cada instancia usa perfiles aislados en puertos dinámicos independientes.
3. **RESPETO DOGMÁTICO A LOS ESCRITORIOS VIRTUALES**: Si una ventana tiene coordenadas `(-32000, -32000)` o atributo `DWMWA_CLOAKED`, **no está cerrada ni colgada**: está en otro escritorio virtual. Usa conmutación suave (`omni_switch_desktop` o `SwitchToThisWindow`).
4. **LA LEY DE LA CAPA MANUS**: Prohibido hacer click o escribir en el navegador sin que la Capa Manus esté activa, visible y dinámica en su bucle de 250ms con badges `[1..N]`.
5. **VERIFICACIÓN VISUAL ANTI-AUTOENGAÑO**: Ninguna acción se da por exitosa por un código `200 OK`. Se audita visualmente la mutación real del DOM o pantalla (aparición de checks `✓✓`, cambios de texto, cierre de modales).
6. **PUERTOS DINÁMICOS Y RESILIENCIA**: Adapta siempre la conexión a los puertos configurados por el usuario o autodescubiertos por el sistema.
