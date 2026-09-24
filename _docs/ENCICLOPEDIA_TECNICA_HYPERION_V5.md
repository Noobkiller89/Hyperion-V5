# 🏛️ ENCICLOPEDIA TÉCNICA DE ARQUITECTURA E INFRAESTRUCTURA: HYPERION V5
## Compendio Dogmático, Fórmulas Matemáticas, Protocolos de Comunicación y Especificaciones de Bajo Nivel

---

## 📑 ÍNDICE DE MATERIAS
1. [La Trinidad del Omni-Control (Trinity Engine Architecture)](#1-la-trinidad-del-omni-control-trinity-engine-architecture)
2. [Las 6 Leyes Dogmáticas Inquebrantables](#2-las-6-leyes-dogmáticas-inquebrantables)
3. [Motor de Puertos 100% Dinámicos y Topología de Red](#3-motor-de-puertos-100-dinámicos-y-topología-de-red)
4. [Adaptador Universal de Resoluciones de Pantalla y DPI](#4-adaptador-universal-de-resoluciones-de-pantalla-y-dpi)
5. [Gestor de Escritorios Virtuales y Resolución de Cloaked Windows](#5-gestor-de-escritorios-virtuales-y-resolución-de-cloaked-windows)
6. [Aislamiento Quirúrgico de Perfiles Chrome (Zero-Taskkill)](#6-aislamiento-quirúrgico-de-perfiles-chrome-zero-taskkill)
7. [La Ley Inquebrantable de la Capa Manus (DOM Overlay V5)](#7-la-ley-inquebrantable-de-la-capa-manus-dom-overlay-v5)
8. [Pipeline Anti-Autoengaño (Visual State Mutation Verifier)](#8-pipeline-anti-autoengaño-visual-state-mutation-verifier)
9. [Perfilador Profundo del Host y Auto-Inyección en Master Prompt](#9-perfilador-profundo-del-host-y-auto-inyección-en-master-prompt)
10. [Motor de Auto-Aprendizaje, Playbooks y Token Economizer](#10-motor-de-auto-aprendizaje-playbooks-y-token-economizer)
11. [Matriz de Fallbacks en Cascada de 3 Niveles](#11-matriz-de-fallbacks-en-cascada-de-3-niveles)

---

## 1. LA TRINIDAD DEL OMNI-CONTROL (TRINITY ENGINE ARCHITECTURE)

HYPERION V5 unifica en un único servidor de protocolo **Model Context Protocol (MCP)** sobre transporte **Stdio-Pure** tres superficies de interacción física y virtual:

```
                      ┌─────────────────────────────────────────┐
                      │         CLIENTE DE IA UNIVERSAL         │
                      │  [Antigravity | Claude Code | Codex]    │
                      └────────────────────┬────────────────────┘
                                           │ JSON-RPC 2.0 (Stdio)
                                           ▼
                      ┌─────────────────────────────────────────┐
                      │    HYPERION V5 MCP TRINITY GATEWAY      │
                      │       SafeLogger (Pure Stdio / Stderr)  │
                      └────┬───────────────┼───────────────┬────┘
                           │               │               │
        ┌──────────────────┘               │               └──────────────────┐
        ▼                                  ▼                                  ▼
┌──────────────────┐             ┌──────────────────┐             ┌──────────────────┐
│  MOTOR WEB (CDP) │             │ MOTOR DESKTOP    │             │ MOTOR MÓVIL (ADB)│
│  Chrome DevTools │             │ Win32 Superbridge│             │ Google Artemis   │
│  Capa Manus V5   │             │ N-Escritorios    │             │ Android Subsystem│
│  Badges [1..N]   │             │ DirectInput Scan │             │ Dual Flash/Pro   │
└──────────────────┘             └──────────────────┘             └──────────────────┘
```

### Superficie 1: Web (Chrome CDP Engine V2)
- **Protocolo**: WebSocket nativo sobre Chrome DevTools Protocol (`ws://127.0.0.1:{CHROME_PORT}/devtools/page/{TARGET_ID}`).
- **Mapeo Visual**: Capa Manus con inyección reactiva de Badges `[1..N]` en el DOM activo.
- **Interacción**: Clics en 3 fases (`mouseMoved` $\rightarrow$ `mousePressed` $\rightarrow$ `mouseReleased`), tecleo sintético con `Input.dispatchKeyEvent` e intercepción nativa de diálogos de archivos con `Page.setInterceptFileChooserDialog`.

### Superficie 2: Desktop (Win32 Superbridge (Cascada Dinámica, base 9903))
- **Protocolo**: HTTP REST + invocación API Win32 (`user32.dll`, `gdi32.dll`, `dwmapi.dll`).
- **Capacidades**: Inyección física de clics (`SendInput`), atajos de teclado globales, simulación hardware de scancodes para juegos/emuladores, lectura de portapapeles y detección de cloaking en escritorios virtuales.

### Superficie 3: Mobile (Google Artemis Android Subsystem)
- **Protocolo**: TCP binario sobre daemon ADB (`127.0.0.1:5037`) por cable USB o WiFi Debugging.
- **Capacidades**: Inspección dinámica de jerarquía XML con `UIAutomator2`, clics por resource-id / bounds, OCR fallback, interceptor de SMS / OTP y extracción de archivos de almacenamiento `/sdcard/`.

---

## 2. LAS 7 LEYES DOGMÁTICAS INQUEBRANTABLES

1. **STDIO PURITY ABSOLUTA**:
   - `process.stdout` está reservado de forma sagrada e indivisible para tramas JSON-RPC 2.0.
   - Cualquier intento de escribir texto plano, trazas de depuración o llamadas a `console.log` en stdout destruye el handshake del protocolo MCP y es interceptado por `SafeLogger` canalizándolo a `process.stderr`.

2. **PROHIBICIÓN TOTAL DE TASKKILL EN CHROME**:
   - Está terminantemente prohibido ejecutar `taskkill /f /im chrome.exe`.
   - Si el puerto predeterminado está en uso o el navegador personal del usuario está abierto, Hyperion clona el perfil de forma aislada a `.hyperion/profiles/port_{PORT}/` con el algoritmo `seedProfileIfNew` y levanta una instancia secundaria en un puerto libre.

3. **RESPETO DOGMÁTICO A LOS ESCRITORIOS VIRTUALES DE WINDOWS**:
   - the user trabaja con múltiples escritorios virtuales. Cuando una ventana devuelve coordenadas `(-32000, -32000)` o tiene la bandera `DWMWA_CLOAKED` activa, **no está cerrada ni colgada**: está viva en el otro escritorio.
   - Se prohíbe forzar el cierre o considerarla inexistente. Debe conmutarse el escritorio con `SwitchToThisWindow` o `POST /switch_desktop`.

4. **LA LEY DE LA CAPA MANUS**:
   - Prohibido hacer clics a ciegas en el navegador.
   - La Capa Manus debe estar activa, visible y verificada con badges `[1..N]` en su bucle reactivo de 250ms antes de ejecutar cualquier acción web.

5. **VERIFICACIÓN VISUAL ANTI-AUTOENGAÑO**:
   - Ninguna acción se da por exitosa porque la API retorne un código HTTP `200 OK`.
   - Se toma una captura previa, se ejecuta la acción, se esperan 400-800ms y se audita visual y programáticamente que el DOM o la pantalla mutó (aparición de ticks `✓✓`, cambio de texto, desaparición de modales).

6. **PUERTOS 100% DINÁMICOS Y AUTO-ADAPTABILIDAD**:
   - Ningún componente asume puertos fijos (ni 9222, ni ninguno de la cascada 9900..9908, ni 5037).
   - El usuario elige los puertos en la UI, o el sistema auto-descubre puertos disponibles dentro de los rangos configurados.

7. **ACTUALIZACIÓN CONTINUA DE TODA LA DOCUMENTACIÓN (LEY DE MEMORIA VIVA)**:
   - Ninguna fase de desarrollo se considera cerrada sin actualizar en su totalidad la **Bitácora**, la **Enciclopedia Técnica**, la **Biblioteca de Referencia** y el **Backlog Maestro**, asegurando que cualquier agente de IA o humano cuente siempre con documentación al 100% veraz y sincronizada.

---

## 3. MOTOR DE PUERTOS 100% DINÁMICOS Y TOPOLOGÍA DE RED

### Jerarquía de Asignación de Puertos (3 Niveles):
```
[Nivel 1: Selección Explícita en UI / MCP (omni_set_ports)]
               │ (Tiene prioridad absoluta)
               ▼ (Si no hay selección manual)
[Nivel 2: Puerto Memorizado en configs/ENVIRONMENT_HOST_PROFILE.md]
               │ (Restaura el último puerto exitoso)
               ▼ (Si el puerto memorizado está ocupado)
[Nivel 3: Auto-Escaneo Reactivo TCP en Rango Configurado]
```

### Rangos Dinámicos Predeterminados:
| Superficie | Puerto Base | Rango Dinámico | Timeout Conexión |
| :--- | :---: | :---: | :---: |
| **Chrome CDP** | `9222` | `9222 - 9230` | 3,000 ms |
| **Win32 Bridge** | dinámico (`~9903`) | cascada 9900..9908 | 1,500 ms |
| **Mission Control UI** | `9100` | `9100 - 9110` | 1,000 ms |
| **SSE MCP Gateway** | `9300` | `9300 - 9310` | Instantáneo |
| **ADB Daemon** | `5037` | `5037 + Wireless Targets` | 4,000 ms |

### Algoritmo de Sondeo TCP No Bloqueante:
```typescript
export async function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const tester = net.createServer()
      .once('error', (err: any) => {
        resolve(err.code !== 'EADDRINUSE');
      })
      .once('listening', () => {
        tester.close(() => resolve(true));
      })
      .listen(port, '127.0.0.1');
  });
}
```

---

## 4. ADAPTADOR UNIVERSAL DE RESOLUCIONES DE PANTALLA Y DPI

Para garantizar que un click o una macro funcione de forma idéntica en cualquier monitor (desde una laptop de 720p hasta una estación de 4K o Ultrawide de 32:9):

### Normalización Matemática ($0.0 \rightarrow 1.0$):
Dado un punto físico $(X, Y)$ en una pantalla con dimensiones $(W, H)$:
$$u = \frac{X}{W}, \quad v = \frac{Y}{H} \quad \text{donde } u, v \in [0.0, 1.0]$$

### Desnormalización a Píxeles Físicos de Destino:
$$X_{\text{target}} = \text{round}(u \cdot W_{\text{target}}), \quad Y_{\text{target}} = \text{round}(v \cdot H_{\text{target}})$$

### Compensación de Per-Monitor DPI Awareness:
Si Windows tiene aplicado un factor de escala DPI $S \in \{1.0, 1.25, 1.5, 2.0\}$:
$$X_{\text{dpi}} = \text{round}(X_{\text{target}} \cdot S), \quad Y_{\text{dpi}} = \text{round}(Y_{\text{target}} \cdot S)$$

### Catálogo de Resoluciones Estándar Soportadas:
- **16:9 Estándar**: 1280x720 (HD), 1920x1080 (FHD), 2560x1440 (2K QHD), 3840x2160 (4K UHD).
- **16:10 Laptop**: 1920x1200, 2560x1600.
- **21:9 Ultrawide**: 2560x1080, 3440x1440, 5120x2160.
- **32:9 Super Ultrawide**: 3840x1080, 5120x1440.

---

## 5. GESTOR DE ESCRITORIOS VIRTUALES Y RESOLUCIÓN DE CLOAKED WINDOWS

En Windows 10 y 11, las ventanas situadas en escritorios virtuales inactivos no se destruyen: el Desktop Window Manager (DWM) las oculta mediante *cloaking*.

### Diagnóstico de Ventanas Cloaked:
1. **Coordenadas Centinela**: `rect: [-32000, -32000, -31840, -31960]`.
2. **Atributo DWM**:
   ```c
   DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &isCloaked, sizeof(isCloaked));
   // Si isCloaked != 0, la ventana está oculta en otro escritorio virtual.
   ```

### Protocolo de Activación Limpia sin Dañar Procesos:
1. Se consulta el endpoint `GET /windows` del Puente Win32.
2. Si la ventana deseada está marcada con `is_cloaked = true`:
   - Se envía `POST /switch_desktop` con el ID del escritorio correspondiente.
   - Se ejecuta `SwitchToThisWindow(hwnd, TRUE)`.
   - Se espera un ciclo de refresco (150ms) y se verifica que las coordenadas retornen al espacio visible ($X \ge 0, Y \ge 0$).

---

## 6. AISLAMIENTO QUIRÚRGICO DE PERFILES CHROME (ZERO-TASKKILL)

Para evitar colisiones de `SingletonLock` y permitir que el usuario mantenga su Chrome personal abierto mientras Hyperion opera de fondo:

### Algoritmo `seedProfileIfNew`:
1. **Directorio Destino**: `.hyperion/profiles/port_{PORT}/`.
2. **Directorio Origen**: `%LOCALAPPDATA%\Google\Chrome\User Data\Default`.
3. **Lista Negra Estricta de Bloqueos Excluidos**:
   ```text
   LOCK
   LOCK-journal
   SingletonLock
   SingletonCookie
   SingletonSocket
   *-wal
   *-shm
   Crashpad/
   Cache/
   Code Cache/
   GPUCache/
   ```
4. **Archivos Esenciales Preservados**: `Cookies`, `Network/Cookies`, `Preferences`, `Secure Preferences`, `Local Storage/`.
5. **Resultado**: La instancia secundaria levanta en sub-2s con las sesiones activas (WhatsApp, Odoo, Gmail) sin que Chrome proteste por bloqueo de base de datos.

---

## 7. LA LEY INQUEBRANTABLE DE LA CAPA MANUS (DOM OVERLAY V5)

La Capa Manus es un motor inyectado en el navegador que convierte el árbol DOM invisible en una matriz visual interactiva para la IA.

### Características del Motor:
- **Singleton Global**: `window.__HY_MANUS_SINGLETON`. Si ya existe una instancia previa, ejecuta `.destroy()` limpiando `MutationObserver`, listeners y el nodo contenedor `#hyperion-overlay-root`.
- **Bucle Reactivo de 250ms**: Actualiza la posición y visibilidad de los badges ante eventos de scroll, resize o mutaciones dinámicas de frameworks (React, Vue, Owl Odoo).
- **Paleta Cromática Semántica de 10 Colores**:
  1. `#FF3366` (Rosa Neón): Botones de acción primaria y submit.
  2. `#33CCFF` (Azul Cian): Inputs de texto, textareas y contenteditables.
  3. `#33FF66` (Verde Neón): Checkboxes, toggles y radio buttons.
  4. `#FFCC00` (Amarillo Ámbar): Enlaces de navegación (`<a>`).
  5. `#CC33FF` (Púrpura Neón): Menús desplegables y `<select>`.
  6. `#FF6600` (Naranja): Pestañas (*tabs*) y acordeones.
  7. `#00FFCC` (Turquesa): Íconos interactivos y botones SVG.
  8. `#FF0066` (Magenta): Alertas, toasts y badges de estado.
  9. `#99FF33` (Lima): Modales y cabeceras de diálogo.
  10. `#FFFFFF` (Blanco Puro): Elementos interactivos genéricos.
- **Perforación de Shadow DOM**: Recorre recursivamente `element.shadowRoot` para etiquetar botones embebidos en Web Components.
- **Formato del Badge**: Caja flotante en esquina superior izquierda con tipografía bold monospace de 10px, mostrando el identificador `[sid]` asignado.

---

## 8. PIPELINE ANTI-AUTOENGAÑO (VISUAL STATE MUTATION VERIFIER)

Previene falsos positivos donde la IA reporta una tarea como "completada" cuando la interfaz no cambió:

```mermaid
graph TD
    A[Pre-Acción: Snapshot Visual + SID State] --> B[Ejecución de Acción CDP: Click / Type]
    B --> C[Espera Táctica Adaptativa: 400 - 800 ms]
    C --> D[Post-Acción: Nuevo Snapshot + Diff Semántico]
    D --> E{¿Hubo Mutación Real?}
    E -->|Sí: Badge cambió, Toast apareció, Modal cerró| F[✓ ACCIÓN CONFIRMADA COMO EXITOSA]
    E -->|No: Cero mutación en DOM y pHash idéntico| G[⚠️ FALLO DE AUTOENGAÑO DETECTADO -> REINTENTO / FALLBACK]
```

---

## 9. PERFILADOR PROFUNDO DEL HOST Y AUTO-INYECCIÓN EN MASTER PROMPT

Hyperion V5 elimina los turnos de preguntas y diagnósticos ciegos mediante el escaneo de hardware y su persistencia en [`configs/ENVIRONMENT_HOST_PROFILE.md`](file:///c:/Hyperion%20V5/configs/ENVIRONMENT_HOST_PROFILE.md):

### Flujo de Auto-Inyección:
1. Al arrancar el servidor MCP, `EnvironmentProfiler.ts` inspecciona:
   - OS, CPU, RAM, hostname.
   - Monitores activos, resolución, DPI y escritorios virtuales.
   - Rutas de Node.js, Python `.venv`, `adb.exe`, `gh.exe`.
   - Puertos activos en escucha.
2. Escribe el reporte consolidado en `configs/ENVIRONMENT_HOST_PROFILE.md` y `.hyperion/learned_skills/environments/HOST_{hash}.json`.
3. Cuando la IA se conecta, el manejador `prompts/get` (`hyperion_guide`) inyecta este texto en el prompt del sistema.
4. **La IA inicia la sesión sabiendo exactamente todo sobre la máquina en el Turno 0**.

---

## 10. MOTOR DE AUTO-APRENDIZAJE, PLAYBOOKS Y TOKEN ECONOMIZER

### A. Filosofía Push-Button ("Como Aplastar Botones"):
- Si una tarea es recurrente (ej. enviar balance en Odoo o abrir WhatsApp), la IA la ejecuta mediante:
  ```typescript
  await use_tool("omni_button_press", { button: "odoo:send_statement", params: { ... } });
  ```
  - **Latencia**: $< 250\text{ ms}$.
  - **Gasto de Tokens**: **0 tokens** de re-exploración de pantallas.

### B. Token Economizer (Ahorro > 90%):
1. **Compresión Semántica de DOM**: Poda estilos inline, SVGs gigantes, nodos invisibles y contenedores decorativos, transformando volcados de 150 KB en listas de 3.5 KB.
2. **Caché Visual Perceptual (`pHash` Delta)**:
   - Calcula el hash de 64 bits de la pantalla.
   - Si el cambio visual es $< 2.0\%$, retorna el token `unchanged` en vez de transmitir una imagen base64 de 1,600 tokens.

---

## 11. MATRIZ DE FALLBACKS EN CASCADA DE 3 NIVELES

| Superficie | Operación | Nivel 1 (Primario) | Nivel 2 (Secundario) | Nivel 3 (Rescate) |
| :--- | :--- | :--- | :--- | :--- |
| **Web** | Clic en Elemento | `Input.dispatchMouseEvent` en 3 fases | `Element.click()` sintético vía JS | Clic físico Win32 por coordenadas absolutas |
| **Web** | Escribir Texto | `Input.dispatchKeyEvent` emulando teclado | Asignación de `.value` + evento `input` | Pegado atómico vía Portapapeles (`Ctrl+V`) |
| **Desktop** | Enfocar Ventana | `SetForegroundWindow` Win32 | `SwitchToThisWindow` con bypass cloaked | Conmutación forzada de escritorio virtual |
| **Mobile** | Tocar Botón | XML UIAutomator por `resource-id` | OCR Text Bounding Box | Toque físico por coordenadas de pantalla |
| **Universal** | Ejecutar Tarea | Playbook compilado (`omni_button_press`) | Reparación Delta con Capa Manus | Exploración asistida paso a paso |

---

## 12. LOS 4 GRANDES MOTORES DE SUPERPODERES

### 💻 Motor A: Superpoderes de Terminal (`src/terminal/`)
- **Ejecución Universal Multi-Shell**: Ejecución controlada en PowerShell 7, CMD y Bash con timeouts estrictos y captura de `exitCode`, `stdout` y `stderr`.
- **Gestor de Procesos en Segundo Plano (`ProcessManager`)**:
  - Desacoplamiento de procesos (`spawnBackgroundProcess`) para dev servers, watchers y túneles.
  - Inyección interactiva por `stdin` (`sendProcessInput`).
  - Buffer circular de logs en memoria para auditoría sin bloqueos (`getProcessLogs`).
  - Terminación atómica del árbol de procesos (`taskkill /pid ... /T /F` en Windows) garantizando cero procesos huérfanos.

### 🌐 Motor B: Superpoderes de Chrome Dev CDP (`src/browser/` & `src/overlay/`)
- **Capa Manus V5**: Inyección en runtime evaluada vía CDP con patrón Singleton estricto (`window.__HY_MANUS_SINGLETON`), 10 colores semánticos y repintado dinámico a 250ms.
- **Perforación Recursiva de Shadow DOM**: Búsqueda en profundidad a través de `element.shadowRoot` para componentes Web (Lit, Polymer, Odoo Owl).
- **Pipeline Anti-Autoengaño**: Verificación de mutación de 4 vectores (URL, SIDs, toasts/modales y delta pHash) tras espera reactiva de 400-800ms.
- **Cero Popups de Subida y Descarga**: Intercepción nativa de `Page.setInterceptFileChooserDialog` e inyección de archivos por `DOM.setFileInputFiles`.
- **Inspección de Tráfico y Almacenamiento**: Lectura y escritura de Cookies y LocalStorage en caliente.

### 🖥️ Motor C: Superpoderes de Windows Win32 (`src/desktop/`)
- **Win32 Bridge en puerto dinámico (base 9903)**:
  - Control de ventanas con detección de `DWMWA_CLOAKED` y coordenadas virtuales negativas `(-32000, -32000)` para respeto de escritorios virtuales (Regla 18).
  - Inyección de hardware `SendInput` con scancodes DirectInput para compatibilidad total con videojuegos, emuladores y aplicaciones de escritorio nativas.
  - Portapapeles atómico (lectura/escritura) y OCR en pantalla.

### 📱 Motor D: Superpoderes de Artemis Android (`src/mobile/`)
- **Google Artemis Engine**:
  - Dual Mode: Artemis Flash (loop reactivo rápido) y Artemis Pro (bucle Plan-Execute-Verify con checkpoints).
  - Inspección XML y element grounding dinámico con UIAutomator2.
  - Filosofía "Dynamic-First, Coordinate-Fallback".
  - Bypass de almacenamiento: Extracción directa de archivos (`adb pull /sdcard/...`).
  - Intercepción de códigos 2FA y SMS en tiempo real desde `dumpsys notification`.

---

## 13. SUITE DE 58+ HERRAMIENTAS NATIVAS MCP & AGENTES CLI

### A. Pilar 1: Código Quirúrgico y Toolchains (`src/code/`)
- `CodeFileSystem`: Modificación de archivos mediante diffs quirúrgicos con preservación milimétrica de whitespace. `code_view_file`, `code_write_file`, `code_edit_file`, `code_grep_search`, `code_list_dir`.
- `GitSuperpowers`: `git_ops` sobre repositorios locales (`status`, `diff`, `log`, `commit`).
- `RuntimeToolchain`: Detección automática y ejecución de `uv`, `npm`, `cargo`, `docker`, `python`, `node`, `opencode`.

### B. Pilar 2: Terminal PTY, Buffer 2D y REPLs Persistentes (`src/terminal/`)
- `InteractiveTerminalSession`: Soporte TTY interactivo con prompts regex y señales físicas (`CTRL_C`, `EOF`, `ESCAPE`).
- `TerminalScreenBuffer`: Matriz virtual de 80x24 caracteres para lectura bidimensional de TUIs (OpenCode, lazygit, curses).
- `PersistentReplEngine`: REPLs con persistencia de variables y estado en Python, Node.js y PowerShell.
- `CliAgentRunner`: Subproceso especializado para OpenCode, Aider y Claude Code CLI.

### C. Pilar 3: Windows PyAutoGUI & Games Superbridge (`src/desktop/` & `src/games/`)
- `PyAutoGuiEngine`: Worker en Python con curvas de Bézier cúbicas, clics estocásticos, template matching OpenCV (`locate_image`) y captura MSS sub-15ms con fallback de escritorio virtual cloaked (Regla 18).
- `GamesSuperbridge`: Puente REST (puerto dinámico, base 9903) con parches binarios en memoria para GTA San Andreas Mixed (Vinewood NOP, DirectShow NULL check, AddDamageAtomic NOP).

### D. Pilar 4: Chrome Core V2 CDP (`src/browser/`)
- `CdpNativeTools`: Clics biomecánicos en 3 fases, tipeo estocástico, screencast live streaming, exportación a PDF, extracción semántica.

### E. Pilar 5: Enterprise Workflow & Vault (`src/enterprise/` & `src/workflow/`)
- `OutlookSuperpowers`: Automatización COM de Outlook Desktop (.Reply en hilo sin `.Save()`, Outbox == 0, cancelación a vendor).
- `OdooSuperpowers`: Cliente JSON-RPC autenticado para Odoo 18 (`https://company.odoo.com`).
- `AssetVaultManager`: Bóveda persistente en `.hyperion/vault/` para comprobantes, PDFs y plantillas.
- `WorkflowArchiver` & `WorkflowDocSync`: Registro JSONL de acciones y sincronización viva a `MASTER_PROMPT_WORKFLOW_AERA.md`.

---

## 14. TRINITY MISSION CONTROL PILOT UI (DASHBOARD MODULAR)

### A. Arquitectura Modular (`src/ui/`)
```text
src/ui/
├── types/MissionControlTypes.ts        # Contratos DTO, eventos Socket.IO y telemetría
├── controllers/
│   ├── StreamController.ts            # Captura de frames y clics interactivos
│   ├── PortsController.ts             # Inspección, escaneo de rangos y hot-update
│   ├── MacroController.ts             # Botonera táctica y despacho de playbooks
│   └── VaultController.ts             # Explorador de assets y journal de workflow
├── services/
│   ├── FramebufferStreamer.ts         # Pipeline de frames con fallback SVG
│   └── TelemetryBroadcaster.ts        # Métricas RAM/CPU y Socket.IO push
├── MissionControlServer.ts            # Servidor Express + Socket.IO en :9100+
└── public/
    ├── index.html                     # Maquetación HTML5 semántica y jerarquía de divs
    ├── css/ (tokens.css, layout.css, components.css, modal.css)
    └── js/ (state.js, socket-client.js, viewport-renderer.js, badge-interactor.js, tactical-hud.js, app.js)
```

### B. Canales de Streaming y REST API:
- `GET /api/health`: Estado del servicio y tiempo de actividad.
- `GET /api/telemetry`: Métricas completas de RAM, CPU, puertos y estado de las 3 superficies.
- `GET /api/stream/frame/:surface`: Frame en tiempo real con dimensiones y badges.
- `POST /api/stream/click`: Despacho de clic en badge (Chrome) o coordenadas físicas (Win32/Android).
- `GET /api/ports` & `POST /api/ports/update`: Reconfiguración de puertos en caliente.
- `GET /api/macros` & `POST /api/macros/execute`: Catálogo de macros y ejecución táctica 0-token.
- `GET /api/vault/assets` & `GET /api/vault/journal`: Exploración de la memoria operativa.

---

## 15. BUENAS PRÁCTICAS DE CÓDIGO Y ESTÁNDARES DE INGENIERÍA
1. **Separación Estricta de Responsabilidades (SoC)**: Servicios desacoplados, controladores delgados, persistencia aislada en DAOs y tipos fuertemente tipados con TypeScript.
2. **Cero `any` Injustificado**: Todos los contratos de entrada/salida usan interfaces exhaustivas.
3. **Manejo de Errores Defensivo**: Fallbacks visuales SVG cuando las superficies están offline, reconexión automática en WebSocket/Socket.IO y salvaguardas de timeouts en subprocesos.
4. **Semántica de Maquetación**: Estructura limpia de contenedores `div` con BEM, diseño accesible y variables CSS centralizadas.

---

## 16. BÓVEDA DE CREDENCIALES DINÁMICAS Y ZERO-POPUP FILE INTERCEPTOR

### A. Dynamic Credentials Vault (`DynamicCredentialManager.ts`)
- **Cero Hardcoding**: Ninguna contraseña, llave API o token confidencial se almacena en archivos rastreados por Git.
- **Cifrado AES-256-GCM**: La bóveda almacena secretos en formato binario cifrado en `.hyperion/vault/credentials.enc`.
- **Carga Local Desacoplada**: Al inicializarse, lee `configs/credentials.local.json` si existe, registrando credenciales en memoria y cifrándolas.
- **Aislamiento en `.gitignore`**: Exclusión estricta de `configs/credentials.local.json`, `*.local.json`, `*.secret.*` y `.hyperion/vault/`.
- **Resolución en Tiempo de Ejecución**:
  - `OdooSuperpowers`: Resuelve credenciales dinámicamente (`odoo:username`, `odoo:password`) o descubre la cookie `session_id` del Chrome activo vía CDP.
  - `AeraSystemBridge`: Resuelve token de autenticación dinámico (`company:api_token`).
  - `OutlookSuperpowers`: Auto-descubre cuentas MAPI activas vía Python COM (`user@example.com`).
- **Enmascaramiento Visual**: La función `maskValue` formatea secretos como `Dy****6!` o `Su****45` para proteger la privacidad en logs y Mission Control.
- **HUD Modal en Mission Control UI**: Permite al usuario consultar, ingresar o actualizar credenciales dinámicas en caliente sin reiniciar servicios ni tocar archivos.

### B. Chrome Core V2 Zero-Popup FileInterceptor (`FileInterceptor.ts`)
- **Problema de Automatización Tradicional**: Al hacer clic en un `<input type="file">`, el sistema operativo levanta un diálogo Win32 modal (`GetOpenFileNameW`) que bloquea el hilo del navegador y congela a los agentes autónomos.
- **Solución Nativa CDP**: `FileInterceptor` activa `Page.setInterceptFileChooserDialog({ enabled: true })`.
- **Flujo de Intercepción Asíncrona**:
  1. La IA llama a `BrowserMediaTools.uploadFileZeroPopup(selector, [filePaths])`.
  2. Si el diálogo del explorador se dispara, el evento `Page.fileChooserOpened` lo intercepta en el backend.
  3. Hyperion inyecta la lista de archivos directamente en el nodo DOM mediante `DOM.setFileInputFiles({ files, backendNodeId })` sin mostrar interfaz gráfica en Windows.
  4. Si no se abre diálogo modal, Hyperion resuelve el selector CSS y asigna los archivos directamente en el nodo de entrada.
- **Compatibilidad Garantizada**: Funciona con subidas directas y drag-and-drop en Odoo 18, Gmail Web, Facebook Creator Studio, TikTok Studio e Instagram Web.



---

## 17. FASE 10 SUPREMA: PREFLIGHT TOOLCHAIN AUTO-INSTALLER, MOTOR DUAL DE PUERTOS, CONSOLA ELEVADA Y HIERARCHICAL MCP TOOLS

### A. Preflight Toolchain Auto-Installer (`PreflightToolchainInstaller.ts`)
- **Autonomía Total en Frío**:
  - Audita el entorno de ejecución en sub-500ms antes de operar.
  - Verifica módulos Node.js nativos y dependencias en `node_modules`.
  - Audita el stack de Python 3.10+ en sub-200ms con un evaluador JSON en bloque (`requirements.txt`).
  - Localiza el binario de `adb.exe` en el PATH, Android SDK o sockets locales WSA (`127.0.0.1:58526`).
  - Auto-instala el navegador Chromium Playwright si está ausente.
  - Levanta automáticamente el daemon del Desktop Superbridge en su puerto dinámico (base 9903) si se encuentra inactivo.
- **Modos de Operación**:
  - Silencioso y no bloqueante en cada arranque del servidor.
  - Asistido con barra de telemetría y terminal en vivo vía `bin/hyperion.js --setup` o botón en Mission Control Web UI.

### B. Motor de Puertos Dinámicos Dual (`DynamicPortManager.ts` & `manage_ports.ps1`)
- **Modo Cascada Contiguo (Predeterminado)**:
  - 9 puertos estrictamente contiguos (`9900..9908`).
  - Detección automática de colisiones y desplazamiento de bloque continuo (`scanContiguousCascadeBlock`).
- **Modo Manual Personalizado**:
  - Asignación libre de puertos individuales por superficie (Chrome CDP en `9222`, UI en `9900`, Bridge en `9903`, ADB en `5037`).
  - Persistencia bidireccional en `configs/omni.config.json` y `.hyperion/ports_state.json`.
  - Liberador inteligente de puertos huérfanos (`manage_ports.ps1 -Action free-ports`) respetando la Ley Zero-Taskkill de Chrome de usuario.

### C. Ejecutor Universal Elevado (`START_HYPERION_ADMIN.bat`) y Acceso Directo
- **Auto-Elevación UAC Forzosa**: Verifica `net session` y se auto-eleva vía PowerShell (`-Verb RunAs`).
- **Acceso Directo en Escritorio con Bit 0x20**: `%USERPROFILE%\Desktop\HYPERION V5 ADMIN.lnk` tiene el Byte 21 fijado con `0x60` (`SLDF_RUNAS_USER`), exigiendo permisos de Administrador nativamente en cada doble clic.
- **Temporizador No Bloqueante (`choice /t 15 /d 1`)**: Auto-inicia en modo cascada en 15s si no hay interacción humana.
- **Atajos Directos CLI**: Banderas `1`, `2`, `3`, `4`, `7`, `9`, `--status`, `--free-ports`, `--setup`, `--ui` para ejecución instantánea.
- **Bypass de Latencia Windows Defender**: Aplica `Add-MpPreference -ExclusionPath` en el arranque, acelerando compilaciones hasta un 400%.

### D. Jerarquización MCP de 2 Tiers (Ahorro del 82% de Tokens)
- **Tier 1 (Macro Directives)**: Expone por defecto solo ~18 herramientas maestras (`omni_orchestrate_goal`, `omni_subchief_invoke`, `hyperion_status`, `omni_tools_catalog`), reduciendo el schema footprint de 18,000 tokens a ~3,200 tokens.
- **Tier 2 (Herramientas Granulares)**: Disponibles y ejecutables transparentemente a través del router backend y descubribles en vivo vía `omni_tools_catalog`.
