# CLAUDE.md — Hyperion V5 Operational Guide
## Omni-Control Trinity Engine (Chrome CDP + Win32 Desktop + Android Mobile)

Hyperion V5 is the unified agentic automation framework merging Chrome CDP, low-level Win32 Desktop Bridge, and Android Artemis (ADB 5037). Ports are a dynamic cascade starting at 9900 (Mission Control 9900, Backend 9901, Orchestrator 9902, Desktop Bridge 9903, Desktop Bridge Virtual 9904, Chrome CDP 9905, Virtual Chrome 9906, Terminal Admin 9907, CLI Bridge 9908, Android ADB proxy 9909, SSE 9910) — auto-relocated on boot if that block is occupied. Desktop Bridge (9903) and Chrome CDP (9905) act on what the user sees; their "Virtual" twins (9904, 9906) are dedicated to the AI's own secondary virtual desktop / headless Chrome, kept on separate ports specifically so the two are never confused for one another. See `configs/omni.config.json`.

### 🧭 Antes de empezar (todas las IAs)
1. Lee `.hyperion/AI_LIVE_CONNECTION.md`: se regenera solo en cada arranque (el `.bat`) con los puertos REALES de esta ejecución. Nunca escribas un puerto fijo.
2. Usa el prompt de `AI_MASTER_PROMPT.md`. Lo específico de tu máquina o persona (rutas absolutas, usuarios, correos, parches "para mi PC") va en TU propio entorno (`src/personal/`, `docs-personal/`, `configs/*.local.json`, variables de entorno), nunca en el código público. El proyecto es ES modules: sin `__dirname`.

### 🚨 Critical Dogmatic Rules (Never Break)
1. **Stdio Purity**: Keep `stdout` strictly dedicated to JSON-RPC 2.0 messages. All logs must go through `logger.*` to `stderr`. Never use `console.log`.
2. **Zero-Taskkill**: NEVER run `taskkill /f /im chrome.exe`. User sessions are sacred. Use isolated profiles in `.hyperion/profiles/`.
3. **Manus Layer First**: Always inject and inspect the dynamic Manus DOM overlay (`[sid]` numeric badges) before executing browser clicks.
4. **Anti-Self-Deception**: Always verify UI state mutation (visual pHash / DOM diff) before declaring an action successful.
5. **Windows Virtual Desktops**: User has 2 virtual desktops. Cloaked windows (`DWMWA_CLOAKED`) return `(-32000, -32000)`. Never assume a window is closed if a screenshot is empty.
6. **Push-Button Economy**: Do not dump 200k DOM strings. Execute precompiled tactical macros or compress DOM semantically (>77% token savings).
7. **Dynamic Secrets & Ports**: NEVER hardcode passwords, tokens, or fixed ports. Use `DynamicCredentialManager` and keep `configs/credentials.local.json` strictly ignored by Git.

### 🧪 Validation & Test Commands
- Full Test Suite: `npx vitest run` (Must maintain 100% green tests)
- TypeScript Check: `npx tsc --noEmit` (Must pass with 0 errors)
- Diagnostic Doctor: `npm run doctor`
- Launch UI Dashboard: `npm run pilot` (Runs Mission Control on http://127.0.0.1:9900 by default; check console output for the actual port if 9900..9910 was occupied)

### 📁 Architecture Quick Map
- `src/browser/`: Chrome CDP tools, `FileInterceptor.ts` (Zero-Popup), `B2bAutomationEngine.ts`.
- `src/desktop/`: `DesktopVisionEngine.ts` (OpenCV & MSS), `DesktopBridgeClient.ts` (Desktop Bridge, dynamic port ~9903), `PyAutoGuiEngine.ts`.
- `src/mobile/`: Android Artemis ADB engine (Flash & Pro runners).
- `src/enterprise/`: Outlook COM (`.Reply`, no `.Save`), Odoo 18 RPC, the company ERP Bridge.
- `src/overlay/`: Manus Layer V5 and Anti-Self-Deception state verification.
- `src/core/`: `DynamicCredentialManager.ts`, `Logger.ts`, `SurfaceRouter.ts`.
- `src/ui/`: Modular Mission Control Pilot UI (Express + Socket.IO).
- `_docs/`: Master plans, technical encyclopedia, and AI cheatsheets.
