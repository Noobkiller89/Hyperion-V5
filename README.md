# 🌌 HYPERION V5: OMNI-CONTROL TRINITY ENGINE
### Universal Multi-Surface AI Automation Protocol (Chrome CDP + Windows Desktop Win32 + Android Mobile Google Artemis)

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)](https://github.com/Noobkiller89/Hyperion-V5)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![MCP Protocol](https://img.shields.io/badge/MCP-2024%20Compliant-blue.svg)](https://modelcontextprotocol.io/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-green.svg)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.10%20--%203.14-blue.svg)](https://www.python.org/)
[![AI Ready](https://img.shields.io/badge/Compatible%20With-Antigravity%20|%20Claude%20Code%20|%20Codex-purple.svg)](AI_MASTER_PROMPT.md)

---

## 🏛️ ¿Qué es Hyperion V5?

**Hyperion V5** es un servidor universal basado en el **Model Context Protocol (MCP)** diseñado para otorgar superpoderes de control total y automatización a modelos de Inteligencia Artificial (**Google Antigravity**, **Anthropic Claude Code**, **OpenAI Codex**, **Cursor**, **Windsurf**).

Unifica bajo un solo cerebro tres superficies tradicionalmente aisladas:
1. **Motor Web (Chrome CDP V2 + Capa Manus V5)**: Automatización reactiva a 250ms con badges visuales multicolores `[1..N]`, perforación profunda de Shadow DOM y cero popups nativos de Windows en subidas/descargas de archivos.
2. **Motor Desktop (Windows Win32 Bridge)**: Control nativo del sistema operativo a cualquier resolución y DPI, soporte de $1..N$ escritorios virtuales (manejando ventanas `DWMWA_CLOAKED`), emulación de teclado/ratón y capturas ultra-rápidas con `mss` y `pyautogui`.
3. **Motor Móvil (Google Artemis Android Subsystem)**: Control de terminales Android reales o emuladores vía ADB en puerto 5037, extracción directa de storage, lectura de SMS/OTP en tiempo real e inspección de jerarquía UIAutomator2.

---

## 🔘 Filosofía Dogmática: "Operación Push-Button (Como Aplastar Botones)"

Para la IA, operar Hyperion V5 **no requiere 20 turnos de exploración ni gastar 100,000 tokens en volcados de DOM**:
- **1 Botón = 1 Acción Completa = 0 Tokens de Re-exploración**:
  ```json
  {
    "name": "omni_button_press",
    "arguments": {
      "button": "odoo:send_monthly_statement",
      "params": { "partner_id": 195, "month": "2026-08" }
    }
  }
  ```
- **Auto-Aprendizaje y Síntesis**: Cada flujo nuevo ejecutado con éxito se compila automáticamente en un nuevo botón táctico en `.hyperion/learned_skills/playbooks/`.
- **Economía Extrema de Tokens**: Compresión semántica de DOM (reducción $> 90\%$) y caché perceptual visual (`pHash`) para evitar retransmitir capturas de pantalla si el estado no mutó.
- **Memoria Compartida**: Un botón aprendido por Antigravity hoy queda listo para ser usado por Claude Code o Codex mañana.

---

## 🚀 Inicio Rápido (Setup Autónomo en 1 Clic)

### Opción 1: Ejecutor Elevado con Permisos de Administrador (Recomendado en Windows)
Haz doble clic en el acceso directo del escritorio o ejecuta:
```cmd
START_HYPERION_ADMIN.bat
```
*Auto-eleva privilegios vía UAC, genera el acceso directo en el escritorio `HYPERION V5 ADMIN.lnk`, arranca la cascada dinámica de puertos (12 superficies, base 9900 por defecto — se reubica sola si ese bloque está ocupado) y levanta la UI del Servidor en `http://127.0.0.1:9900` (o el puerto real que haya elegido la cascada: revisa `.hyperion/AI_LIVE_CONNECTION.md`, que se regenera en cada arranque).*

### Opción 2: Ejecutable Global NPM (npx)
```bash
# Asistente Autónomo de Instalación Preflight (Node, Python, ADB, Playwright)
npx hyperion-v5 --setup

# Levantar Servidor MCP en Stdio para IDEs
npx hyperion-v5 --mcp

# Levantar UI del Servidor de Mission Control en el navegador
npx hyperion-v5 --ui

# Levantar Servidor MCP y UI simultáneamente
npx hyperion-v5 --both

# Diagnóstico Integral del Sistema
npx hyperion-v5 --doctor
```

### Opción 3: Clon Local
```bash
npm install
npx playwright install chromium
npm run build
pip install -r requirements.txt
npm start
```

---

## 🩺 Diagnóstico del Entorno (Doctor Check)

Verifica que todas las librerías, dependencias de Python y binarios estén listos:
```bash
npm run doctor
```

O desde cualquier cliente de IA conectado al servidor MCP:
```json
{
  "name": "hyperion_doctor"
}
```

---

## 🤖 Conexión desde Clientes de IA

**Primero lee [`AI_MASTER_PROMPT.md`](AI_MASTER_PROMPT.md)** — es la guía operativa que se auto-edita con los puertos REALES en cada arranque del `.bat` (nunca asumas un puerto fijo; ese archivo y `.hyperion/AI_LIVE_CONNECTION.md` son la fuente de verdad del momento). `INSTRUCTIONS_FOR_AI.md` sigue vigente como trasfondo conceptual (filosofía push-button, las leyes dogmáticas), pero para arrancar, el punto de entrada es `AI_MASTER_PROMPT.md`.

Todos los ejemplos de abajo usan `<ruta-a-hyperion-v5>` — reemplázalo por la ruta absoluta donde clonaste este repo (ej. `C:/Hyperion V5` o `/home/tu-usuario/hyperion-v5`). El servidor MCP en sí no está atado a ningún proyecto: puedes registrarlo desde la configuración de **otro** proyecto distinto y usarlo desde ahí (ver "Usar Hyperion desde otro proyecto" más abajo).

### Google Antigravity IDE:
Configura en `mcp_config.json`:
```json
{
  "mcpServers": {
    "hyperion-v5": {
      "command": "node",
      "args": ["<ruta-a-hyperion-v5>/dist/index.js", "--mcp"]
    }
  }
}
```

### Anthropic Claude Code:
```bash
claude mcp add hyperion-v5 node "<ruta-a-hyperion-v5>/dist/index.js" --mcp
```

### OpenAI Codex / Cursor / Windsurf:
```json
{
  "hyperion-v5": {
    "command": "node",
    "args": ["<ruta-a-hyperion-v5>/dist/index.js", "--mcp"]
  }
}
```

### Usar Hyperion desde otro proyecto
El servidor MCP de Hyperion no necesita que el proyecto activo SEA `Hyperion V5` — cualquier IDE/CLI puede registrarlo apuntando a la ruta absoluta de este repo, exactamente como arriba, sin importar en qué carpeta esté trabajando el agente. Esto significa:
- Un agente trabajando en `C:\OtroProyecto` puede tener a Hyperion como UN servidor MCP más en su configuración (junto a los que ya use ese proyecto), y llamar sus herramientas (`omni_web`, `omni_shot`, `omni_agent_profile`, etc.) igual que si estuviera dentro de este repo.
- Los **puertos y el estado viven en el proceso de Hyperion** (donde sea que esté corriendo), no en el proyecto que lo invoca — así que primero hay que tener Hyperion arrancado (`START_HYPERION_ADMIN.bat` o `npx hyperion-v5 --mcp`) y luego cualquier cantidad de proyectos/agentes distintos pueden conectarse a esa misma instancia.
- Lo que SÍ es local a cada proyecto son los **skills/playbooks específicos de ese trabajo** (credenciales, flujos, selectores de un sitio en particular): esos deben vivir en el propio proyecto (ej. un `SKILL.md` en `.claude/skills/` de ese repo) y solo referenciar las herramientas genéricas de Hyperion (`omni_web print_pdf`, etc.), nunca copiar la lógica de Hyperion ni datos personales dentro del repo público de Hyperion.

---

## 📚 Documentación Maestra

* [🚀 **`AI_MASTER_PROMPT.md`**](AI_MASTER_PROMPT.md): **Punto de entrada para cualquier IA** — se auto-edita con los puertos reales en cada arranque; léelo primero.
* [📖 **`SETUP_AND_DEPENDENCIES.md`**](SETUP_AND_DEPENDENCIES.md): Catálogo completo de dependencias Node y Python.
* [🤖 **`INSTRUCTIONS_FOR_AI.md`**](INSTRUCTIONS_FOR_AI.md): Trasfondo conceptual — filosofía push-button y las leyes dogmáticas (los puertos de ejemplo ahí son ilustrativos, no reales: para puertos reales usa `AI_MASTER_PROMPT.md`).
* [🔧 **`_docs/ENCICLOPEDIA_TECNICA_HYPERION_V5.md`**](_docs/ENCICLOPEDIA_TECNICA_HYPERION_V5.md): Referencia técnica.
* [✅ **`_docs/PLAN_AUDITORIA_FUNCIONAL.md`**](_docs/PLAN_AUDITORIA_FUNCIONAL.md): Plan de auditoría funcional y de buenas prácticas.
* [🖼️ **`_docs/tutorial/TUTORIAL.md`**](_docs/tutorial/TUTORIAL.md): Tutorial paso a paso con capturas reales del panel, y [`_docs/tutorial/QA.md`](_docs/tutorial/QA.md) con preguntas frecuentes.

---

## 📄 Licencia

Este proyecto está liberado bajo la Licencia **MIT**. Consulta [LICENSE](LICENSE) para más detalles.
