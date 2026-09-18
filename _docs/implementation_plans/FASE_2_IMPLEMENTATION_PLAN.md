# 🚀 HYPERION V5: PLAN DE EJECUCIÓN DETALLADO — FASE 2 (V3 MASTER EXPANDIDO)
## Motor de Puertos Dinámicos, Adaptador Universal de Resoluciones, Aislamiento Chrome (Zero-Taskkill), Detección Profunda de Hardware/SO/Librerías y Auto-Inyección en el Master Prompt de la IA

---

## 🎯 1. OBJETIVO DE LA FASE 2
Construir la capa de resiliencia de infraestructura, adaptabilidad universal, aislamiento higiénico y **perfilado profundo del entorno con auto-inyección en el Master Prompt de la IA** en `c:\Hyperion V5`, garantizando:

1. **Perfilador Profundo de Estación de Trabajo (`EnvironmentProfiler`)**:
   - Detección exhaustiva del sistema operativo (Windows 10/11 x64, Build, arquitectura).
   - Detección de topología de pantallas (resolución nativa de cada monitor, aspect ratio, escala DPI, cantidad de escritorios virtuales activos).
   - Auditoría de entornos de ejecución y librerías instaladas:
     * Node.js (versión, path, paquetes críticos instalados).
     * Python (versión 3.14 global, `.venv` local en 3.11, librerías `win32gui`, `pyautogui`, `cv2`, `adbutils`, etc.).
     * Binarios del sistema: ADB (`platform-tools`), Git (`git.exe`, SSH), GitHub CLI (`gh.exe`).
   - Mapeo en caliente de puertos activos (Chrome CDP, Win32 Desktop Bridge, Android ADB daemon/wireless, Mission Control UI).
   - Dispositivos móviles conectados (USB o Wireless Debugging).

2. **Generación del Documento Vivo de Preconfiguración (`ENVIRONMENT_HOST_PROFILE.md` & JSON)**:
   - Hyperion compila toda la radiografía del sistema en dos formatos persistentes:
     * `.hyperion/learned_skills/environments/ENVIRONMENT_HOST_PROFILE.json` (para deserialización programática en $< 5\text{ ms}$).
     * `configs/ENVIRONMENT_HOST_PROFILE.md` (documento legible y auto-contenido con especificación exhaustiva de la máquina).
   - Se actualiza automáticamente cada vez que se calibra una resolución, se cambia un puerto en la UI o se empareja un nuevo dispositivo.

3. **Auto-Inyección en el Master Prompt de la IA (Zero Cognitive Load & Token Economy)**:
   - El servidor MCP de Hyperion V5 inyecta este documento vivo en el endpoint nativo de prompts (`prompts/get` -> `hyperion_guide` o `system_prompt`).
   - Al conectarse cualquier IA (**Google Antigravity, Anthropic Claude Code, OpenAI Codex**), el servidor le entrega inmediatamente el estado exacto de la PC preconfigurada.
   - **Resultado Inmediato**: La IA jamás gasta turnos en preguntar resoluciones, probar si ADB existe, adivinar en qué puerto está Chrome o ejecutar comandos lentos de auditoría. Desde su primer turno opera con conocimiento al 100% de la máquina.

4. **Motor de Puertos 100% Dinámicos (`DynamicPortManager`)**:
   - Detección reactiva de puertos libres y ocupados mediante sondeo TCP no invasivo.
   - Cumplimiento de la **Ley Dogmática**: el usuario o la UI eligen el puerto de cada herramienta; el sistema auto-descubre puertos libres en rangos configurados sin jamás asumir puertos estáticos.
   - Sincronización inmediata con el documento de preconfiguración en disco.

5. **Adaptador Universal de Resoluciones de Pantalla (`ScreenResolutionAdapter`)**:
   - Normalización de coordenadas $u, v \in [0.0, 1.0]$ y conversión bidireccional a píxeles físicos.
   - Soporte universal de 720p hasta 4K y Ultrawide (21:9 y 32:9).
   - Compensación de Per-Monitor DPI Awareness V2 y redondeo sub-pixel.

6. **Clonador Quirúrgico de Perfiles (`ProfileCloner`) y Algoritmo `seedProfileIfNew`**:
   - Clonación aislada a `.hyperion/profiles/port_{PORT}/` omitiendo archivos de bloqueo SQLite (`SingletonLock`, `LOCK-journal`, etc.).
   - **Regla de Oro Zero-Taskkill**: Cero interrupciones a la sesión personal de Chrome del usuario.

7. **Lanzador de Navegador Aislado (`ChromeLauncher`)**:
   - Lanzamiento de Chrome con flags CDP aisladas y verificación de `/json/version`.

8. **Nuevas Meta-Herramientas MCP**:
   - `omni_env_get`: Consulta del perfil y preconfiguración completa del host.
   - `omni_env_save`: Guardado de presets nombrados (ej. "oficina-pc-erick").
   - `omni_env_list`: Listado de presets guardados en disco.
   - `omni_set_ports`: Cambio dinámico de puertos con actualización del Master Prompt.

---

## 🏗️ 2. ÁRBOL DE FICHEROS A CREAR / MODIFICAR

```text
c:\Hyperion V5\
├── configs/
│   ├── ENVIRONMENT_HOST_PROFILE.md       # [NUEVO] Documento maestro vivo autogenerado con la radiografía del host
│   └── omni.config.json                  # [MODIFICAR] Enlace dinámico con el perfil activo
├── .hyperion/
│   └── learned_skills/
│       └── environments/                 # [NUEVO] Almacén de presets JSON por máquina y entorno
├── src/
│   ├── core/
│   │   ├── EnvironmentProfiler.ts        # [NUEVO] Motor de detección profunda de SO, hardware, librerías y pantallas
│   │   ├── EnvironmentPresetManager.ts   # [NUEVO] Gestor de persistencia, generación del Markdown y auto-recall
│   │   ├── DynamicPortManager.ts         # [NUEVO] Escaneo TCP reactivo y reserva dinámica de puertos
│   │   └── Config.ts                     # [MODIFICAR] Enlace reactivo con presets y puertos
│   ├── desktop/
│   │   └── ScreenResolutionAdapter.ts    # [NUEVO] Normalización matemática (0..1) y soporte multi-resolución
│   ├── browser/
│   │   ├── ProfileCloner.ts              # [NUEVO] Algoritmo seedProfileIfNew y omisión de SQLite locks
│   │   └── ChromeLauncher.ts             # [NUEVO] Lanzador no invasivo de Chrome con flags CDP
│   └── index.ts                          # [MODIFICAR] Inyección del perfil vivo en MCP Prompts y registro de tools
├── tests/
│   ├── environment_profiler.test.ts      # [NUEVO] Test de auditoría profunda del sistema y generación de Markdown
│   ├── environment_presets.test.ts       # [NUEVO] Test de auto-detección, guardado y recuperación de presets
│   ├── port_collision.test.ts            # [NUEVO] Pruebas de colisión y asignación dinámica de puertos
│   └── resolution_adapter.test.ts        # [NUEVO] Pruebas matemáticas de normalización y DPI (720p..4K)
└── _docs/implementation_plans/
    └── FASE_2_IMPLEMENTATION_PLAN.md     # [ACTUALIZADO] Documento maestro de ejecución Fase 2
```

---

## ⚙️ 3. ESPECIFICACIÓN TÉCNICA DETALLADA

### A. EnvironmentProfiler & EnvironmentPresetManager (Detección y Auto-Inyección)

#### 1. Qué detecta automáticamente el perfilador:
- **Sistema Operativo**:
  - Nombre del SO (Windows 10/11 Pro/Enterprise x64).
  - Hostname de la máquina y nombre de usuario.
  - Arquitectura (`x64`), número de cores lógicos y memoria RAM total.
- **Topología Visual**:
  - Resolución nativa del monitor primario (ej. $1920 \times 1080$) y monitores secundarios.
  - Relación de aspecto ($16:9$, $21:9$, etc.).
  - Factor de escala DPI activo ($100\%$, $125\%$, $150\%$).
  - Cantidad de escritorios virtuales de Windows ($N \ge 1$).
  - Altura de la barra de tareas y márgenes del área de trabajo.
- **Librerías y Entornos de Ejecución**:
  - Node.js: Versión exacta (`v24.18.0`), path del ejecutable y paquetes críticos en `node_modules`.
  - Python: Versión global (`Python 3.14`), entorno virtual local (`.venv` en Python 3.11) y estado de los 29 módulos del catálogo (`win32gui`, `pyautogui`, `cv2`, `scipy`, `adbutils`, `uiautomator2`, `fastapi`, etc.).
  - Herramientas del sistema: Versión y path de `adb.exe`, `gh.exe` y `git.exe`.
- **Puertos y Canales Activos**:
  - Estado del puerto de Chrome CDP (activo/inactivo, puerto asignado).
  - Estado del puente Win32 Desktop Bridge (puerto 9000 o dinámico, latencia).
  - Estado del daemon ADB (puerto 5037) y terminales Android conectados (USB o Wireless `192.168.137.175:...`).

#### 2. Generación del Documento Vivo `configs/ENVIRONMENT_HOST_PROFILE.md`:
El sistema genera un archivo Markdown formateado que se re-escribe atómicamente ante cualquier cambio de configuración. Ejemplo de estructura generada:
```markdown
# 🖥️ HYPERION V5: PERFIL PRECONFIGURADO DEL ENTORNO HOST
> **Generado automáticamente por EnvironmentProfiler**
> **Última actualización**: 2026-09-18T17:58:00Z | **Host**: CONTABILIDAD-PC

## 🏛️ 1. Sistema Operativo y Hardware
- **OS**: Windows 10/11 x64 (Build 26100)
- **Hostname**: contabilidad
- **CPU / RAM**: Intel(R) Core(TM) i5 | 16 GB RAM

## 📺 2. Topología de Pantallas y Resoluciones
- **Monitor Primario**: 1920 x 1080 (16:9)
- **Escalado DPI**: 100% (96 DPI)
- **Escritorios Virtuales Activos**: 2 (DWMWA_CLOAKED awareness habilitado)

## 🌐 3. Puertos Dinámicos Activos
- **Chrome CDP**: 9222 (Online)
- **Win32 Desktop Bridge**: 9000 (Online - 12ms)
- **Android ADB Target**: 192.168.137.175:38219 (Connected)
- **Mission Control UI**: 9100

## 📦 4. Entornos de Ejecución Verificados
- **Node.js**: v24.18.0 (10/10 paquetes críticos verificados)
- **Python**: .venv (Python 3.11.15) - 29/29 paquetes del stack importables
- **Android Platform-Tools**: ADB v1.0.41 detectado
```

#### 3. Inyección Automática en el Master Prompt del Servidor MCP:
En `src/index.ts`:
```typescript
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name === 'hyperion_guide') {
    const liveProfile = await presetManager.getActiveProfileMarkdown();
    return {
      description: 'Master guidelines and live host preconfiguration for AI agents',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `${liveProfile}\n\n${MASTER_INSTRUCTIONS_AND_LAWS}`,
          },
        },
      ],
    };
  }
});
```
Cuando Antigravity, Claude Code o Codex consultan el prompt o arrancan, reciben la radiografía completa del host sin haber gastado un solo turno exploratorio.

---

### B. DynamicPortManager (Gestión Reactiva de Puertos)
- Sondeo TCP no invasivo con `net.createServer()`.
- Soporte para la **Ley Dogmática de Puertos Dinámicos**: el usuario elige el puerto en la UI o vía MCP; si no se indica, se usa el puerto del preset o se busca el siguiente en el rango (`9222..9230`, `9000..9005`, `9100..9110`, `9300..9310`).
- Al cambiar un puerto, se actualiza en caliente el documento `ENVIRONMENT_HOST_PROFILE.md`.

---

### C. ScreenResolutionAdapter (Normalización Universal)
- Coordenadas normalizadas $u = x/W, v = y/H \in [0.0, 1.0]$.
- Conversión bidireccional a píxeles para cualquier pantalla (720p, 1080p, 2K, 4K, Ultrawide $21:9$ y $32:9$).
- Compensación Per-Monitor DPI.

---

### D. ProfileCloner y ChromeLauncher (Aislamiento Zero-Taskkill)
- Algoritmo `seedProfileIfNew` a `.hyperion/profiles/port_{PORT}/`.
- Lista negra obligatoria: `SingletonLock`, `SingletonCookie`, `SingletonSocket`, `LOCK`, `*-journal`, `Cache/`.
- Prohibición estricta de `taskkill /f /im chrome.exe`.
- Lanzamiento desacoplado y verificación de endpoint `/json/version`.

---

## 📋 4. PLAN PASO A PASO DE IMPLEMENTACIÓN

### Paso 2.1: `EnvironmentProfiler.ts`
- Implementar recolector de SO (`os.platform()`, `os.release()`, `os.hostname()`).
- Implementar detector de pantallas (resolución y DPI vía Win32 o fallback modular).
- Implementar auditor de Node.js, Python `.venv` y binarios del sistema.
- Implementar generador de Markdown `ENVIRONMENT_HOST_PROFILE.md` y JSON.

### Paso 2.2: `EnvironmentPresetManager.ts`
- Inicializar `.hyperion/learned_skills/environments/`.
- Cargar y persistir presets basados en fingerprint determinista.
- Proveer métodos para actualizar puertos y recalibrar resoluciones.

### Paso 2.3: `DynamicPortManager.ts`
- Implementar escaneo TCP con `net.createServer()`.
- Integrar con `EnvironmentPresetManager` para registrar cualquier cambio de puerto.

### Paso 2.4: `ScreenResolutionAdapter.ts`
- Implementar normalización $u, v \in [0.0, 1.0]$ y soporte Ultrawide.

### Paso 2.5: `ProfileCloner.ts` & `ChromeLauncher.ts`
- Implementar `seedProfileIfNew` con lista negra de locks.
- Implementar lanzamiento desacoplado de Chrome con flags CDP aisladas.

### Paso 2.6: Actualización de `src/index.ts` y Auto-Inyección en Prompts MCP
- Inyectar el Markdown vivo del entorno en el prompt `hyperion_guide`.
- Registrar herramientas MCP: `omni_env_get`, `omni_env_save`, `omni_env_list`, `omni_set_ports`.

### Paso 2.7: Batería de Pruebas Unitarias (`vitest`)
- `tests/environment_profiler.test.ts`
- `tests/environment_presets.test.ts`
- `tests/port_collision.test.ts`
- `tests/resolution_adapter.test.ts`

### Paso 2.8: Actualización Obligatoria de Toda la Documentación Maestra
- **`_docs/BITACORA_HYPERION_V5.md`**:
  - Registrar el hito de finalización de la Fase 2, resultados de los tests unitarios, decisiones técnicas tomadas y lecciones aprendidas.
- **`_docs/ENCICLOPEDIA_TECNICA_HYPERION_V5.md`**:
  - Actualizar con la arquitectura implementada de `EnvironmentProfiler`, `DynamicPortManager`, `ScreenResolutionAdapter` y `ProfileCloner`.
- **`_docs/BIBLIOTECA_REFERENCIA_IA.md`**:
  - Actualizar el catálogo de herramientas MCP activas incorporando `omni_env_get`, `omni_env_save`, `omni_env_list` y `omni_set_ports` con sus schemas exactos.
- **`_docs/implementation_plans/MASTER_IMPLEMENTATION_PLAN.md`**:
  - Actualizar el Tablero 3 (Backlog Maestro) marcando la Fase 2 como `[COMPLETADA]`.

### Paso 2.9: Compilación, Doctor y Sincronización Git
- Compilar con `npm run build`.
- Verificar con `node dist/doctor.js`.
- Commit Git de la Fase 2 y push a GitHub: `git push origin main`.

---

## 🧪 5. MATRIZ DE PRUEBAS Y CRITERIOS DE ACEPTACIÓN (FASE 2)

| ID | Prueba | Criterio de Éxito |
| :--- | :--- | :--- |
| `TEST-2.1` | **Generación de ENVIRONMENT_HOST_PROFILE.md** | El perfilador genera en disco un documento Markdown completo con SO, hardware, librerías y pantallas. |
| `TEST-2.2` | **Inyección en Master Prompt MCP** | La invocación a `prompts/get` (`hyperion_guide`) incluye el documento vivo del entorno en su payload. |
| `TEST-2.3` | **Persistencia de Presets de Entorno** | `EnvironmentPresetManager` carga y guarda presets en `.hyperion/learned_skills/environments/` en $< 10\text{ ms}$. |
| `TEST-2.4` | **Detección y Evitación de Colisión de Puertos** | `DynamicPortManager` detecta puertos ocupados y auto-asigna el siguiente libre en el rango. |
| `TEST-2.5` | **Hot-Reconnect por Usuario** | Al llamar a `omni_set_ports`, el sistema actualiza la memoria y el documento Markdown del perfil en tiempo real. |
| `TEST-2.6` | **Normalización de Coordenadas (0..1)** | `(960, 540)` en 1080p resulta exactamente en `(0.5, 0.5)`. |
| `TEST-2.7` | **Escalado a 4K y Ultrawide** | `(0.5, 0.5)` proyectado a 4K resulta en `(1920, 1080)` y a Ultrawide $21:9$ sin distorsión. |
| `TEST-2.8` | **ProfileCloner sin Locks** | La copia a `.hyperion/profiles/port_XXXX/` omite 100% de `SingletonLock` y archivos de bloqueo SQLite. |
| `TEST-2.9` | **Regla Zero-Taskkill** | En ningún momento se ejecuta `taskkill /f /im chrome.exe`; Chrome personal permanece intacto. |
| `TEST-2.10`| **Herramientas MCP omni_env_*** | `omni_env_get`, `omni_env_save`, `omni_env_list` retornan respuestas JSON válidas en Stdio. |
| `TEST-2.11`| **Sincronización Total de Documentación** | Bitácora, Enciclopedia, Biblioteca de Referencia y Master Plan 100% actualizados con los cambios de la fase. |

---

## 🏁 6. COMPUERTA DE SALIDA (EXIT GATE)
La Fase 2 estará oficialmente **Aprobada** cuando:
1. 100% de los tests en `npm test` pasen en verde.
2. `configs/ENVIRONMENT_HOST_PROFILE.md` esté físicamente creado y validado en disco.
3. Toda la documentación maestra (`BITACORA_HYPERION_V5.md`, `ENCICLOPEDIA_TECNICA_HYPERION_V5.md`, `BIBLIOTECA_REFERENCIA_IA.md` y `MASTER_IMPLEMENTATION_PLAN.md`) esté 100% actualizada y sincronizada.
4. `npm run build` compile limpiamente a `./dist`.
5. `node dist/doctor.js` certifique los nuevos módulos con 0 errores.
6. Todos los cambios y documentación estén confirmados y sincronizados en GitHub.
