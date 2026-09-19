# 🚀 HYPERION V5: PLAN DE IMPLEMENTACIÓN MAESTRO — FASE 3 (DEFINITIVO)
## Los 4 Motores de Superpoderes: Terminal Universal, Chrome Dev Deep CDP (Capa Manus V5 & Anti-Autoengaño), Windows Win32 Superbridge y Google Artemis Android

---

## 🎯 1. VISIÓN Y OBJETIVO DE LA FASE 3
En esta fase, Hyperion V5 trasciende de ser un conector pasivo para convertirse en la **Suite de Superpoderes Definitiva**. Unificamos bajo un único estándar MCP y arquitecturas desacopladas los 4 pilares de control total de la máquina y dispositivos:

```
┌─────────────────────────────────────────────────────────────────────────┐
│              HYPERION V5: LOS 4 MOTORES DE SUPERPODERES                 │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
       ┌─────────────────────────────┼─────────────────────────────┐
       ▼                             ▼                             ▼
┌──────────────┐              ┌──────────────┐              ┌──────────────┐
│ SUPERPODERES │              │ SUPERPODERES │              │ SUPERPODERES │
│   TERMINAL   │              │  CHROME DEV  │              │   WINDOWS    │
│  (Universal) │              │  (CDP V2)    │              │ (Win32 P9000)│
└──────┬───────┘              └──────┬───────┘              └──────┬───────┘
       │                             │                             │
       │                             ▼                             │
       │                      ┌──────────────┐                     │
       │                      │ SUPERPODERES │                     │
       │                      │   ARTEMIS    │                     │
       │                      │  (Android)   │                     │
       │                      └──────┬───────┘                     │
       └─────────────────────────────┴─────────────────────────────┘
                                     │
                                     ▼
                   [HERRAMIENTAS MCP OMNI-* & PUSH-BUTTON]
```

---

## ⚡ 2. DESGLOSE DE LOS 4 MOTORES DE SUPERPODERES

### 💻 MOTOR 1: SUPERPODERES DE TERMINAL (`src/terminal/`)
El sistema nervioso central de ejecución de Hyperion V5. Permite a la IA interactuar con el sistema operativo sin bloqueos, controlando procesos, shells y tareas en segundo plano.

#### Capacidades y Superpoderes:
1. **Ejecución Asíncrona y Síncrona (`TerminalEngine.ts`)**:
   - Soporte nativo para **PowerShell 7 / Windows PowerShell**, **CMD** y **Bash / WSL**.
   - Timeouts configurables y captura atómica de códigos de salida (`exitCode`), `stdout` y `stderr`.
2. **Gestión de Tareas en Segundo Plano y Demonios (`ProcessManager.ts`)**:
   - `spawnBackgroundProcess`: Lanza servidores locales (dev servers, tunnels, watchers) desacoplados.
   - `sendProcessInput`: Envía datos interactivos a través de `stdin` al proceso en ejecución.
   - `getProcessLogs` / `getProcessStatus`: Inspección continua de logs en buffer circular de memoria sin colgar el hilo principal.
   - `killProcessTree`: Terminación garantizada de árboles de procesos completos (evita procesos huérfanos y sockets zombies).
3. **Herramientas MCP de Terminal**:
   - `omni_terminal_exec`: Ejecuta un comando en shell con timeout y devuelve salida estructurada.
   - `omni_terminal_spawn`: Inicia una tarea en background y retorna un `task_id` gestionable.
   - `omni_terminal_input`: Envía `stdin` a un proceso background interactivo.
   - `omni_terminal_status`: Consulta estado, uptime y memoria de un proceso.
   - `omni_terminal_logs`: Extrae las últimas $N$ líneas de stdout/stderr.
   - `omni_terminal_kill`: Termina un proceso y su árbol de subprocesos.

---

### 🌐 MOTOR 2: SUPERPODERES DE CHROME DEV (CDP V2 DEEP ENGINE) (`src/browser/` & `src/overlay/`)
Control quirúrgico del navegador a nivel de protocolo, superando ampliamente las limitaciones de las extensiones web convencionales.

#### Capacidades y Superpoderes:
1. **Capa Manus V5 Core Singleton (`ManusOverlayScript.ts` & `ManusOverlayEngine.ts`)**:
   - Patrón Singleton `window.__HY_MANUS_SINGLETON` con autodestrucción previa estricta (`.destroy()`) de MutationObservers, timers y listeners.
   - **Paleta de 10 Colores Semánticos Rotativos**:
     * Rosa Neón (`#FF3366`): Botones submit y acciones primarias.
     * Azul Cian (`#33CCFF`): Inputs de texto, textareas y contenteditables.
     * Verde Neón (`#33FF66`): Checkboxes, switches y radios.
     * Amarillo Ámbar (`#FFCC00`): Enlaces de navegación (`<a>`).
     * Púrpura Neón (`#CC33FF`): Menús desplegables (`<select>`, combobox).
     * Naranja (`#FF6600`): Pestañas (*tabs*) y acordeones.
     * Turquesa (`#00FFCC`): Íconos SVG interactivos.
     * Magenta (`#FF0066`): Alertas, toasts y badges.
     * Lima (`#99FF33`): Modales y cabeceras de diálogo.
     * Blanco Puro (`#FFFFFF`): Controles interactivos genéricos.
   - Bucle reactivo adaptativo de 250ms sincronizado con el scroll y resize.
2. **Perforación Recursiva de Shadow DOM (`ShadowDomTraversal.ts`)**:
   - Desciende recursivamente en `element.shadowRoot` para etiquetar Web Components de Lit, Polymer, Stencil y componentes Owl de Odoo.
3. **Pipeline Anti-Autoengaño (`AntiSelfDeception.ts`)**:
   - Compara el estado Pre-Acción vs Post-Acción tras espera táctica (400-800ms).
   - Valida 4 vectores de mutación (cambio de URL, mutación de SIDs, aparición de toasts/modales o delta visual pHash). Bloquea declaraciones falsas de éxito si la pantalla permaneció inerte.
4. **Intercepción Nativa de Diálogos de Archivos (CERO POPUPS)**:
   - `Page.setInterceptFileChooserDialog` intercepta el selector de archivos antes de que Windows abra la ventana nativa.
   - Inyección instantánea por `backendNodeId` con `DOM.setFileInputFiles`.
5. **Comportamiento de Descargas Sin Ventana "Guardar Como"**:
   - `Page.setDownloadBehavior` con `behavior: 'allow'` y directorio controlado.
6. **Inspección de Red, Storage y Consola en Streaming**:
   - Captura de eventos `Runtime.consoleAPICalled` y excepciones no capturadas.
   - Captura de peticiones/respuestas HTTP con headers y payloads (`Network.enable`).
   - Manipulación atómica de Cookies, LocalStorage y SessionStorage.
7. **Herramientas MCP de Chrome Dev**:
   - `omni_overlay_inject`: Inyecta la Capa Manus y retorna el mapa de badges interactivos.
   - `omni_overlay_get`: Consulta los elementos etiquetados activos con coordenadas físicas y relativas ($0..1$).
   - `omni_overlay_clear`: Desmonta y destruye la Capa Manus.
   - `omni_verify_mutation`: Audita si una acción produjo una mutación real.
   - `omni_chrome_network_inspect`: Captura tráfico de red HTTP/WS activo.
   - `omni_chrome_storage_get` / `omni_chrome_storage_set`: Lee o inyecta cookies y LocalStorage.
   - `omni_chrome_upload_file`: Sube archivos a un input file interceptado sin popup.

---

### 🖥️ MOTOR 3: SUPERPODERES DE WINDOWS (WIN32 SUPERBRIDGE PUERTO 9000) (`src/desktop/`)
Control de bajo nivel del entorno de escritorio de Windows, APIs Win32, emuladores y videojuegos.

#### Capacidades y Superpoderes:
1. **Gestión Total de Ventanas Nativas (`Win32BridgeClient.ts`)**:
   - Enumeración de ventanas activas con HWND, título, PID, rectángulo y estado de cloaking (`DWMWA_CLOAKED`).
   - Conmutación de foco, minimizar, maximizar, restaurar y cambio de escritorio virtual (Regla 18 de Windows).
2. **Inyección de Hardware y Scancodes DirectInput**:
   - Simulación física de teclado y ratón con `SendInput` utilizando scancodes directos de hardware (compatibilidad con juegos de PC, emuladores de consolas y aplicaciones que ignoran eventos sintéticos).
3. **Captura de Pantalla Ultrarrápida y OCR en Tiempo Real**:
   - Captura de framebuffer GDI / DXGI / MSS en sub-15ms.
   - Reconocimiento óptico OCR para localizar texto en aplicaciones que no poseen DOM accesible.
4. **Portapapeles Atómico y Control de Audio**:
   - Lectura y escritura atómica del portapapeles de Windows (texto, HTML, rutas de archivos).
   - Consulta y control de volumen maestro del sistema.
5. **Herramientas MCP de Windows**:
   - `omni_windows_list`: Lista todas las ventanas abiertas con HWND y estado cloaked.
   - `omni_windows_focus`: Conmuta foco y activa la ventana deseada.
   - `omni_windows_click`: Clic físico a coordenadas con DPI awareness.
   - `omni_windows_press`: Envía teclas y combinaciones físicas con scancodes hardware.
   - `omni_windows_ocr`: Reconoce texto en pantalla y devuelve rectángulos delimitadores.
   - `omni_windows_clipboard`: Lee o escribe en el portapapeles de Windows.
   - `omni_switch_desktop`: Conmuta limpiamente entre escritorios virtuales.

---

### 📱 MOTOR 4: SUPERPODERES DE ARTEMIS (ANDROID MOBILE SUBSYSTEM) (`src/mobile/`)
Control autónomo de terminales Android conectados por cable o WiFi Debugging.

#### Capacidades y Superpoderes:
1. **Arquitectura Dual de Ejecución (Flash vs Pro)**:
   - **Artemis Flash**: Bucle reactivo rápido de un solo paso para tareas ligeras o deterministas.
   - **Artemis Pro**: Bucle guiado por plan multietapa (Plan-Execute-Verify-Summarize) con auditoría de checkpoints y diagnóstico profundo.
2. **Grounding de Elementos UI Dinámico y Fallback de Coordenadas**:
   - Inspección jerárquica XML vía `UIAutomator2`.
   - Filosofía: Intenta interacción por `resource-id`, `content-desc` o texto dinámico; si falla, ejecuta fallback a coordenadas absolutas verificadas.
3. **Bypass de Almacenamiento y Transferencia Directa**:
   - Extracción de fotos, comprobantes y PDFs directamente desde `/sdcard/Download/` o `/sdcard/DCIM/` vía `adb pull` sin bloqueos de permisos.
4. **Intercepción de SMS, OTP y Notificaciones del Sistema**:
   - Lectura de códigos de seguridad 2FA bancarios y diplomáticos en tiempo real desde notificaciones del sistema (`dumpsys notification`).
5. **Herramientas MCP de Artemis**:
   - `omni_mobile_run_task`: Ejecuta una tarea móvil especificando modo (`flash` o `pro`).
   - `omni_mobile_dump_ui`: Extrae el árbol XML actual y calcula los bounds de cada elemento interactuable.
   - `omni_mobile_click`: Toca un elemento por resource-id, texto o coordenadas relativas.
   - `omni_mobile_pull_file`: Extrae archivos desde el dispositivo hacia la PC del host.
   - `omni_mobile_get_otp`: Escucha y extrae el último código SMS / 2FA recibido en el teléfono.
   - `omni_mobile_diagnose`: Ejecuta auto-diagnóstico del estado del dispositivo ADB.

---

## 🏗️ 3. ÁRBOL DE FICHEROS A CREAR / MODIFICAR EN FASE 3

```text
c:\Hyperion V5\
├── src/
│   ├── terminal/
│   │   ├── TerminalEngine.ts           # [NUEVO] Motor de ejecución de comandos síncronos y asíncronos
│   │   └── ProcessManager.ts           # [NUEVO] Gestor de demonios, background tasks, logs y kill-tree
│   ├── overlay/
│   │   ├── ManusOverlayScript.ts       # [NUEVO] Script inyectable en navegador con Singleton y 10 colores
│   │   ├── ManusOverlayEngine.ts       # [NUEVO] Orquestador CDP que inyecta, consulta y destruye la capa
│   │   ├── ShadowDomTraversal.ts       # [NUEVO] Perforador recursivo de Shadow DOM y slots
│   │   └── AntiSelfDeception.ts        # [NUEVO] Validador de mutación pre/post acción
│   ├── browser/
│   │   └── CdpSuperpowers.ts           # [NUEVO] File chooser bypass, download behavior, network/storage
│   ├── desktop/
│   │   └── Win32Superpowers.ts         # [NUEVO] Cliente HTTP Win32 Bridge (P9000), scancodes, OCR, portapapeles
│   ├── mobile/
│   │   └── ArtemisSuperpowers.ts       # [NUEVO] Conector Artemis, ADB runner, UIAutomator2, storage y SMS/OTP
│   └── index.ts                        # [MODIFICAR] Registro de las nuevas herramientas MCP omni_*
├── tests/
│   ├── terminal_superpowers.test.ts    # [NUEVO] Pruebas de ejecución shell, demonios y logs en buffer
│   ├── manus_overlay.test.ts           # [NUEVO] Pruebas de inyección Singleton, 10 colores y Shadow DOM
│   ├── anti_self_deception.test.ts     # [NUEVO] Pruebas de validación de mutación y alerta de autoengaño
│   ├── cdp_superpowers.test.ts         # [NUEVO] Pruebas de intercepción de diálogos y storage
│   └── win32_superpowers.test.ts       # [NUEVO] Pruebas de endpoints Win32 y scancodes
└── _docs/
    ├── BITACORA_HYPERION_V5.md         # [MODIFICAR] Hito 3 y lecciones técnicas
    ├── ENCICLOPEDIA_TECNICA_HYPERION_V5.md # [MODIFICAR] Documentación técnica de los 4 superpoderes
    ├── BIBLIOTECA_REFERENCIA_IA.md     # [MODIFICAR] Catálogo de herramientas y recetas operativas
    └── implementation_plans/
        ├── MASTER_IMPLEMENTATION_PLAN.md # [MODIFICAR] Backlog actualizado
        └── FASE_3_IMPLEMENTATION_PLAN.md # [ESTE ARCHIVO] Plan maestro
```

---

## 📋 4. PLAN DE IMPLEMENTACIÓN PASO A PASO

### Paso 3.1: Superpoderes de Terminal (`src/terminal/`)
- Implementar `TerminalEngine.ts` para PowerShell, CMD y Bash con control de cwd y timeouts.
- Implementar `ProcessManager.ts` con manejo de procesos background, buffer de logs y terminación de árboles de procesos.

### Paso 3.2: Capa Manus V5 & Anti-Autoengaño (`src/overlay/`)
- Implementar `ShadowDomTraversal.ts` para penetración recursiva de Web Components.
- Implementar `ManusOverlayScript.ts` con patrón Singleton, paleta cromática de 10 colores y bucle de 250ms.
- Implementar `ManusOverlayEngine.ts` para inyección vía CDP y retorno de coordenadas normalizadas.
- Implementar `AntiSelfDeception.ts` con validación de 4 vectores de mutación.

### Paso 3.3: Superpoderes de Chrome Dev (`src/browser/CdpSuperpowers.ts`)
- Implementar interceptor nativo de diálogos de subida de archivos (`Page.setInterceptFileChooserDialog`).
- Implementar gestión de descargas automáticas (`Page.setDownloadBehavior`).
- Implementar extractor y manipulador de Storage/Cookies y streaming de consola.

### Paso 3.4: Superpoderes de Windows Win32 (`src/desktop/Win32Superpowers.ts`)
- Implementar conector al Win32 Bridge (puerto 9000 dinámico).
- Implementar envío de scancodes de hardware (`SendInput`), OCR en escritorio y portapapeles atómico.

### Paso 3.5: Superpoderes de Artemis Android (`src/mobile/ArtemisSuperpowers.ts`)
- Implementar wrapper de Google Artemis con soporte para modo Flash y Pro.
- Implementar extracción de árbol XML (UIAutomator2), bypass de almacenamiento (`adb pull`) y lector de SMS/2FA.

### Paso 3.6: Integración en el Servidor MCP (`src/index.ts`)
- Exponer el catálogo consolidado de herramientas `omni_*` para cada uno de los 4 superpoderes.
- Actualizar `hyperion_guide` para instruir a las IAs sobre cómo usar los superpoderes push-button.

### Paso 3.7: Batería de Pruebas Unitarias (`vitest`)
- Ejecutar suite completa con `npm test` garantizando 100% de éxito.

### Paso 3.8: Actualización Continua de Toda la Documentación (Ley Dogmática N° 7)
- Sincronizar Bitácora, Enciclopedia, Biblioteca y Master Plan.

### Paso 3.9: Compilación y Sincronización en GitHub
- `npm run build`, auditoría con `doctor.js` y push a GitHub.

---

## 🧪 5. CRITERIOS DE ACEPTACIÓN
1. Los 4 motores de superpoderes (Terminal, Chrome Dev, Windows, Artemis) cuentan con clases tipadas y herramientas MCP operativas.
2. 100% de las pruebas unitarias pasan en verde en Vitest.
3. El compilador TypeScript (`tsc`) emite `./dist` con cero errores.
4. Toda la documentación maestra queda actualizada y sincronizada en GitHub.
