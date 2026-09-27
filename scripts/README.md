# 🛠️ SUITE DE SCRIPTS REUTILIZABLES: HYPERION V5
## Herramientas de Lanzamiento, Diagnóstico y Mantenimiento Push-Button

Este directorio contiene la suite oficial de scripts reutilizables para operar, diagnosticar y mantener el ecosistema **Hyperion V5** en entornos Windows sin fricción ni consumo de tokens.

---

## 🚀 1. Lanzadores (`scripts/launcher/`)

| Script | Comando de Ejecución | Propósito |
| :--- | :--- | :--- |
| **`launch_isolated_chrome.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/launcher/launch_isolated_chrome.ps1 -Port 9223` | Lanza una instancia secundaria de Chrome con remote debugging (CDP) y perfil aislado en `.hyperion/profiles/port_9223`. **Cero interferencia con el Chrome personal del usuario (Regla Zero-Taskkill)**. |
| **`connect_android.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/launcher/connect_android.ps1 -Target "192.168.137.175:38219"` | Conecta o empareja un terminal Android inalámbrico o por USB verificando el daemon ADB. |
| **`start_hyperion_mcp.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/launcher/start_hyperion_mcp.ps1` | Inicia el servidor MCP de Hyperion V5 sobre transporte Stdio-Pure. Flag opcional `-Dev` para recarga en caliente con TSX. |

---

## 🩺 2. Diagnóstico y Auditoría (`scripts/diagnostics/`)

| Script | Comando de Ejecución | Propósito |
| :--- | :--- | :--- |
| **`profile_host.py`** | `python scripts/diagnostics/profile_host.py` | Ejecuta la radiografía profunda del host (SO, monitores, resoluciones, DPI, escritorios virtuales, puertos y librerías) y regenera `configs/ENVIRONMENT_HOST_PROFILE.md`. |
| **`audit_ports.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/diagnostics/audit_ports.ps1` | Escanea en 1 segundo los puertos 9222-9225, 9900-9908 y 5037 mostrando estado, PID y nombre del proceso. |
| **`run_doctor.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/diagnostics/run_doctor.ps1` | Ejecuta el auditor integral `doctor.js` reportando el estado del stack de Node, Python `.venv`, ADB y superficies. |
| **`test_windows_wine.sh`** | `scripts/diagnostics/test_windows_wine.sh [archivos de test]` | Desde Linux: ejecuta la suite con el Node.js oficial de Windows bajo Wine (`process.platform === 'win32'`, rutas con `\`, `cmd.exe`) sobre un clon temporal de HEAD. No hay `git.exe`, Python, PowerShell ni escritorio Win32, así que los tests que los necesitan fallan ahí por diseño. |

---

## 🧹 3. Mantenimiento y Respaldo (`scripts/maintenance/`)

| Script | Comando de Ejecución | Propósito |
| :--- | :--- | :--- |
| **`clean_stale_locks.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/maintenance/clean_stale_locks.ps1` | Limpia archivos de bloqueo SQLite huérfanos (`SingletonLock`, `LOCK-journal`) en perfiles secundarios. |
| **`backup_presets.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/maintenance/backup_presets.ps1` | Crea un archivo ZIP con timestamp de todos los presets de entorno y configuraciones en `.hyperion/backups/`. |
| **`sync_repo.ps1`** | `powershell -ExecutionPolicy Bypass -File scripts/maintenance/sync_repo.ps1 -Message "mensaje"` | Sincroniza limpiamente cambios locales con la rama `main` en GitHub. |

---

## 💡 Integración con la IA
Cualquier asistente de IA (**Antigravity, Claude Code, OpenAI Codex**) puede invocar estos scripts directamente vía comandos de terminal o herramientas nativas para realizar acciones deterministas en sub-segundo con **0 tokens de re-exploración**.
