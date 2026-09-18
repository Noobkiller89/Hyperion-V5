# ⚡ HYPERION V5: GUÍA MAESTRA DE INSTALACIÓN Y DEPENDENCIAS
## Instrucciones de Aprovisionamiento Rápido para Desarrolladores y Agentes de IA (Antigravity, Claude Code, Codex)

Bienvenido a **HYPERION V5: OMNI-CONTROL TRINITY ENGINE**. Para que el servidor MCP y los tres motores de control (Google Chrome CDP + Windows Desktop Win32 + Android Mobile ADB) funcionen con todas sus capacidades, es **obligatorio** instalar las dependencias de los dos entornos (Node.js y Python) y verificar los binarios del sistema.

---

## 🚀 1. Instalación en Un Solo Paso (One-Click Setup)

Si estás en Windows, abre una terminal en la raíz del proyecto y ejecuta:

```bat
setup.bat
```

Si estás en Linux o macOS:

```bash
chmod +x setup.sh
./setup.sh
```

O utilizando npm directamente:

```bash
npm run setup
```

El instalador automático se encargará de instalar los paquetes de Node.js, compilar TypeScript, crear el entorno virtual de Python, instalar los paquetes de Python e instalar los navegadores de Playwright.

---

## 📦 2. Instalación Manual Paso a Paso

### Paso A: Stack Node.js (v20 o superior, recomendado v22+)

1. Instalar dependencias de JavaScript / TypeScript:
   ```bash
   npm install
   ```
2. Instalar los binarios de navegadores para Playwright (necesarios para capturas headless, pruebas y PDFs):
   ```bash
   npx playwright install chromium
   ```
3. Compilar el proyecto TypeScript:
   ```bash
   npm run build
   ```

#### Dependencias clave de Node.js instaladas:
* `@modelcontextprotocol/sdk`: Servidor oficial MCP (soporte Stdio puro y SSE).
* `playwright` y `puppeteer-core`: Automatización de navegadores de alta fidelidad y control CDP ligero.
* `ws`: Cliente WebSocket de baja latencia para conexión directa a Chrome CDP y Capa Manus.
* `sharp`, `jpeg-js`, `pngjs`: Motor dual de manipulación de imágenes (C++ de alta velocidad y JavaScript puro sin dependencias nativas).
* `imghash` y `fast-json-patch`: Hash perceptual de 64 bits para caché de visión (ahorro de tokens) y JSON delta patching.
* `clipboardy`: Acceso atómico al portapapeles del sistema operativo.
* `express`, `socket.io`: Servidor Web local para *Trinity Mission Control UI* (puerto 9100).
* `pino`, `pino-pretty`: Logging estructurado blindado exclusivamente hacia `process.stderr`.
* `zod`: Validación estricta de esquemas de herramientas MCP y parámetros de playbooks.
* `commander`: Interfaz de línea de comandos (`--chrome-port`, `--bridge-port`, `--ui-port`, `--mcp`).

---

### Paso B: Stack Python (3.10 a 3.14)

1. Crear y activar un entorno virtual (recomendado):
   ```bash
   python -m venv .venv
   # En Windows:
   .venv\Scripts\activate
   # En Linux / macOS:
   source .venv/bin/activate
   ```
2. Instalar todas las dependencias de Python:
   ```bash
   pip install -r requirements.txt
   ```

#### Dependencias clave de Python instaladas:
* **`pyautogui`**: Control físico de coordenadas, clics, ratón, teclado y combinaciones de teclas.
* **`pywin32`**: Integración profunda con la API nativa de Windows (User32, GDI32, `SwitchToThisWindow`, detección de ventanas cloaked `DWMWA_CLOAKED`, COM API para escritorios virtuales).
* **`mss`**: Capturas de pantalla ultra-rápidas multi-monitor a cualquier resolución y DPI (10x más rápido que PIL).
* **`opencv-python` (`cv2`)**: Visión artificial, template matching y cálculo de diferencias visuales.
* **`imagehash`**: Cálculo de hashes perceptuales (`dHash`, `pHash`) para el motor de economía de tokens.
* **`imageio-ffmpeg`**: Grabación y streaming de video de sesiones de prueba en WebP / MP4.
* **`psutil`**: Inspección de PIDs, procesos del sistema, uso de memoria y estado de puertos.
* **`pure-python-adb` & `adbutils`**: Comunicación binaria directa con el daemon de ADB en el puerto 5037.
* **`uiautomator2`**: Jerarquía XML de interfaces móviles y toques dinámicos en dispositivos Android.
* **`langchain-core` & `langgraph`**: Orquestación en bucle cerrado (Plan-Execute-Verify) heredada de Artemis Pro.
* **`fastapi`, `uvicorn`, `requests`, `httpx`**: Microservicios auxiliares y clientes HTTP REST.
* **`pydantic`**: Modelado de datos tipado y serialización de estados.
* **`keyboard`, `mouse`, `pyperclip`**: Interacción hardware y portapapeles.
* **`rich`, `typer`**: Diagnósticos elegantes en terminal.
* **`numpy`, `scipy`**: Operaciones matriciales para normalización matemática de coordenadas ($0.0 \rightarrow 1.0$).

---

### Paso C: Binarios del Sistema Operativo

1. **Android SDK Platform-Tools (`adb.exe`)**:
   - Requerido para el Motor Móvil Android (Google Artemis).
   - Descarga oficial: [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools).
   - Asegúrate de que `adb` esté en tu variable de entorno `PATH` o especifica su ruta en `configs/omni.config.json` (`android_adb_path`).
2. **Google Chrome**:
   - Debe estar instalado para el Motor Web. Se conecta vía puerto de depuración remota configurado por el usuario en la UI (`--remote-debugging-port=<PUERTO_ELEGIDO_EN_UI>`).
3. **GitHub CLI (`gh.exe`)**:
   - Recomendado para operaciones con repositorios de GitHub.

> [!NOTE]
> **Arquitectura de Puertos 100% Dinámicos**: En Hyperion V5 ningún puerto está fijo. El usuario abre la UI de control y en pantalla elige e introduce con qué puerto se conecta cada herramienta (Navegador Chrome, Puente Windows Win32, Android Móvil ADB). La IA lee esta configuración y se adapta inmediatamente.

---

## 🩺 3. Verificación de Salud del Sistema (Doctor Check)

Para auditar si tu entorno cuenta con todas las dependencias instaladas y listas, ejecuta:

```bash
npm run doctor
```

O desde cualquier cliente de Inteligencia Artificial que use el servidor MCP de Hyperion V5, invoca la herramienta:

```json
{
  "name": "hyperion_doctor"
}
```

La herramienta te indicará exactamente qué paquetes o binarios hacen falta con el comando específico para instalarlos.

---

## 🤖 4. Configuración para Clientes de Inteligencia Artificial

### Para Google Antigravity IDE:
Edita `mcp_config.json`:
```json
{
  "mcpServers": {
    "hyperion-v5": {
      "command": "node",
      "args": ["c:/Hyperion V5/dist/index.js", "--mcp"]
    }
  }
}
```

### Para Anthropic Claude Code:
Ejecuta en tu terminal:
```bash
claude mcp add hyperion-v5 node "c:/Hyperion V5/dist/index.js" --mcp
```

### Para OpenAI Codex / ChatGPT CLI / Cursor:
Configura el comando:
```json
{
  "hyperion-v5": {
    "command": "node",
    "args": ["c:/Hyperion V5/dist/index.js", "--mcp"]
  }
}
```
