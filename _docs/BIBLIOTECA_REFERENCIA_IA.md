# 📚 BIBLIOTECA DE REFERENCIA Y CHEATSHEET PARA AGENTES DE IA: HYPERION V5
## Guía Rápida de Operación Push-Button, Catálogo de Herramientas MCP, Protocolos de Rescate y Recetas

---

## ⚡ 1. PROTOCOLO DE INICIALIZACIÓN RÁPIDA (TURNO 0)

Cuando cualquier modelo de IA (**Google Antigravity, Anthropic Claude Code, OpenAI Codex**) inicia una conversación en Hyperion V5, debe seguir esta secuencia estricta:

```
Paso 1: Leer configs/ENVIRONMENT_HOST_PROFILE.md
        ↳ Conoce la resolución, DPI, escritorios virtuales y puertos activos en 0 ms.

Paso 2: Invocar hyperion_status
        ↳ Verifica qué superficies están ONLINE (Web, Desktop, Mobile).

Paso 3: Si alguna superficie falla -> Invocar hyperion_doctor
        ↳ Obtiene el diagnóstico exacto y comandos de solución sin adivinar.

Paso 4: Buscar si existe un botón táctico -> omni_button_list
        ↳ Si existe -> Invocarlo con omni_button_press (0 tokens de re-exploración).
        ↳ Si no existe -> Explorar con Capa Manus y compilarlo para la posteridad.
```

---

## 🛠️ 2. CATÁLOGO MAESTRO DE HERRAMIENTAS MCP (`tools/list`)

### 🩺 Diagnóstico e Infraestructura

#### `hyperion_status`
- **Descripción**: Retorna el estado en tiempo real de las 3 superficies de la Trinidad (Web, Desktop, Mobile), latencias de conexión y endpoints activos.
- **Input**: `{}`
- **Salida de Ejemplo**:
  ```json
  [
    { "surface": "web", "status": "online", "endpoint": "127.0.0.1:9222", "latency_ms": 4 },
    { "surface": "desktop", "status": "online", "endpoint": "127.0.0.1:9000", "latency_ms": 12 },
    { "surface": "mobile", "status": "online", "endpoint": "127.0.0.1:5037", "details": { "target": "192.168.137.175:38219" } }
  ]
  ```

#### `hyperion_doctor`
- **Descripción**: Audita la salud de todos los paquetes de Node.js, librerías Python (`.venv`), binarios del sistema (ADB, GitHub CLI) y puertos. Retorna la lista con flags `PASS` o `WARN` y los comandos exactos de reparación.
- **Input**: `{}`

#### `omni_set_ports`
- **Descripción**: Reconfigura en caliente los puertos dinámicos asignados a cada herramienta y actualiza el archivo de perfil del host.
- **Input Schema**:
  ```json
  {
    "chrome_port": 9223,
    "bridge_port": 9001,
    "android_target": "192.168.137.175:41443",
    "ui_port": 9100
  }
  ```

---

### 🖥️ Memoria de Entorno y Presets

#### `omni_env_get`
- **Descripción**: Devuelve la radiografía completa del host preconfigurado (resolución, DPI, escritorios, puertos).
- **Input**: `{}`

#### `omni_env_save`
- **Descripción**: Guarda la configuración actual con un nombre personalizado en `.hyperion/learned_skills/environments/`.
- **Input Schema**:
  ```json
  {
    "name": "oficina-pc-erick"
  }
  ```

#### `omni_env_list`
- **Descripción**: Lista todos los entornos conocidos memorizados en el sistema.
- **Input**: `{}`

---

### 💻 Superpoderes de Terminal (Universal Shell & Background Daemons)

#### `omni_terminal_exec`
- **Descripción**: Ejecuta comandos síncronos o asíncronos en PowerShell 7, CMD o Bash con control de timeout y cwd.
- **Input Schema**:
  ```json
  { "command": "git status", "shell": "powershell", "timeout_ms": 10000 }
  ```

#### `omni_terminal_spawn`
- **Descripción**: Lanza un demonio o proceso en background y devuelve un `task_id` gestionable.
- **Input Schema**:
  ```json
  { "command": "npm run dev", "cwd": "c:\\mi-proyecto" }
  ```

#### `omni_terminal_input`
- **Descripción**: Envía texto a `stdin` de un proceso en ejecución.
- **Input Schema**:
  ```json
  { "task_id": "task_123456", "input": "y" }
  ```

#### `omni_terminal_logs`
- **Descripción**: Lee las últimas $N$ líneas de stdout/stderr del buffer circular en memoria.
- **Input Schema**:
  ```json
  { "task_id": "task_123456", "lines": 50 }
  ```

#### `omni_terminal_kill`
- **Descripción**: Termina limpiamente el árbol completo de procesos de una tarea sin dejar zombies.
- **Input Schema**:
  ```json
  { "task_id": "task_123456" }
  ```

---

### 🌐 Superpoderes de Chrome Dev (CDP V2 & Capa Manus V5)

#### `omni_overlay_inject`
- **Descripción**: Inyecta la Capa Manus V5 en la pestaña activa con 10 colores semánticos y bucle reactivo de 250ms.
- **Input Schema**:
  ```json
  { "port": 9222 }
  ```

#### `omni_overlay_get`
- **Descripción**: Devuelve la lista de badges `[sid]` con coordenadas físicas y relativas normalizadas ($0..1$).
- **Input**: `{}`

#### `omni_overlay_clear`
- **Descripción**: Desmonta y destruye la Capa Manus del navegador liberando memoria.
- **Input**: `{}`

#### `omni_verify_mutation`
- **Descripción**: Validador Anti-Autoengaño: Compara estado pre/post acción y alerta si la interfaz no mutó.
- **Input Schema**:
  ```json
  { "pre_state": { ... }, "post_state": { ... } }
  ```

#### `omni_chrome_storage_get`
- **Descripción**: Extrae cookies y LocalStorage de la sesión activa de Chrome.
- **Input**: `{}`

---

### 🖥️ Superpoderes de Windows (Win32 Bridge Puerto 9000)

#### `omni_windows_list`
- **Descripción**: Lista ventanas con HWND, rects y estado *cloaked* en escritorios virtuales (Regla 18).
- **Input**: `{}`

#### `omni_windows_focus`
- **Descripción**: Trae al frente y enfoca una ventana nativa por HWND.
- **Input Schema**:
  ```json
  { "hwnd": 65824 }
  ```

#### `omni_windows_press`
- **Descripción**: Inyecta scancodes de hardware DirectInput (`SendInput`) para juegos, emuladores y apps legacy.
- **Input Schema**:
  ```json
  { "key": "Enter", "modifiers": ["ctrl"] }
  ```

#### `omni_windows_clipboard`
- **Descripción**: Lee o escribe de forma atómica en el portapapeles de Windows.
- **Input Schema**:
  ```json
  { "text": "Texto a copiar (opcional, si se omite lee el portapapeles)" }
  ```

#### `omni_switch_desktop`
- **Descripción**: Conmuta limpiamente entre escritorios virtuales de Windows sin matar aplicaciones.
- **Input Schema**:
  ```json
  { "desktop_id": 1 }
  ```

---

### 📱 Superpoderes de Artemis (Android Mobile)

#### `omni_mobile_dump_ui`
- **Descripción**: Extrae el árbol XML completo y calcula bounds interactuables con UIAutomator2.
- **Input**: `{}`

#### `omni_mobile_click`
- **Descripción**: Toca un elemento por resource-id o texto con fallback automático a coordenadas.
- **Input Schema**:
  ```json
  { "resource_id": "com.whatsapp:id/send", "text": "Enviar", "x": 540, "y": 960 }
  ```

#### `omni_mobile_pull_file`
- **Descripción**: Extrae archivos directo desde `/sdcard/` hacia la PC del host.
- **Input Schema**:
  ```json
  { "device_path": "/sdcard/Download/recibo.pdf", "local_path": "c:\\recibos\\recibo.pdf" }
  ```

#### `omni_mobile_get_otp`
- **Descripción**: Lee y extrae el último código SMS / 2FA recibido desde las notificaciones del sistema.
- **Input**: `{}`

---

### 🔘 Filosofía Push-Button (Macros Deterministas)

#### `omni_button_press`
- **Descripción**: Ejecuta una macro precompilada con latencia $< 250\text{ ms}$ y **0 tokens de re-exploración**.
- **Input Schema**:
  ```json
  {
    "button": "system:ping",
    "params": {}
  }
  ```

#### `omni_button_list`
- **Descripción**: Despliega el catálogo de botones disponibles en la paleta del `PlaybookEngine`.
- **Input**: `{}`

---

### 🗜️ Economía Extrema de Tokens

#### `omni_compress_state`
- **Descripción**: Toma una lista pesada de elementos DOM y remueve estilos inline, clases redundantes y SVG, retornando una estructura compacta con reducción $> 77\%$.
- **Input Schema**:
  ```json
  {
    "elements": [ ... ]
  }
  ```

### 🎛️ Trinity Mission Control (Pilot Dashboard Web)

#### `omni_pilot_start`
- **Descripción**: Inicia el servidor Web del Piloto (Mission Control UI) en puerto 9100 (o alternativo dinámico) con streaming en tiempo real de las 3 superficies, click interactivo y botonera táctica.
- **Input Schema**:
  ```json
  { "port": 9100 }
  ```
- **Retorno**: `{ "success": true, "url": "http://localhost:9100", "port": 9100 }`

#### `omni_pilot_status`
- **Descripción**: Retorna si el Dashboard del Piloto está activo, su URL y puerto.
- **Input**: `{}`

#### `omni_pilot_stop`
- **Descripción**: Detiene limpiamente el servidor del Piloto y cierra las conexiones Socket.IO.
- **Input**: `{}`

---

## 🎯 3. RECETAS DE OPERACIÓN DIRECTA (CHEAT RECIPES)

### Receta 1: Conectarse a Chrome y ver la pantalla con Capa Manus
```typescript
// 1. Verificar si Chrome está escuchando en el puerto configurado
const status = await use_tool("hyperion_status", {});
const chromePort = status.find(s => s.surface === 'web')?.endpoint.split(':')[1] || 9222;

// 2. Si el usuario indica un puerto diferente:
await use_tool("omni_set_ports", { chrome_port: 9223 });

// 3. Obtener el estado visual con Badges numéricos
// (En Fase 3 se inyecta con omni_see('web'))
```

### Receta 2: Enfocar una Ventana en el Otro Escritorio Virtual
```typescript
// 1. Consultar ventanas vía Win32 Bridge
const res = await axios.get("http://127.0.0.1:9000/windows");
const target = res.data.find(w => w.title.includes("Odoo"));

// 2. Si está cloaked en el segundo escritorio virtual:
if (target.is_cloaked) {
  // Cambiar limpiamente de escritorio sin taskkill
  await axios.post("http://127.0.0.1:9000/switch_desktop", { desktop: target.desktop_id });
}

// 3. Activar y dar foco
await axios.post("http://127.0.0.1:9000/focus", { hwnd: target.hwnd });
```

### Receta 3: Tocar un Botón en Android por ADB Inalámbrico
```typescript
// 1. Verificar target móvil en hyperion_status
const mobile = status.find(s => s.surface === 'mobile');
// Target: "192.168.137.175:38219"

// 2. Tocar por resource-id con fallback a OCR de coordenadas relativas
// (En Fase 6 con omni_click('mobile', 'com.whatsapp:id/send_button'))
```

---

| `ADB device offline` | El hotspot de Windows o la IP del celular cambió | Consultar la nueva IP y puerto en la pantalla del teléfono y actualizar con `omni_set_ports({ android_target: "IP:PUERTO" })`. |

---

## 🛠️ 5. SUITE DE SCRIPTS REUTILIZABLES (`c:\Hyperion V5\scripts\`)

Cualquier IA o usuario puede invocar directamente estos scripts pre-fabricados para tareas recurrentes sin gastar tokens de razonamiento ni re-exploración:

### 🚀 A. Lanzadores (`scripts/launcher/`)
- **`launch_isolated_chrome.ps1 -Port 9223`**:
  Lanza una instancia secundaria de Chrome con remote debugging CDP en puerto 9223 y perfil en `.hyperion/profiles/port_9223`. Respeta la **Regla Zero-Taskkill**.
- **`connect_android.ps1 -Target "IP:PUERTO"`**:
  Conecta y empareja terminales Android vía ADB inalámbrico o por cable.
- **`start_hyperion_mcp.ps1 [-Dev]`**:
  Arranca el servidor MCP de Hyperion V5 sobre transporte Stdio-Pure.

### 🩺 B. Diagnóstico y Auditoría (`scripts/diagnostics/`)
- **`profile_host.py`**:
  Ejecuta la radiografía profunda de la PC (SO, monitores, resoluciones, librerías, puertos) y regenera `configs/ENVIRONMENT_HOST_PROFILE.md`.
- **`audit_ports.ps1`**:
  Mapea en 1 segundo los puertos 9222..9230, 9000, 5037, 9100 mostrando su estado, PID y proceso propietario.
- **`run_doctor.ps1`**:
  Ejecuta la auditoría integral `doctor.js` reportando el estado del stack de Node, Python `.venv`, ADB y superficies.

### 🧹 C. Mantenimiento y Respaldo (`scripts/maintenance/`)
- **`clean_stale_locks.ps1`**:
  Elimina de forma segura bloqueos SQLite huérfanos (`SingletonLock`, `LOCK-journal`) en perfiles aislados.
- **`backup_presets.ps1`**:
  Genera un archivo ZIP con timestamp de todos los presets de entorno y configuraciones en `.hyperion/backups/`.
- **`sync_repo.ps1 -Message "..."`**:
  Sincroniza limpiamente cambios locales con GitHub.

---

## 🔐 6. HERRAMIENTAS DE FASE 4 Y GESTIÓN DINÁMICA DE SECRETOS

### Herramientas MCP Nuevas:

#### `desktop_vision_locate_all`
- **Descripción**: Localiza todas las ocurrencias de una imagen plantilla en pantalla mediante OpenCV y MSS con umbral de confianza y supresión de no máximos.
- **Input**: `{ "template_path": "assets/templates/boton_ok.png", "confidence": 0.85 }`
- **Retorno**: `[ { "x": 640, "y": 480, "width": 80, "height": 32, "confidence": 0.94 } ]`

#### `desktop_bridge_call`
- **Descripción**: Invoca directamente un endpoint REST en el puente Win32 de bajo nivel en puerto 9000 con fallback transparente a PyAutoGUI.
- **Input**: `{ "action": "focus", "params": { "hwnd": 131248 } }`

#### `b2b_gmail_send`
- **Descripción**: Envía correos a través de la interfaz web de Gmail utilizando Playwright en primer plano según Regla Dogmática 15 (fallback cuando Outlook Desktop está fuera de servicio), garantizando cero colas en Outbox.
- **Input**: `{ "to": "cliente@example.com", "subject": "Comprobante", "body": "Estimado socio...", "attachments": ["assets/vouchers/v1.pdf"] }`

#### `omni_credential_get` & `omni_credential_set`
- **Descripción**: Consulta o actualiza credenciales dinámicas en la bóveda cifrada AES-256 sin escribir secretos en texto plano en archivos de repositorio.
- **Set Input**: `{ "service": "odoo", "key": "password", "value": "SecretPass123!" }`
- **Get Input**: `{ "service": "odoo", "key": "password" }` -> Retorna valor enmascarado `Se****3!` para logs o el secreto desencriptado en memoria para las herramientas internas.

