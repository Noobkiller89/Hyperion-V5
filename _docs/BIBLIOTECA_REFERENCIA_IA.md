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

