# 🏛️ REGLAS MAESTRAS DEL AGENTE — HYPERION V5
## Omni-Control Trinity Engine (Chrome CDP + Win32 Desktop + Android Artemis)

---

## 📌 COMPENDIOS MAESTROS DE CONOCIMIENTO (MEMORIA VIVA)
Antes de planificar, auditar o ejecutar cualquier acción en este repositorio, consulta obligatoriamente los compendios técnicos oficiales:
1. [`_docs/BITACORA_HYPERION_V5.md`](file:///c:/Hyperion%20V5/_docs/BITACORA_HYPERION_V5.md): Historial cronológico de sesiones, requerimientos verbatim de the maintainer, lecciones aprendidas y bitácora de cada fase.
2. [`_docs/ENCICLOPEDIA_TECNICA_HYPERION_V5.md`](file:///c:/Hyperion%20V5/_docs/ENCICLOPEDIA_TECNICA_HYPERION_V5.md): Arquitectura interna de los 6 pilares, motor de perfiles aislados, Capa Manus, pipeline Anti-Autoengaño, Mission Control Pilot UI y Bóveda Cifrada.
3. [`_docs/BIBLIOTECA_REFERENCIA_IA.md`](file:///c:/Hyperion%20V5/_docs/BIBLIOTECA_REFERENCIA_IA.md): Cheatsheet rápido push-button para IAs, catálogo exhaustivo de herramientas MCP, protocolos de rescate, recetas multisuperficie y suite de scripts reutilizables.
4. [`configs/ENVIRONMENT_HOST_PROFILE.md`](file:///c:/Hyperion%20V5/configs/ENVIRONMENT_HOST_PROFILE.md): Radiografía viva del hardware, monitores, resoluciones, DPI, escritorios virtuales de Windows y puertos activos (auto-generado).

---

## 🛑 LAS 7 LEYES DOGMÁTICAS E INVIOLABLES DE HYPERION V5

### 1. Pureza Absoluta de Stdio (Transporte MCP Inviolable)
- **`stdout` es propiedad exclusiva del protocolo JSON-RPC 2.0**:
  - **PROHIBIDO** imprimir mensajes de depuración, logs informativos o `console.log()` en `stdout`.
  - Cualquier byte extraño en `stdout` corrompe el framer JSON-RPC del cliente MCP y desestabiliza la conexión con la IA.
- **Toda traza, log, warning o error debe dirigirse exclusivamente a `stderr`**:
  - Utilizar obligatoriamente [`src/core/Logger.ts`](file:///c:/Hyperion%20V5/src/core/Logger.ts) (`logger.info()`, `logger.warn()`, `logger.error()`).

### 2. Prohibición Absoluta de `taskkill /f /im chrome.exe` (Regla Zero-Taskkill)
- **NUNCA matar los navegadores personales o productivos del usuario**:
  - the user mantiene ventanas críticas activas (Gmail, POS Odoo, WhatsApp Web, Banca).
  - Hyperion **NUNCA** debe enlazar ni bloquear por junction el directorio nativo `AppData\Local\Google\Chrome\User Data`.
- **Aislamiento Total de Perfiles**:
  - Cada instancia de Chrome gestionada por Hyperion corre en su propio perfil aislado por puerto (`.hyperion/profiles/..._port_XXXX/`), clonando cookies y sesiones mediante `seedProfileIfNew` sin conflictos de `SingletonLock`.

### 3. La Ley de la Capa Manus (DOM Overlay V5 Primero)
- **PROHIBIDO interactuar a ciegas en el navegador**:
  - Nunca enviar clics, tipeo o scroll sin antes verificar la presencia activa de la **Capa Manus Dinámica** (`window.__HY_MANUS_SINGLETON`).
  - La capa debe repintarse en un bucle reactivo de **250ms**, perforar recursivamente Shadow DOMs e iframes, y asignar badges visuales numerados `[sid]` con la paleta de 10 colores semánticos.

### 4. Pipeline Anti-Autoengaño (Visual State Mutation Verifier)
- **PROHIBIDO asumir que una acción tuvo éxito solo porque la API retornó código 200**:
  - Toda interacción (clic, escritura, tecla) debe pasar por el pipeline de verificación:
    1. Snapshot visual previo + estado de badges.
    2. Ejecución táctica CDP / Win32.
    3. Espera adaptativa de 400 a 800 ms.
    4. Snapshot posterior + diff semántico (pHash o cambio de atributos DOM).
  - Si el DOM y el hash perceptual no mutan, el sistema reporta `Self-Deception Warning` y activa el mecanismo de reintento o fallback biomecánico.

### 5. Adaptabilidad Universal de Resoluciones y Multi-Escritorio Virtual (Regla 18)
- **the user trabaja con DOS (2) Escritorios Virtuales en Windows 10/11**:
  - Windows marca como *cloaked* (`DWMWA_CLOAKED`) las ventanas en el escritorio no activo, retornando coordenadas `(-32000, -32000)`.
  - **PROHIBICIÓN ABSOLUTA**: **NUNCA** asumir que una ventana está cerrada si la captura de pantalla sale vacía. Está en el otro escritorio virtual.
- **Normalización Matemática**:
  - Todas las coordenadas se calculan de forma normalizada ($u, v \in [0.0, 1.0]$) para operar de manera idéntica en monitores desde 720p hasta 4K Ultrawide con Per-Monitor DPI.

### 6. Filosofía Push-Button ("Como Aplastar Botones") y Economía Extrema de Tokens
- **Cero Fatiga Cognitiva para la IA**:
  - Prohibido forzar al LLM a digerir volcados de DOM de 200,000 caracteres o bucles ciegos de 20 turnos.
  - **1 Botón = 1 Acción Completa Determinista**: Automatizaciones precompiladas en sub-250ms ejecutables vía `omni_button_press`.
  - **Compresión Semántica**: El DOM se comprime eliminando nodos inertes ($>77\%$ ahorro comprobado) y la captura visual se omite si el cambio en `pHash` es $<2\%$.

### 7. Bóveda de Credenciales Dinámicas y Puertos 100% Dinámicos
- **PROHIBIDO HARDCODEAR CONTRASEÑAS, TOKENS O PUERTOS**:
  - Cero secretos en código fuente rastreado por Git.
  - Las credenciales se gestionan exclusivamente mediante [`DynamicCredentialManager.ts`](file:///c:/Hyperion%20V5/src/core/DynamicCredentialManager.ts) con cifrado simétrico AES-256-GCM (`.hyperion/vault/credentials.enc`) y carga local desde `configs/credentials.local.json`.
  - **Exclusión Git Inviolable**: `configs/credentials.local.json`, `*.local.json`, `*.secret.*` y `.hyperion/vault/` deben permanecer estrictamente ignorados por Git.
  - **Puertos Dinámicos**: Los puertos de Chrome CDP, Desktop Bridge Win32, Android ADB y Mission Control UI son configurables en caliente mediante `omni_set_ports` o la UI, con auto-descubrimiento en caso de colisión.

---

## 🧱 ARQUITECTURA DE LOS 6 PILARES TÉCNICOS

```text
c:\Hyperion V5\
├── src/
│   ├── browser/            # Pilar 4: Chrome Core V2 CDP, FileInterceptor, Badges, Screencast
│   │   ├── b2b/            # B2B Automations (Gmail Web Playwright, Meta, TikTok)
│   │   └── tools/          # Browser Media, Nav, Evaluation
│   ├── desktop/            # Pilar 3: PyAutoGUI, OpenCV DesktopVisionEngine, Win32 Bridge Client
│   ├── mobile/             # Pilar 5: Artemis Android Engine (ADB Inalámbrico, Flash/Pro Runner)
│   ├── enterprise/         # Pilar 6: Outlook Desktop COM (.Reply, No .Save), Odoo 18 RPC, the company Bridge
│   ├── terminal/           # Pilar 2: PTY Interactivo, Virtual Buffer 2D 80x24, Persistent REPL
│   ├── code/               # Pilar 1: Quirúrgico File System, Git Superpowers, Toolchains
│   ├── overlay/            # Capa Manus V5 Dinámica & Pipeline Anti-Autoengaño
│   ├── core/               # Logger Stdio-Pure, DynamicCredentialManager, SurfaceRouter, CrossSurfacePipeline
│   ├── ui/                 # Trinity Mission Control Pilot UI (Dashboard Express + Socket.IO en :9100+)
│   └── mcp/                # Servidor MCP con 63+ Herramientas Nativas
```

---

## 🛠️ COMANDOS ESENCIALES Y PROTOCOLO DE DESARROLLO

```bash
# 1. Ejecución de la Suite Completa de Pruebas (83 tests en 22 suites)
npx vitest run

# 2. Verificación Estricta de Tipos TypeScript (0 errores tolerados)
npx tsc --noEmit

# 3. Lanzar Mission Control Pilot UI en Navegador
npm run pilot           # Levanta en http://127.0.0.1:9100

# 4. Diagnóstico Completo del Entorno y Superficies
npm run doctor

# 5. Generación de Perfil de Hardware y Puertos
npm run profile

# 6. Verificación de Seguridad Anti-Fugas de Credenciales
git check-ignore -v configs/credentials.local.json
```
