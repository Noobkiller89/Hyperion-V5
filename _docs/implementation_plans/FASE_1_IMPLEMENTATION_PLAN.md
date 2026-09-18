# 🚀 HYPERION V5: PLAN DE EJECUCIÓN DETALLADO — FASE 1
## Cimientos del Monorepo, Catálogo Maestro de Dependencias (JS & Python), Control Git y Protocolo Stdio-Pure

---

## 🎯 1. OBJETIVO DE LA FASE 1
Establecer los cimientos indestructibles del proyecto **HYPERION V5** en `c:\Hyperion V5`, garantizando:
1. Repositorio Git limpio en rama `main` con `.gitignore` riguroso.
2. Aprovisionamiento **completo e integral** del 100% de las bibliotecas de Node.js/TypeScript y Python que requerirá TODO el sistema a lo largo de las 10 fases (para no realizar instalaciones fragmentadas posteriores).
3. Implementación del subsistema de logging estricto **Stdio-Pure** (`SafeLogger`), que asegura que `stdout` esté blindado y reservado al 100% para tramas JSON-RPC, canalizando todo log a `stderr`.
4. Configuración centralizada de perfiles y puertos dinámicos (`configs/omni.config.json`).
5. Esqueleto del servidor MCP y handshake básico operativo.

---

## 📦 2. CATÁLOGO MAESTRO DE DEPENDENCIAS TOTALES (NODE.JS & PYTHON)

### A. Stack JavaScript / TypeScript (Node.js 24+)
Se instalarán todas en `c:\Hyperion V5\package.json`:

```json
{
  "name": "hyperion-v5",
  "version": "5.0.0",
  "description": "Hyperion V5: Omni-Control Trinity Engine (Chrome CDP + Win32 Desktop + Android Mobile)",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "hyperion-v5": "dist/index.js"
  },
  "scripts": {
    "build": "rimraf dist && tsc",
    "start": "node dist/index.js",
    "dev": "tsx watch src/index.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.6.0",
    "axios": "^1.7.9",
    "chalk": "^5.4.1",
    "clipboardy": "^4.0.0",
    "commander": "^13.1.0",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^4.21.2",
    "fast-json-patch": "^3.1.1",
    "imghash": "^0.0.11",
    "jpeg-js": "^0.4.4",
    "pino": "^9.6.0",
    "pino-pretty": "^13.0.0",
    "playwright": "^1.50.1",
    "pngjs": "^7.0.0",
    "puppeteer-core": "^24.2.1",
    "sharp": "^0.33.5",
    "socket.io": "^4.8.1",
    "socket.io-client": "^4.8.1",
    "ws": "^8.18.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/node": "^22.10.2",
    "@types/pngjs": "^6.0.5",
    "@types/ws": "^8.5.13",
    "rimraf": "^6.0.1",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

#### Justificación y Fases de Uso (Stack Node.js):
- **`@modelcontextprotocol/sdk` & `zod`**: Fases 1, 7, 10. Núcleo del servidor MCP y validación tipada de esquemas Zod.
- **`playwright` & `puppeteer-core`**: Fases 3, 4, 9. Automatización de navegadores de alta fidelidad, generación de PDFs, emulación de dispositivos, trace viewer y fallbacks avanzados.
- **`ws` & `@types/ws`**: Fases 2, 3, 4, 9. Conexión WebSocket ultra-rápida directa a Chrome CDP (Capa Manus).
- **`sharp`, `jpeg-js`, `pngjs`**: Fases 3, 5, 8. Procesamiento dual de imágenes: motor nativo de alta velocidad con `sharp` y fallbacks en JavaScript puro con `jpeg-js` y `pngjs` (inmunes a compiladores C++ en Windows para recortes 9:16 y banners).
- **`imghash` & `fast-json-patch`**: Fases 1, 7. Cálculo de hash perceptual `pHash` de 64 bits para omitir re-envío de capturas y diffs semánticos de estado para auto-reparación de playbooks.
- **`clipboardy`**: Fases 4, 5, 7. Control atómico del portapapeles de Windows para inyección rápida de texto sin pérdida de caracteres.
- **`axios` & `cors`**: Fases 2, 5, 7, 8. Cliente HTTP para consultar el Puente Win32 en puerto 9000 y CORS para la UI.
- **`pino` & `pino-pretty`**: Fases 1 a 10. Logger estricto a `process.stderr` blindando la pureza de Stdio.
- **`express` & `socket.io`**: Fases 2, 8. Servidor de la interfaz local *Trinity Mission Control* (puerto 9100) y streaming en tiempo real.
- **`commander`**: Fases 1, 10. Parser de CLI flags (`--chrome-port`, `--bridge-port`, `--ui-port`, `--mcp`).
- **`dotenv` & `chalk`**: Fases 1 a 10. Configuración de entorno y logs coloreados.
- **`typescript`, `tsx`, `vitest`, `rimraf`**: Herramientas de compilación ES2022/NodeNext, live reloading y suite de testing.

---

### B. Stack Python Completo (Win32 API, PyAutoGUI, Framebuffer, Visión, Artemis & ADB)
El subsistema Python opera con Python 3.14 / entorno virtual local en UTF-8 con todas las librerías heredadas de Hyperion Legacy, Puente de Superpoderes y Google Artemis aprovisionadas en la Fase 1:

| Paquete Python | Versión Sugerida | Propósito y Fases de Uso |
| :--- | :--- | :--- |
| **`pyautogui`** | `latest` | Control físico de bajo nivel de ratón, teclado, hotkeys y clics de coordenadas. Fases 2, 5, 7. |
| **`playwright`** | `latest` | Driver de Playwright en Python para tareas de scraping pesado o generación de comprobantes. Fases 4, 9. |
| **`pywin32`** | `latest` | API Win32 nativa (`user32`, `gdi32`, `win32gui`, `win32con`, `win32process`, `SwitchToThisWindow`, detección `DWMWA_CLOAKED`, COM API virtual desktops). Fases 2, 5, 7. |
| **`keyboard`** | `latest` | Escucha global de atajos de teclado y simulación hardware de scancodes. Fases 5, 7. |
| **`mouse`** | `latest` | Eventos nativos de ratón a nivel de driver para aplicaciones protegidas o juegos. Fases 5, 7. |
| **`mss`** | `latest` | Capturas de pantalla ultra-rápidas (10x más veloz que PIL) con soporte multi-monitor y cualquier DPI. Fases 2, 5, 8. |
| **`opencv-python`** (`cv2`) | `latest` | Visión artificial, template matching, detección de patrones visuales y cálculo de deltas. Fases 5, 7, 8. |
| **`imagehash`** | `latest` | Hashes perceptuales (`dHash`, `pHash`, `wHash`) para el motor de economía de tokens y detección de cambios. Fases 1, 7. |
| **`imageio-ffmpeg`** | `latest` | Codificación y streaming de video/animaciones de sesiones de prueba en WebP/MP4. Fases 6, 8. |
| **`pillow`** (`PIL`) | `latest` | Manipulación de imágenes, recorte de regiones y codificación base64. Fases 5, 7, 8. |
| **`pyperclip`** | `latest` | Sincronización bidireccional de portapapeles de Windows. Fases 5, 7. |
| **`psutil`** | `latest` | Diagnóstico de procesos del sistema, PIDs, saturación de CPU/RAM y monitoreo de puertos. Fases 2, 5, 10. |
| **`pure-python-adb`** / **`adbutils`** | `latest` | Comunicación binaria directa con el daemon de ADB en puerto 5037. Fases 6, 7. |
| **`uiautomator2`** | `latest` | Inspección de jerarquía XML y toques dinámicos resistentes a cambios de resolución en Android. Fases 6, 7. |
| **`langchain-core`**, **`langgraph`** | `latest` | Motor de orquestación en bucle cerrado (Plan-Execute-Verify) heredado de Artemis Pro. Fases 6, 7. |
| **`requests`** & **`httpx`** | `latest` | Clientes HTTP síncronos y asíncronos para el puente Win32 y APIs externas. Fases 5, 7. |
| **`websockets`**, **`sseclient-py`** | `latest` | Comunicación en tiempo real y recepción de logs de eventos móviles por SSE. Fases 6, 8. |
| **`pydantic`** | `latest` | Validación de modelos de datos, coordenadas y esquemas de playbooks. Fases 1 a 10. |
| **`fastapi`** & **`uvicorn`** | `latest` | Servidor ASGI auxiliar para streaming de framebuffers y webhooks. Fases 5, 8. |
| **`rich`**, **`typer`** | `latest` | Diagnósticos CLI y formateo avanzado en terminal. Fases 1, 10. |
| **`numpy`** & **`scipy`** | `latest` | Cálculos matriciales para normalización matemática de coordenadas ($0.0 \rightarrow 1.0$) y filtros de imagen. Fases 2, 5, 8. |

---

### C. Binarios y Utilidades Nativas del Sistema Operativo
Para garantizar que Hyperion V5 funcione sin requerir instalaciones manuales externas:
1. **Android SDK Platform-Tools (`adb.exe` v37.0.1)**:
   - Ruta nativa detectada y vinculada en configuración:
     `C:\Users\contabilidad\AppData\Local\Android\Sdk\platform-tools\adb.exe`
   - Herramientas auxiliares incluidas: `fastboot.exe`, `sqlite3.exe`.
2. **GitHub CLI (`gh.exe` v2.101.0)**:
   - Ruta: `C:\Program Files\GitHub CLI\gh.exe`
3. **Node.js 22+ & Python 3.14**:
   - Node: `C:\Program Files\nodejs\node.exe`
   - Python: `C:\Users\contabilidad\AppData\Local\Programs\Python\Python314\python.exe`
4. **Git for Windows (OpenSSH y Git Credential Manager)**:
   - Git: `C:\Program Files\Git\cmd\git.exe`
   - SSH nativo de Git: `C:\Program Files\Git\usr\bin\ssh.exe`

---

## 🛠️ 3. PLAN PASO A PASO DE LA FASE 1

### Paso 1.1: Inicialización de Git, GitHub CI y Configuración del Repositorio
1. Ejecutar `git init -b main` en `c:\Hyperion V5`.
2. Crear `LICENSE` (Licencia Abierta MIT).
3. Crear `.gitignore` riguroso para publicación pública (bloqueo de secretos, paths personales y dumps):
   ```gitignore
   node_modules/
   dist/
   .env
   .env.*
   !.env.example
   __pycache__/
   *.pyc
   .venv/
   .hyperion/
   CrashDumps/
   traces/
   recordings/
   *.log
   ```
4. Crear `.github/workflows/ci.yml` preliminar para validación de compilación y linter en GitHub Actions.
5. Crear `README.md` comercial con insignias de build, licencia y arquitectura Trinity.

### Paso 1.2: Configuración e Instalación del Stack Node.js / TypeScript
1. Escribir `package.json` con el catálogo maestro completo.
2. Ejecutar `npm install` y verificar la creación del `package-lock.json`.
3. Crear `tsconfig.json`:
   ```json
   {
     "compilerOptions": {
       "target": "ES2022",
       "module": "NodeNext",
       "moduleResolution": "NodeNext",
       "lib": ["ES2022", "DOM"],
       "outDir": "./dist",
       "rootDir": "./src",
       "strict": true,
       "esModuleInterop": true,
       "skipLibCheck": true,
       "forceConsistentCasingInFileNames": true,
       "resolveJsonModule": true
     },
     "include": ["src/**/*"],
     "exclude": ["node_modules", "dist"]
   }
   ```

### Paso 1.3: Instalación y Verificación del Stack Python
1. Crear el entorno virtual `py_bridge` dentro de `c:\Hyperion V5` o configurar el Python global verificado.
2. Instalar los paquetes `pywin32`, `requests`, `pillow`, `pydantic`, `adbutils`.
3. Ejecutar script de verificación de importación limpia.

### Paso 1.4: Implementación del Sistema de Logging Stdio-Pure (`SafeLogger`)
1. Crear `src/core/Logger.ts`:
   - Configuración de Pino redirigido exclusivamente a `process.stderr`.
   - Interceptores para redireccionar cualquier llamada accidental a `console.log`, `console.info` y `console.warn` hacia `process.stderr`.
   - Formateador coloreado de eventos Trinity: `[HYPERION-V5] [SURFACE] message`.

### Paso 1.5: Configuración Centralizada de Puertos Dinámicos
1. Crear `configs/omni.config.json`:
   ```json
   {
     "version": "5.0.0",
     "ports": {
       "chrome_cdp_primary": 9222,
       "chrome_cdp_range": [9222, 9230],
       "desktop_bridge_primary": 9000,
       "desktop_bridge_range": [9000, 9005],
       "mission_control_ui": 9100,
       "mission_control_range": [9100, 9110],
       "adb_daemon": 5037,
       "sse_mcp_primary": 9300
     },
     "mobile": {
       "default_device_serial": "192.168.137.175:38219"
     }
   }
   ```
2. Crear `src/core/Config.ts` para tipar y cargar la configuración de forma reactiva.

### Paso 1.6: Arquitectura Base del Token Economizer y Playbook Engine
1. Crear `src/core/TokenEconomizer.ts`:
   - Motor de compresión semántica de árboles DOM: remueve tags de estilo, scripts, SVGs y contenedores no interactivos, reduciendo volcados de 150k a <3.5k caracteres (>90% ahorro de tokens).
   - Generador de hash perceptual visual de 64 bits (`dHash`) para omitir la transferencia de capturas base64 cuando el delta de pantalla sea $< 2.0\%$.
   - Filtro de proyección tipo `jq` para truncar respuestas voluminosas de bases de datos o APIs.
2. Crear `src/core/PlaybookEngine.ts`:
   - Gestor del directorio de macros `.hyperion/learned_skills/playbooks/`.
   - Cargador de scripts de ejecución determinista directa (CDP / Win32 / ADB) en $< 250\text{ ms}$.
   - Filosofía "Push-Button": expone la interfaz de bajo nivel para `omni_button_press`.
3. Inicializar la estructura de carpetas en `.hyperion/`:
   - `.hyperion/learned_skills/playbooks/`
   - `.hyperion/learned_skills/fingerprints/`
   - `.hyperion/learned_skills/telemetry/`

### Paso 1.7: Servidor MCP Base y Orquestador Trinity
1. Crear `src/core/TrinityOrchestrator.ts`:
   - Estado de conexión de las 3 superficies (Browser, Desktop, Mobile).
   - Métodos de diagnóstico inicial.
2. Crear `src/index.ts`:
   - Arranque del servidor MCP con `@modelcontextprotocol/sdk`.
   - Registro de transporte `StdioServerTransport`.
   - Herramientas iniciales:
     - `hyperion_status`: Reporta la salud de los 3 motores y estado de conexión.
     - `omni_button_press`: Despachador de botones tácticos / macros compiladas (con botón demo `system:ping`).
     - `omni_compress_state`: Utilidad de compresión y ahorro extremo de tokens.

---

## 🧪 4. MATRIZ DE PRUEBAS Y CRITERIOS DE ACEPTACIÓN (FASE 1)

| ID | Nombre de Prueba | Comando de Validación | Criterio de Éxito |
| :--- | :--- | :--- | :--- |
| `TEST-1.1` | **Git Cleanliness** | `git status` | Rama `main` activa, `.gitignore` ignora `node_modules` y `.venv`. |
| `TEST-1.2` | **NPM Resolution** | `npm ls` | Cero dependencias rotas o faltantes. |
| `TEST-1.3` | **TypeScript Check** | `npx tsc --noEmit` | Cero errores de tipos y compilación limpia a `./dist`. |
| `TEST-1.4` | **Python Import Check** | Python check script | `win32gui`, `requests`, `PIL`, `pydantic` importados sin error. |
| `TEST-1.5` | **Stdio Purity Audit** | `node -e "..."` piped test | STDOUT contiene únicamente tramas JSON válidas; STDERR contiene los logs. |
| `TEST-1.6` | **MCP Handshake Test** | Envío de `tools/list` vía stdin | Servidor retorna `hyperion_status`, `omni_button_press`, `omni_compress_state`. |
| `TEST-1.7` | **DOM Compression Test**| Test unitario `TokenEconomizer` | DOM simulado de 100k caracteres comprimido a <3k tokens (>90% ahorro). |
| `TEST-1.8` | **Push-Button Test** | Invocación `system:ping` | Respuesta en $< 50\text{ ms}$ con 0 tokens de re-exploración. |

---

## 🚨 5. GESTIÓN DE ERRORES Y CONTINGENCIAS
- **Si `npm install` falla por versiones de paquetes**: Se fijarán versiones exactas con `--legacy-peer-deps` si aplica.
- **Si el intérprete Python tiene problemas de permisos en scripts**: Se usará un entorno virtual aislado `.venv` local en la carpeta del proyecto.
- **Si alguna librería escribe a STDOUT**: El wrapper `SafeLogger` neutraliza `process.stdout.write` no autorizado cuando el servidor corre en modo `--mcp`.
- **Si un playbook falla o está corrupto**: `PlaybookEngine` realiza fallback inmediato a modo exploración con Capa Manus sin interrumpir la sesión.
