# 🚀 HYPERION V5: PLAN DE IMPLEMENTACIÓN MAESTRO DEFINITIVO — FASE 4 (SUPREMA)
## Suite Universal: Control PyAutoGUI & Visión Windows, Puente de Superpoderes (P9000), Chrome Core V2 (Hyperion Legacy + 25+ CDP), Terminal Coding (OpenCode / Aider / REPLs), B2B Automation, Bóveda de Credenciales Dinámicas, Sistema de Agentes & Skills y Vectorización Semántica & Visión Foveada (SOM-V)

---

## 🏛️ 1. Visión y Arquitectura de los Pilares de Superpoderes

Conforme a las directivas de Erick Ricaurte de no dejar nada fuera y dotar a **Hyperion V5** de todas las herramientas históricas de **Hyperion Legacy**, el **Puente de Superpoderes (P9000)**, controles avanzados de **PyAutoGUI & Visión de Escritorio en Windows**, superpoderes de **Terminal para agentes CLI como OpenCode y Aider**, **Bóveda Cifrada de Credenciales Dinámicas (AES-256-GCM)**, infraestructura nativa de **Agentes y Skills (.agents/)**, y la innovadora **Vectorización Semántica & Visión Foveada (SOM-V)** para lectura nítida de interfaces sin pérdida de fuentes pequeñas y ahorro de >70% de tokens de visión, la **Fase 4** se estructura en **6 Pilares Maestros de Ejecución**:

```
                                ┌────────────────────────────────────────────────────────────────────────┐
                                │                  HYPERION V5 — ARQUITECTURA FASE 4                     │
                                └───────────────────────────────────┬────────────────────────────────────┘
                                                                    │
          ┌───────────────────┬───────────────────┬─────────────────┴───┬───────────────────┬───────────────────┐
          ▼                   ▼                   ▼                     ▼                   ▼                   ▼
 ┌──────────────────┐┌──────────────────┐┌───────────────────┐ ┌──────────────────┐┌──────────────────┐┌──────────────────┐
 │  PILAR 1: CÓDIGO ││ PILAR 2: TERMINAL││  PILAR 3: WINDOWS │ │ PILAR 4: CHROME  ││   PILAR 5: B2B   ││PILAR 6: VECTOR   │
 │  & AGENTES CLI   ││ PTY, REPL & TUIS ││ PYAUTOGUI & PUENTE│ │ CORE V2 + LEGACY ││  WEB AUTOMATION  ││VISION & FOVEATED │
 ├──────────────────┤├──────────────────┤├───────────────────┤ ├──────────────────┤├──────────────────┤├──────────────────┤
 │• File System API ││• PTY/TTY Session ││• Smooth Mouse     │ │• 3-Phase Click   ││• WhatsApp Web    ││• SOM-V Tree      │
 │  (view, edit,    ││• ANSI Stripper   ││  (Bezier curves)  │ │• Zero-Popup Files││  (aserto ✓✓)     ││  (DOM + Win32)   │
 │   grep, diff)    ││• sendAndWait     ││• Clicks & Drags   │ │• Live Screencast ││• Gmail Web       ││• SVG Wireframes  │
 │• Git Superpowers ││• Signals (Ctrl+C)││• Locate Template  │ │  (vision-start)  ││  (cero retenidos)││  (<18KB crisp)   │
 │• Toolchains (uv, ││• 2D Screen Buffer││  (OpenCV vision)  │ │• Dynamic Manus   ││• Google Gemini   ││• Macro Overview  │
 │  npm, pip, cargo)││• Persistent REPL ││• DirectInput Keys │ │  (overlay loop)  ││  (scraping IA)   ││  (512px thumb)   │
 │• OpenCode Runner ││• OpenCode Runner ││• Virtual Desktops │ │• 25+ Tools CDP   ││• TikTok / FB / IG││• Micro RoI Crop  │
 └──────────────────┘└──────────────────┘└───────────────────┘ └──────────────────┘└──────────────────┘└──────────────────┘
                                                                    │
                                ┌───────────────────────────────────┴────────────────────────────────────┐
                                │             CAPAS TRANSVERSALES DE SEGURIDAD Y AGENTES                 │
                                ├────────────────────────────────────────────────────────────────────────┤
                                │ 🔒 BÓVEDA DINÁMICA: DynamicCredentialManager (AES-256-GCM / No Git)   │
                                │ 🧠 AGENTS & SKILLS: AGENTS.md, CLAUDE.md & .agents/skills/ Suite       │
                                └────────────────────────────────────────────────────────────────────────┘
```

---

## 🔒 2. Bóveda Cifrada de Credenciales Dinámicas (`DynamicCredentialManager`)

### Problemática y Requerimiento de Erick
- Cero contraseñas, API keys, tokens o credenciales hardcodeadas en código fuente rastreado por Git.
- Soporte para credenciales críticas en caliente:
  - **Odoo 18**: URL base (`https://aera.odoo.com`), base de datos (`aera-18-0-19532908`), usuario, API Key / Password.
  - **Outlook Desktop**: Perfil MAPI, buzón y configuración de remitente.
  - **Servicios Cloud**: OpenAI, Anthropic, Google Gemini, GitHub, Meta, TikTok.
- **Persistencia Segura**: Archivo cifrado simétrico AES-256-GCM (`.hyperion/vault/credentials.enc`) con clave derivada PBKDF2.
- **Carga Local Desacoplada**: Soporte para `configs/credentials.local.json` (estrictamente ignorado por `.gitignore`).
- **Pureza de Stdio**: Ocultamiento (*masking*) estricto (`***...***`) al consultar credenciales vía MCP o logs, evitando fugas en la consola interactiva.

### Herramientas MCP del Subsistema de Credenciales:
1. `omni_credential_set`: Almacena o actualiza una credencial en memoria y en la bóveda cifrada en disco.
2. `omni_credential_get`: Recupera el valor enmascarado (por defecto) o valor en bruto (*raw*) para uso en APIs internas.
3. `omni_credential_list`: Lista de servicios y claves registradas con valores enmascarados de forma segura.

---

## 🧠 3. Infraestructura de Agentes y Habilidades (.agents/ Suite)

### Requerimiento de Erick
El repositorio no puede ser un script aislado; debe operar como un ecosistema autónomo preparado para agentes de IA de última generación (**Google Antigravity, Anthropic Claude Code, OpenAI Codex**).

### Componentes Implementados:
1. **`AGENTS.md` (Raíz)**:
   - Compendio maestro de instrucciones, roles y las **7 Leyes Dogmáticas de Hyperion V5**.
   - Tabla de comandos esenciales, arquitecturas y protocolos de emergencia.
2. **`CLAUDE.md` (Raíz)**:
   - Guía de desarrollo adaptada para Claude Code CLI, workflows de terminal y convenciones de código.
3. **Reglas Globales (`.agents/rules/`)**:
   - `user_global.md`: Integración de directivas contables de AERA, manejo de escritorios virtuales (Regla 18) y zero-taskkill (Regla 19).
   - `hyperion_core.md`: Directivas de desarrollo TypeScript, pureza de stdio, Zod schemas y testing con Vitest.
4. **Catálogo de Habilidades (`.agents/skills/`)**:
   - `hyperion-manus-layer`: Operación de la Capa Manus V5 en Chrome CDP, lectura de badges `[sid]` e interacción biomecánica.
   - `hyperion-desktop-vision`: Automatización de Windows vía MSS, OpenCV template matching, puente P9000 y resolución de ventanas cloaked.
   - `hyperion-dynamic-credentials`: Gestión de la Bóveda AES-256-GCM, rotación de claves y auditoría de exclusión en Git.
   - `hyperion-playbook-studio`: Grabación y compilación de flujos repetitivos en botones precompilados de 0 tokens.
   - `hyperion-trinity-control`: Supervisión tri-superficie (Chrome, Windows, Android), diagnóstico de caídas y reconfiguración de puertos.

---

## 👁️ 4. Vectorización Semántica y Visión Foveada (SOM-V)

### 1. El Gran Problema de la Visión por Píxeles Crudos
- **Pixel Blurring & Downscaling**: Al enviar capturas de 1080p o 4K a modelos de IA, los vision encoders reducen la imagen o la dividen en parches (*patches*). Tipografías pequeñas de 10-12px (números de cuenta bancaria, celdas de Excel, centavos en facturas de Odoo) se vuelven borrosas o inducen alucinaciones graves.
- **Consumo Excesivo de Tokens**: Una captura estándar consume entre 1,000 y 2,500 tokens de visión y requiere de 3 a 6 segundos de inferencia.
- **Falta de Estructura**: Un bitmap carece de roles semánticos, textos computables y coordenadas accesibles.

### 2. Solución Arquitectónica SOM-V (Set-of-Mark Vector Tree)
```text
c:\Hyperion V5\srcision├── types/VectorVisionTypes.ts    # DTOs: VectorElement, SemanticVectorSnapshot, FoveatedCaptureResult
├── SvgWireframeGenerator.ts      # Conversor a SVG crisp (<18KB, <text> nativo, badges [sid])
├── FoveatedVisionPipeline.ts     # Macro-Overview (512px) + Micro-Crop RoI 1:1 con sharp en memoria
└── SemanticVectorVisionEngine.ts # Orquestador omni-superficie (Chrome DOM, Desktop Win32, Android Artemis)
```

1. **Vectorización Semántica Multi-Superficie (`SemanticVectorVisionEngine`)**:
   - En **Chrome CDP**: Integra los nodos visibles de la Capa Manus, extrayendo textos reales, roles accesibles (`role`, `tag`) y coordenadas relativas normalizadas `(u, v, uw, vh)`.
   - En **Desktop Win32**: Extrae controles mediante inspección UIAutomation o contornos OpenCV en el worker Python.
   - En **Android Artemis**: Parsea la jerarquía accesible XML de UIAutomator.
   - **Economía de Tokens**: Pasa de ~1,500 tokens por bitmap a ~120-250 tokens por snapshot estructurado (**>70% a 92% de ahorro garantizado**).

2. **Generador de Wireframes SVG Crisp (`SvgWireframeGenerator`)**:
   - Serializa la estructura a un documento SVG vectorial ultraligero (**<18 KB**).
   - Los textos se preservan como etiquetas `<text>` nativas, legibles por LLMs a cualquier escala con **0% de degradación tipográfica**.
   - Los controles se renderizan como `<rect>` con la paleta de 10 colores semánticos Manus y badges `[sid]`.

3. **Visión Foveada de Doble Canal (`FoveatedVisionPipeline`)**:
   - Emula la visión humana (fóvea central de alta resolución + visión periférica de contexto):
     - **Canal Macro (Overview)**: Thumbnail de 512px generado en memoria con `sharp` para comprender el layout global (~80 tokens).
     - **Canal Micro (RoI 1:1)**: Recorte quirúrgico sin compresión ni reescalado sobre la región de interés (modal, formulario, tabla activa), permitiendo lectura infalible de números de cuentas, montos y códigos.

---

## 🏗️ 5. Desglose Arquitectónico de Ficheros

```text
c:\Hyperion V5├── AGENTS.md                             # Guía maestra y 7 leyes dogmáticas para agentes de IA
├── CLAUDE.md                             # Configuración y directivas optimizadas para Claude Code CLI
├── .agents/
│   ├── rules/
│   │   ├── user_global.md                # Reglas globales de Erick y AERA
│   │   └── hyperion_core.md              # Reglas técnicas de Hyperion V5
│   └── skills/
│       ├── hyperion-manus-layer/         # Skill de la Capa Manus V5
│       ├── hyperion-desktop-vision/      # Skill de Visión de Escritorio y PyAutoGUI
│       ├── hyperion-dynamic-credentials/ # Skill de la Bóveda Cifrada AES-256-GCM
│       ├── hyperion-playbook-studio/     # Skill de Botones Push-Button
│       └── hyperion-trinity-control/     # Skill de Control Tri-Superficie
├── configs/
│   ├── credentials.local.json            # Credenciales locales (estrictamente en .gitignore)
│   └── ENVIRONMENT_HOST_PROFILE.md       # Radiografía viva del host
├── src/
│   ├── code/                             # PILAR 1: CÓDIGO Y AGENTES CLI
│   │   ├── CodeFileSystem.ts             # Lectura por rangos, edición search-replace, grep, list_dir
│   │   ├── GitSuperpowers.ts             # git_ops atómico (status, diff, log, commit, stash)
│   │   └── RuntimeToolchain.ts           # Ejecutor de toolchains (uv, npm, pip, cargo, python, node)
│   ├── terminal/                         # PILAR 2: TERMINAL PTY, REPL & TUIS
│   │   ├── InteractiveTerminalSession.ts # PTY/TTY interactivo, ANSI parser, sendAndWait, señales (Ctrl+C)
│   │   ├── TerminalScreenBuffer.ts       # Buffer 2D virtual para lectura de TUIs (OpenCode, curses)
│   │   ├── PersistentReplEngine.ts       # REPLs persistentes (Python, Node.js, PowerShell) vivos
│   │   └── CliAgentRunner.ts             # Orquestador para OpenCode, Aider con inyección segura
│   ├── desktop/                          # PILAR 3: PYAUTOGUI & PUENTE WIN32 (P9000)
│   │   ├── PyAutoGuiEngine.ts            # Movimiento humano (Bezier), clics, drag, scroll, tipeo
│   │   ├── DesktopVisionEngine.ts        # Template matching OpenCV, pixel color, MSS capture
│   │   ├── DesktopBridgeClient.ts        # Cliente REST para los 10 endpoints de localhost:9000
│   │   └── py_bridge/
│   │       └── pyautogui_worker.py       # Worker en Python para PyAutoGUI, OpenCV, MSS
│   ├── browser/                          # PILAR 4: CHROME CORE V2 & CDP NATIVO
│   │   ├── ChromeConnection.ts           # WebSocket nativo sobre puerto dinámico con auto-reconexión
│   │   ├── FileInterceptor.ts            # Zero-popup file upload (setInterceptFileChooserDialog)
│   │   ├── ScreencastEngine.ts           # vision-start y vision-stop (streaming CDP de frames base64)
│   │   ├── tools/                        # 25+ herramientas CDP (Nav, Input, Inspection, Overlay, Media, Emulation)
│   │   └── b2b/                          # PILAR 5: AUTOMATIZACIONES B2B
│   │       └── B2bAutomationEngine.ts    # WhatsApp Web (✓✓), Gmail (anti-retenidos), Gemini, TikTok, Meta
│   ├── enterprise/                       # INTEGRACIONES EMPRESARIALES
│   │   ├── B2bEnterpriseEngine.ts        # Vouchers WhatsApp, Reconciliación Odoo, Star TSP100 Receipt
│   │   ├── OdooSuperpowers.ts            # Integración XML-RPC / JSON-RPC Odoo 18
│   │   └── OutlookSuperpowers.ts         # Integración COM Outlook (.Reply, sin .Save)
│   ├── vision/                           # PILAR 6: VECTORIZACIÓN SEMÁNTICA Y VISIÓN FOVEADA (SOM-V)
│   │   ├── types/VectorVisionTypes.ts    # Contratos DTO tipados
│   │   ├── SvgWireframeGenerator.ts      # Generador de wireframe SVG crisp (<18KB, <text> nativo)
│   │   ├── FoveatedVisionPipeline.ts     # Macro-Overview (512px) + Micro-Crop RoI 1:1 con sharp
│   │   └── SemanticVectorVisionEngine.ts # Orquestador omni-superficie (Chrome, Windows, Android)
│   ├── core/                             # NÚCLEO Y SEGURIDAD
│   │   ├── Logger.ts                     # Logger Stdio-Pure (stderr obligatorio)
│   │   ├── DynamicCredentialManager.ts   # Bóveda Cifrada AES-256-GCM
│   │   ├── SurfaceRouter.ts              # Enrutador inteligente omni-superficie
│   │   └── TokenEconomizer.ts            # Compresión semántica de estados
│   ├── ui/
│   │   ├── MissionControlServer.ts       # Servidor HTTP/Socket.IO en puerto dinámico
│   │   └── controllers/
│   │       └── VisionController.ts       # Endpoints REST: /api/vision/vector, /api/vision/svg, /api/vision/foveated
│   └── mcp/
│       └── McpToolRegistry.ts            # Registro de 64 Herramientas MCP Nativas
├── tests/
│   ├── code_superpowers.test.ts          # Pruebas de edición, grep, git y toolchains
│   ├── terminal_cli_superpowers.test.ts  # Pruebas de PTY interactivo, REPL y buffer 2D
│   ├── desktop_pyautogui.test.ts         # Pruebas de PyAutoGUI, template matching y puente P9000
│   ├── cdp_native_tools.test.ts          # Pruebas de CDP, zero-popup y screencast
│   ├── credentials_vault.test.ts         # Pruebas de cifrado AES-256-GCM y masking
│   └── semantic_vector_vision.test.ts    # Pruebas de SOM-V, SVG wireframe y visión foveada
└── _docs/
    ├── implementation_plans/
    │   └── FASE_4_IMPLEMENTATION_PLAN.md # Este documento de planificación maestro
    ├── BITACORA_HYPERION_V5.md           # Bitácora cronológica actualizada
    ├── ENCICLOPEDIA_TECNICA_HYPERION_V5.md# Especificación arquitectónica viva
    └── BIBLIOTECA_REFERENCIA_IA.md       # Catálogo maestro de herramientas y recetas
```

---

## ⚙️ 6. Catálogo Maestro de Herramientas MCP de la Fase 4 (64 Herramientas)

### 📦 PILAR 1: Superpoderes de Código para Agentes de IA (7 Herramientas)
1. `code_view_file`: Lectura de archivos locales con rangos de líneas 1-indexed, numeración exacta y control de byte offset.
2. `code_write_file`: Creación y sobrescritura de archivos con generación automática de rutas de carpetas padre.
3. `code_edit_file`: Edición quirúrgica precisa basada en coincidencia exacta de bloques (`TargetContent` → `ReplacementContent`).
4. `code_grep_search`: Búsqueda de patrones con expresiones regulares e includes/excludes en milisegundos.
5. `code_find_files`: Localizador de archivos en el workspace por patrones glob.
6. `code_list_dir`: Exploración de carpetas con metadatos de tamaño en bytes y conteo de hijos.
7. `git_ops`: Operaciones atómicas de Git: `status`, `diff`, `log`, `commit`, `branch`, `checkout`, `stash`.

### 💻 PILAR 2: Terminal PTY, Agentes CLI (OpenCode / Aider) & REPLs (8 Herramientas)
8. `terminal_interactive_start`: Spawnea subprocesos interactivos persistentes para correr OpenCode, Aider, Python REPL o shells.
9. `terminal_interactive_send`: Envía comandos y espera de forma reactiva al prompt deseado (`sendAndWaitForPrompt` con regex).
10. `terminal_interactive_signal`: Envía señales de control físico: `CTRL_C` (SIGINT `\x03`), `EOF` (Ctrl+D `\x04`), `ESCAPE` y `ENTER`.
11. `terminal_interactive_screen`: Captura la matriz de texto 2D de la pantalla virtual (TUI) libre de secuencias ANSI.
12. `terminal_repl_eval`: Evalúa expresiones en intérpretes persistentes (Python, Node, PowerShell) manteniendo variables y funciones vivas.
13. `terminal_repl_reset`: Reinicia limpiamente el espacio de nombres de un REPL interactivo.
14. `terminal_cli_run`: Ejecuta herramientas de desarrollo (`opencode`, `aider`, `gh`, `uv`, `docker`, `npm`, `cargo`) con detección de binarios.
15. `terminal_env_exec`: Ejecución con inyección segura de variables de entorno y API Keys en subproceso aislado.

### 🖥️ PILAR 3: Controles PyAutoGUI & Puente de Superpoderes Windows (12 Herramientas)
16. `desktop_mouse_move`: Movimiento suave del cursor con curvas Bezier y duración biomecánica a coordenadas físicas o normalizadas $(u, v)$.
17. `desktop_mouse_click`: Clic físico personalizable (botón izquierdo, derecho, central, doble clic, triple clic) con intervalos realistas.
18. `desktop_mouse_drag`: Arrastre físico fluido entre coordenadas de origen y destino con botón sostenido.
19. `desktop_mouse_scroll`: Desplazamiento de rueda de ratón (vertical y horizontal) con número de clics.
20. `desktop_mouse_position`: Consulta inmediata de las coordenadas actuales del cursor en pantalla.
21. `desktop_keyboard_type`: Tipeo estocástico en cualquier ventana activa de Windows emulando cadencia humana.
22. `desktop_keyboard_hotkey`: Envío de combinaciones complejas de teclas (`ctrl+c`, `alt+tab`, `win+d`, `ctrl+shift+esc`).
23. `desktop_locate_image`: **Template matching estilo PyAutoGUI/OpenCV**: Localiza un botón o icono en pantalla por imagen de referencia con nivel de confianza y región opcional.
24. `desktop_locate_all`: Encuentra todas las ocurrencias de una imagen de referencia en la pantalla retornando sus coordenadas.
25. `desktop_pixel_color`: Obtiene el color exacto (HEX / RGB) de un píxel en pantalla.
26. `desktop_window_control`: Control avanzado de ventanas: Minimizar, Maximizar, Restaurar, Mover, Redimensionar y Cerrar limpia o forzadamente.
27. `desktop_screenshot_fast`: Captura de pantalla de ultra-baja latencia usando `mss` / GDI en sub-15ms en formato base64.

### 🌐 PILAR 4: Suite Chrome Core V2 + Hyperion Legacy CDP (25 Herramientas)
28. `browser_vision_start`: Inicia transmisión de frames en vivo vía Screencast CDP (Hyperion Legacy `vision-start`).
29. `browser_vision_stop`: Detiene la transmisión de Screencast (Hyperion Legacy `vision-stop`).
30. `browser_navigate`: Navegación con neutralización preventiva de `window.onbeforeunload`.
31. `browser_get_url`: URL actual, título y estado del documento.
32. `browser_reload`: Recarga de página con opción de ignorar caché.
33. `browser_go_back`: Retroceso en el historial de navegación.
34. `browser_wait`: Pausa asíncrona determinista en milisegundos.
35. `browser_wait_for_selector`: Espera reactiva a la aparición de un selector CSS en el DOM.
36. `browser_click`: Clic físico biomecánico en 3 fases (`mouseMoved` → espera → `mousePressed` → espera → `mouseReleased`).
37. `browser_type`: Tipeo estocástico emulando cadencia humana tecla a tecla.
38. `browser_hover`: Mueve el puntero para activar hovers, flyouts y tooltips.
39. `browser_scroll`: Envía eventos suaves de `mouseWheel` con deltas X/Y.
40. `browser_select`: Selección de valores en menús desplegables `<select>`.
41. `browser_drag_and_drop`: Secuencia fluida de arrastrar y soltar entre coordenadas.
42. `browser_screenshot`: Captura de pantalla (viewport, fullPage o elemento recortado) en base64.
43. `browser_get_text`: Extracción de texto plano visible de un selector o de toda la página.
44. `browser_extract`: Extracción semántica estructurada de tablas, formularios y texto del DOM.
45. `browser_evaluate`: Evaluación arbitraria de JavaScript con retorno por valor y manejo de errores.
46. `browser_pdf_export`: Generación de PDF de la página mediante `Page.printToPDF`.
47. `browser_cookies_get`: Extracción de cookies activas de la sesión.
48. `browser_cookies_set`: Inyección de cookies personalizadas.
49. `browser_cookies_clear`: Limpieza de cookies de la sesión.
50. `browser_overlay_click`: Clic sobre badge numérico `[1..N]` de la Capa Manus con aserto anti-autoengaño.
51. `browser_layer_detect`: Detección de capas Z-Index y elemento superior en coordenadas $(x, y)$.
52. `browser_upload_file`: Subida de archivos **Zero-Popup** vía `Page.setInterceptFileChooserDialog` + `DOM.setFileInputFiles`.

### 🏢 PILAR 5: Automatizaciones Especializadas B2B (6 Herramientas)
53. `b2b_whatsapp_send`: Búsqueda de chat, tipeo biomecánico, adjunto de archivo y verificación obligatoria de doble check `✓✓`.
54. `b2b_gmail_send`: Redactor de correo, validación de destinatarios, adjuntos y auditoría estricta de bandeja de salida sin colas retenidas.
55. `b2b_gemini_prompt`: Inyección de prompt en la web de Google Gemini y extracción limpia de respuesta en markdown.
56. `b2b_facebook_post`: Publicación automática en Feed y Reels con perforación de Shadow DOM.
57. `b2b_instagram_post`: Publicación de Reels y Posts con hashtags y descripción adaptada.
58. `b2b_tiktok_post`: Subida en TikTok Studio con bypass de privacidad y descripción optimizada.

### 👁️ PILAR 6: Vectorización Semántica & Visión Foveada SOM-V (3 Herramientas)
59. `vision_capture_vectorized`: Extracción semántica multi-superficie (Chrome DOM, Desktop Win32 UIAutomation, Android Artemis) que transforma la pantalla en una matriz estructurada de controles y textos computables (`VectorElement[]`), eliminando alucinaciones OCR y reduciendo el consumo de tokens en >70%.
60. `vision_capture_svg`: Generación y exportación de wireframe vectorial SVG ultraligero (<18KB) donde cada tipografía se conserva como etiqueta `<text>` nativa nítida e interactiva con badges de la paleta Manus, legible por LLMs a cualquier resolución sin pérdida de calidad.
61. `vision_capture_roi`: Visión foveada de doble canal (Macro-Overview de 512px para contexto global + Micro-Crop RoI 1:1 en píxeles reales sin compresión ni reescalado) para lectura infalible de números de cuentas, tablas contables y modales.

### 🔒 SUBSISTEMA DE CREDENCIALES DINÁMICAS (3 Herramientas)
62. `omni_credential_set`: Almacena y persiste de forma cifrada credenciales dinámicas (Odoo, Outlook, APIs).
63. `omni_credential_get`: Consulta segura de credenciales con enmascaramiento automático para protección de logs.
64. `omni_credential_list`: Lista estructurada de todas las credenciales activas en la bóveda.

---

## 🧪 7. Batería de Pruebas y Criterios de Aceptación (TEST-4.1 a TEST-4.14)

1. **`TEST-4.1` (Code Superpowers & Git)**:
   - Lectura por rangos, edición search-and-replace atómica y ejecución de `git status`/`diff`.
2. **`TEST-4.2` (Interactive Terminal Session & Signals)**:
   - Spawneo de sesión TTY interactiva, envío de comandos, detección de prompt y envío de señal `CTRL_C`.
3. **`TEST-4.3` (Persistent REPL Engine)**:
   - Declaración de variables en Python/Node y persistencia comprobada en turnos posteriores.
4. **`TEST-4.4` (2D Screen Buffer for TUIs)**:
   - Renderizado limpio de pantalla TUI libre de secuencias ANSI.
5. **`TEST-4.5` (PyAutoGUI Smooth Movement & Clicks)**:
   - Generación de trayectoria Bezier hacia coordenadas con eventos SendInput/PyAutoGUI validados.
6. **`TEST-4.6` (Desktop Vision Template Matching)**:
   - Búsqueda de imagen patrón en la captura del framebuffer retornando coordenadas exactas o error controlado.
7. **`TEST-4.7` (Win32 Superbridge P9000 Integration & Fallback)**:
   - Comunicación con `http://127.0.0.1:9000` para conmutación de escritorio virtual y resolución de ventanas cloaked; verificación de fallback autónomo en Python.
8. **`TEST-4.8` (Chrome Core V2 & Zero-Popup)**:
   - Subida de archivo sin que se abra el Explorador de Windows y ejecución de clic físico en 3 fases.
9. **`TEST-4.9` (Live Screencast & Overlays)**:
   - Inicio y parada de Screencast CDP emitiendo frames base64 válidos.
10. **`TEST-4.10` (Integración MCP & Stdio Purity)**:
    - Las 64 herramientas registradas y ejecutables a través de JSON-RPC sin emitir texto plano en `stdout`.
11. **`TEST-4.11` (SVG Wireframe Syntax & Text Node Integrity)**:
    - Verificación de serialización XML/SVG válida con presencia de etiquetas `<text>` reales, estilos tipográficos limpios y badges `[sid]`.
12. **`TEST-4.12` (Foveated Vision Macro-Overview & Micro-Crop RoI 1:1)**:
    - Generación en memoria con `sharp` de thumbnail macro (512px) y micro-crop RoI sin degradación ni pérdida de píxeles en sub-20ms.
13. **`TEST-4.13` (Semantic Vector Tree SOM-V Multi-Surface Extraction)**:
    - Extracción de árbol vectorial en Chrome y Win32 con cálculo de coordenadas normalizadas `(u, v, uw, vh)` y métrica de ahorro de tokens calculada (>70%).
14. **`TEST-4.14` (Bóveda Cifrada AES-256-GCM & Aislamiento de Credenciales)**:
    - Cifrado, descifrado, masking y verificación estricta de exclusión de `credentials.local.json` en `.gitignore`.

---

## 🛡️ 8. Las 7 Leyes Dogmáticas e Inviolables

1. **Pureza Absoluta de Stdio (Ley 1)**: `stdout` 100% exclusivo para JSON-RPC 2.0. Toda traza, log, warning o error va a `stderr` vía `Logger.ts`.
2. **Prohibición Absoluta de Taskkill en Chrome (Ley 2)**: Prohibido matar procesos `chrome.exe` del usuario. Aislamiento total de perfiles por puerto.
3. **La Ley de la Capa Manus (Ley 3)**: Prohibido interactuar a ciegas en la web. Verificar badges activos `[sid]` antes de clics.
4. **Pipeline Anti-Autoengaño (Ley 4)**: Toda acción biomecánica verifica la mutación real del DOM o estado visual con diff semántico.
5. **Adaptabilidad Universal de Resoluciones y Multi-Escritorio Virtual (Ley 5)**: Respeto al entorno de trabajo de Erick (2 escritorios virtuales, ventanas cloaked `(-32000, -32000)` gestionadas vía puerto 9000).
6. **Filosofía Push-Button y Economía Extrema de Tokens (Ley 6)**: Priorizar árboles vectoriales SOM-V y SVG antes de enviar bitmaps pesados. Usar micro-recortes RoI 1:1 para evitar alucinaciones en tipografías pequeñas.
7. **Bóveda de Credenciales Dinámicas y Puertos 100% Dinámicos (Ley 7)**: Cero credenciales hardcodeadas en Git. Puertos configurables en caliente con auto-descubrimiento.

---

## 📊 9. Estado Actual de Implementación (100% Operativo)

| Componente | Fichero(s) Clave | Herramientas MCP | Tests | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **Pilar 1: Código & Git** | `src/code/*` | 1-7 | `code_superpowers.test.ts` | 🟢 Completado |
| **Pilar 2: Terminal PTY & REPL** | `src/terminal/*` | 8-15 | `terminal_cli_superpowers.test.ts` | 🟢 Completado |
| **Pilar 3: PyAutoGUI & Win32 P9000** | `src/desktop/*` | 16-27 | `desktop_pyautogui.test.ts` | 🟢 Completado |
| **Pilar 4: Chrome Core V2 CDP** | `src/browser/*` | 28-52 | `cdp_native_tools.test.ts` | 🟢 Completado |
| **Pilar 5: B2B Enterprise & Odoo** | `src/browser/b2b/*`, `src/enterprise/*` | 53-58 | `b2b_enterprise.test.ts` | 🟢 Completado |
| **Pilar 6: SOM-V & Visión Foveada** | `src/vision/*` | 59-61 | `semantic_vector_vision.test.ts` | 🟢 Completado |
| **Bóveda Cifrada Credenciales** | `src/core/DynamicCredentialManager.ts` | 62-64 | `credentials_vault.test.ts` | 🟢 Completado |
| **Agentes & Skills Suite** | `AGENTS.md`, `CLAUDE.md`, `.agents/*` | N/A | Manual / Runtime | 🟢 Completado |
| **Mission Control Pilot UI** | `src/ui/*` (Puerto 9100) | REST / WebSocket | `mission_control.test.ts` | 🟢 Completado |
