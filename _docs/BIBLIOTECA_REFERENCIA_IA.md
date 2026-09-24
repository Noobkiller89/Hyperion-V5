# 📚 BIBLIOTECA DE REFERENCIA Y CHEATSHEET PARA AGENTES DE IA: HYPERION V5
## Guía de Descubrimiento Total, Catálogo de 140+ Herramientas MCP, Power-Grid dinámico (base 9900..9908) y Operación Push-Button

---

## ⚡ 1. PROTOCOLO DE INICIALIZACIÓN RÁPIDA (TURNO 0)

Cuando cualquier modelo de IA (**Google Antigravity, Anthropic Claude Code, OpenAI Codex, Windsurf, Cursor**) inicia una conversación en Hyperion V5, dispone de **más de 140 herramientas nativas MCP** y debe seguir esta secuencia estricta:

```
Paso 1: Descubrimiento y Catálogo Instantáneo -> omni_tools_catalog({ domain: 'all', query: '...' })
        ↳ Explora todas las herramientas, directivas de subjefes y playbooks disponibles en 0 tokens de duda.

Paso 2: Leer configs/ENVIRONMENT_HOST_PROFILE.md (u omni_env_get)
        ↳ Conoce la resolución, DPI, escritorios virtuales y puertos activos en 0 ms.

Paso 3: Invocar hyperion_status
        ↳ Verifica qué superficies están ONLINE (Web, Desktop, Mobile, Swarm).

Paso 4: Si alguna superficie falla -> Invocar hyperion_doctor
        ↳ Obtiene el diagnóstico exacto y comandos de solución sin adivinar.

Paso 5: Buscar si existe un botón táctico -> omni_button_press
        ↳ Si existe -> Invocarlo con 0 tokens de re-exploración.
        ↳ Si no existe -> Orquestar vía omni_orchestrate_goal o invocar subjefes con omni_subchief_invoke.
```

---

## 🔌 2. POWER-GRID DE PUERTOS EN CASCADA DINÁMICA (base 9900..9908)

> **Fuente de verdad**: `CLAUDE.md` (línea 4) y `src/core/DynamicPortManager.ts` (`SURFACE_ORDER`) son autoritativos. Esta tabla es una copia legible — actualiza esos dos lugares primero si cambia la base de la cascada.

Hyperion V5 opera bajo un esquema estricto de **puertos consecutivos 100% dinámicos**, eliminando colisiones y números estáticos obsoletos:

| Puerto | Servicio | Protocolo | Descripción |
|---|---|---|---|
| **9900** | **Mission Control Pilot UI** | HTTP / Socket.IO | Dashboard web en tiempo real, lienzo táctico y streaming visual |
| **9901** | **Backend Core API** | HTTP REST | API central de orquestación, playbooks y estado de bóveda |
| **9902** | **Master Orchestrator Swarm** | HTTP / EventBus | Bus de eventos PubSub Zero-Token entre los 3 niveles del enjambre |
| **9903** | **Win32 Desktop Superbridge** | HTTP REST / C++ | Servidor Win32 (PyAutoGUI, MSS, DesktopVisionEngine, SendInput) |
| **9904** | **Terminal Admin Worker** | IPC / Named Pipe | Ejecutor con elevación de privilegios UAC y bypass UIPI |
| **9905** | **Primary Chrome CDP** | WebSocket / CDP | Navegador Google Chrome principal visible con Capa Manus V5 |
| **9906** | **Android ADB Proxy** | TCP / ADB Protocol | Artemis Android Bridge inalámbrico/cable (UIAutomator2 + Scrcpy) |
| **9907** | **Virtual Chrome Headless** | WebSocket / CDP | Chrome aislado exclusivo para la IA (navegación en background sin estorbar al usuario) |
| **9908** | **Real-Time SSE Event Stream** | SSE (Server-Sent) | Canal push de eventos reactivos para clientes e interfaces |

> [!TIP]
> Si necesitas reconfigurar cualquier puerto en caliente sin reiniciar, invoca:
> `omni_set_ports({ chrome_port: 9905, bridge_port: 9903, android_target: "IP:PUERTO", ui_port: 9900 })`.

---

## 🛠️ 3. CATÁLOGO TIER-1: HERRAMIENTAS MACRO Y DESCUBRIMIENTO

### 🧭 Descubrimiento Total
#### `omni_tools_catalog`
- **Descripción**: Catálogo interactivo de autodescubrimiento. Lista y busca entre las 140+ herramientas nativas MCP, directivas de subjefes y playbooks.
- **Input Schema**:
  ```json
  {
    "domain": "all",
    "query": "odoo",
    "include_schemas": false
  }
  ```
- **Dominios soportados**: `all`, `tier1_macro`, `web`, `desktop`, `mobile`, `enterprise`, `terminal`, `playbooks`, `system`.

---

### 🏛️ Orquestación y Enjambre Multi-Agente
#### `omni_orchestrate_goal`
- **Descripción**: Master Orchestrator (Nivel 1). Descompone metas macro en un DAG de tareas cross-surface y las delega a los subjefes correspondientes en <250 tokens.
- **Input Schema**:
  ```json
  {
    "goal": "Descargar comprobante bancario de WhatsApp y conciliar factura en Odoo",
    "context": { "partner_id": 88 }
  }
  ```

#### `omni_subchief_invoke`
- **Descripción**: Invoca directamente a uno de los 4 Subjefes de Dominio (Nivel 2) con una directiva autónoma estructurada.
- **Input Schema**:
  ```json
  {
    "domain": "web",
    "directive": { "action": "ensure_overlay" }
  }
  ```

---

### 🧹 Higiene y Desconexión Cero
#### `omni_clean_layers`
- **Descripción**: Overlay Reaper. Destruye capas DOM huérfanas, observadores de mutación y temporizadores en Chrome para evitar fugas de memoria y clics fantasma.
- **Input**: `{}`

#### `omni_janitor_run`
- **Descripción**: Process Janitor. Caza y elimina procesos zombies huérfanos, trunca buffers de terminal desbordados y limpia secuencias de escape ANSI.
- **Input**: `{}`

#### `omni_banking_shield`
- **Descripción**: Zero-Disconnect Stealth Banking Mask. Inyecta `adb_enabled=0` en caliente para que apps bancarias (the bank, another bank) abran sin cerrar el socket ADB.
- **Input Schema**:
  ```json
  { "enable": true, "target_device": "192.168.137.175:41443" }
  ```

---

### 📱 Extracción y Autenticación Cross-Surface
#### `omni_pull_voucher`
- **Descripción**: Extrae de forma atómica comprobantes o imágenes recientes de WhatsApp directo desde `/sdcard/Android/media/com.whatsapp/` hacia `.hyperion/vault/vouchers/` con hash SHA-256.
- **Input**: `{ "target_device": "opcional" }`

#### `omni_sync_auth`
- **Descripción**: Escucha códigos 2FA y SMS de confirmación bancaria en tiempo real desde las notificaciones de Android y los transfiere a la superficie solicitante.
- **Input Schema**:
  ```json
  { "timeout_seconds": 25 }
  ```

---

### 🖥️ Escritorios Virtuales (Regla 18)
#### `omni_desktop_switch`
- **Descripción**: Conmuta entre los 2 escritorios virtuales de Windows del usuario de forma segura sin matar ventanas ni asumir cierres falsos por `DWMWA_CLOAKED` `(-32000, -32000)`.
- **Input Schema**:
  ```json
  { "desktop_id": 2 }
  ```

---

### 👁️ Visión, Clic y Tipeo Unificado
#### `omni_see`
- **Descripción**: Percepción visual unificada en Web (Capa Manus), Desktop (MSS) o Mobile (Scrcpy/XML) en formatos frame, vector SOM-V o SVG wireframe.
- **Input Schema**:
  ```json
  { "surface": "all", "format": "vector" }
  ```

#### `omni_click`
- **Descripción**: Clic inteligente unificado con resolución heurística (Badges `[sid]`, selectores CSS, coordenadas normalizadas o IDs de Android).
- **Input Schema**:
  ```json
  { "target": 14, "surface": "web" }
  ```

#### `omni_type`
- **Descripción**: Escritura unificada biomecánica con intervalos estocásticos (50-120ms) que eluden detección de bots.
- **Input Schema**:
  ```json
  { "text": "Mensaje seguro", "surface": "web" }
  ```

#### `omni_button_press`
- **Descripción**: Ejecución Push-Button en sub-250ms con 0 tokens de re-exploración de flujos precompilados.
- **Input Schema**:
  ```json
  { "button": "whatsapp_receipt_reconcile", "params": {} }
  ```

---

## 🏛️ 4. TAXONOMÍA DE LOS 4 SUBJEFES DE DOMINIO (`omni_subchief_invoke`)

### 🌐 1. ChiefWebOfficer (`domain: 'web'`)
Maneja Chrome visible en puerto dinámico (~9905) y Virtual Chrome aislado en puerto dinámico (~9907):
- `ensure_overlay`: Asegura la inyección fresca de la Capa Manus V5 con badges [1..N].
- `purge_layers`: Destruye overlays antiguos y temporizadores.
- `click_badge`: `{ badge_id: number }` Clic biomecánico sobre un badge numérico.
- `whatsapp_send`: `{ recipient: string, message: string, voucher_path?: string }` Envío por WhatsApp Web.
- `gmail_send`: `{ to: string, subject: string, body: string, attachment_path?: string }` Envío por interfaz Gmail Web.
- `gemini_prompt`: `{ prompt: string }` Inyección y consulta en Google Gemini Web.
- `virtual_chrome_launch`: `{ port?: 9907, urls?: string[] }` Lanza Chrome headless AI sandbox.
- `virtual_chrome_eval`: `{ expression: string }` Evalúa JavaScript en background en Virtual Chrome.
- `virtual_chrome_status`: Consulta el estado y puerto de Virtual Chrome.
- `virtual_chrome_scrape`: `{ url: string, selector?: string }` Extrae texto y HTML en background sin GUI.

### 🖥️ 2. ChiefDesktopOfficer (`domain: 'desktop'`)
Maneja el escritorio Windows, puente Win32 en su puerto dinámico (~9903) y terminal elevado (~9904):
- `switch_desktop`: `{ desktopId: number }` Alterna escritorios virtuales (Regla 18).
- `partition_windows`: `{ layout: 'split' | 'quad' | 'cascade' }` Organiza ventanas en mosaico.
- `press_key`: `{ key: string }` Dispara scancodes DirectInput por hardware.
- `type_text`: `{ text: string }` Escribe texto con PyAutoGUI/Win32.
- `clean_processes`: Caza procesos huérfanos y limpia memoria.
- `admin_terminal`: `{ command: string }` Ejecuta comandos administrativos con bypass UIPI en su puerto dinámico (~9904).
- `uia_inspect`: `{ window_title?: string }` Inspecciona la jerarquía UIAutomation nativa de Windows.

### 📱 3. ChiefMobileOfficer (`domain: 'mobile'`)
Maneja dispositivos Android físicos o emuladores vía ADB (proxy dinámico ~9906):
- `mask_shield`: `{ enableMask: boolean, targetDevice?: string }` Activa/desactiva camuflaje bancario.
- `wake_unlock`: `{ targetDevice?: string }` Enciende pantalla y desbloquea con swipe.
- `tap`: `{ x: number, y: number }` Toca coordenadas normalizadas en pantalla.
- `swipe`: `{ startX, startY, endX, endY, durationMs? }` Desliza gestos en pantalla.
- `pull_voucher`: `{ targetDevice?: string }` Extrae comprobantes bancarios de almacenamiento.
- `sniff_otp`: `{ timeoutMs?: number }` Captura códigos de seguridad de notificaciones.

### 🏢 4. ChiefEnterpriseOfficer (`domain: 'enterprise'`)
Maneja Odoo 18 RPC, Outlook Desktop COM, the company ERP y hardware fiscal:
- `reconcile_odoo`: `{ partner_id: number, voucher_id?: string, invoice_ids?: number[] }` Concilia facturas 1:1 en Odoo 18.
- `query_invoices`: `{ partner_id?: number, state?: string }` Consulta facturas abiertas en Odoo.
- `reply_outlook`: `{ conversation_id: string, body: string, reply_all?: boolean }` Responde sobre hilo original sin `.Save()` (Regla 12).
- `save_asset`: `{ asset_type: string, file_path: string, metadata?: object }` Almacena archivos en Bóveda cifrada.
- `sync_docs`: `{ doc_id: string, content: string }` Sincroniza bitácora en Master Prompt.
- `calibrate_star_receipt`: `{ printer_ip_or_name?: string }` Calibra driver Star TSP100III a `72mm x Receipt`.
- `validate_receipt_spec`: `{ html_content: string }` Audita CSS `@page`, feed de 12mm y RUC `<RUC>`.

---

## 🔘 5. BOTONERA PUSH-BUTTON PRECOMPILADA (`omni_button_press`)

Para ahorrar el 100% de tokens de re-exploración, invoca directamente las macros registradas en `PlaybookEngine`:

1. **`system:ping`**: Comprobación integral de salud en 0 tokens.
2. **`desktop:info`**: Radiografía completa de monitores y hardware.
3. **`whatsapp_receipt_reconcile`**: Pipeline B2B: Extrae comprobante de WhatsApp -> Almacena en Bóveda -> Concilia en Odoo 18.
4. **`gmail_audit_sync`**: Pipeline B2B: Audita correos en Gmail -> Extrae comprobantes adjuntos -> Registra en diario.
5. **`star_tsp100_print`**: Pipeline Fiscal: Genera ticket térmico Star Micronics -> Valida `72mm x Receipt` y corte autocut.
6. **`meta_b2b_dispatch`**: Pipeline Marketing: Despacha campañas institucionales en Facebook e Instagram.
7. **`tiktok_content_publish`**: Pipeline Media: Publicación multicanal de video con verificación de subida.

---

## 🛑 6. LAS 5 REGLAS DOGMÁTICAS INVIOLABLES DE ERICK

Cualquier agente que viole estas reglas corrompe el entorno productivo de accounting:

1. **Regla Zero-Taskkill**:
   - **PROHIBIDO** ejecutar `taskkill /f /im chrome.exe`. the user mantiene abiertas sesiones críticas de trabajo.
   - Usa siempre perfiles aislados en `.hyperion/profiles/port_XXXX` o Virtual Chrome en su puerto dinámico (~9907).
2. **Regla 12 de Outlook Desktop COM**:
   - **SIEMPRE responder sobre el mensaje original** con `.Reply()` o `.ReplyAll()` para mantener el hilo (`ConversationID`).
   - **PROHIBIDO invocar `.Save()` antes de `.Send()`** (deja el correo atascado permanentemente en Outbox).
   - Verifica obligatoriamente que `outbox.Items.Count == 0` y que no se duplicó el envío en `Sent Items` en las últimas 24h.
3. **Regla 14 de Odoo AMS Statements**:
   - Los Estados de Cuenta mensuales se generan y envían **EXCLUSIVAMENTE desde la plantilla nativa de Odoo 18**, filtrando por el mes en curso y excluyendo estrictamente a los socios `DEPARTED`.
4. **Regla 17 de Impresora Térmica Star TSP100III**:
   - Tamaño oficial en Windows y Chrome: **`72mm x Receipt` (rollo continuo)**. PROHIBIDO `72mm x 200mm`.
   - **1 solo `window.print()` = 1 ticket = 1 autocut**. Feed físico de 12mm (`.cut-feed`). RUC oficial: `<RUC>`.
5. **Regla 18 de Multi-Escritorio Virtual de Windows**:
   - the user trabaja con 2 escritorios virtuales. Las ventanas del escritorio secundario están marcadas como `DWMWA_CLOAKED` y retornan coordenadas `(-32000, -32000)`.
   - **NUNCA** asumir que una ventana está cerrada o perdida: conmuta con `omni_desktop_switch({ desktop_id: 2 })` o usa el puente Win32 en su puerto dinámico (~9903).

---

## 🔐 7. BÓVEDA DE CREDENCIALES DINÁMICAS (AES-256-GCM)

- **Cero secretos en Git**: Las contraseñas se almacenan en `configs/credentials.local.json` (ignorado por Git) y se cifran en `.hyperion/vault/credentials.enc`.
- Consulta en caliente mediante:
  - `omni_credential_get({ service: "odoo", key: "api_key" })`
  - `omni_credential_set({ service: "odoo", key: "api_key", value: "token" })`
- En los logs, las contraseñas se enmascaran automáticamente (`Se****3!`).

---

## 🩺 8. PROTOCOLO DE RESCATE Y AUTO-CURACIÓN

Si un sub-agente o herramienta reporta un fallo de conexión o cambio de interfaz:
1. **Paso 1**: Invoca `hyperion_doctor` para diagnosticar la superficie afectada.
2. **Paso 2**: El subjefe de dominio activa automáticamente su bucle de auto-curación (`selfHeal`):
   - Web: Si el Chrome CDP principal no responde, levanta Virtual Chrome en su puerto dinámico (~9907).
   - Desktop: Si el Desktop Bridge no responde, activa fallback directo a PyAutoGUI local.
   - Mobile: Si la app bancaria detecta depuración, activa el camuflaje `omni_banking_shield`.
3. **Paso 3**: Si la UI cambió de forma imprevista, `DeltaRepairEngine` sintetiza la mutación en <500 tokens y actualiza el playbook correspondiente en caliente.
