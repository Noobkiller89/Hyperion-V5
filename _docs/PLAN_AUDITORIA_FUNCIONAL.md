# Plan de Auditoría Funcional y de Buenas Prácticas — Hyperion V5

Objetivo: probar **de verdad, como un usuario real**, cada herramienta MCP, cada botón de la interfaz y cada flujo, y auditar las buenas prácticas del código. Nada se da por bueno sin evidencia (salida real, verificación de cambio de estado, o captura). Un fallo se registra tal cual; no se maquilla.

## 0. Reglas de seguridad de la auditoría

1. **Zero-Taskkill**: nunca se mata Chrome ni ningún proceso del usuario. Solo cierres graciosos (`Browser.close`).
2. **Perfil real intacto**: las pruebas web usan un perfil de prueba propio (`hyperion-audit-test`) y una página local de prueba. El perfil the company de producción solo se toca en modo lectura (snapshot/shot), nunca clics ni escritura.
3. **Efectos externos**: enviar correo/WhatsApp/redes, publicar, conciliar en Odoo, mover dinero, tocar binarios de juegos, `git push`, matar procesos → **NO se ejecutan sin permiso explícito**. Se prueban con `dryRun` si existe; si no, quedan en la lista "Necesita OK del usuario".
4. **Sin secretos en salidas**: nunca imprimir contraseñas ni tokens; solo longitudes o `***`.
5. **Sin desorden**: cada prueba crea sus datos en `.hyperion/audit/` o en un perfil de prueba, y los borra al terminar. Al final `git status` no debe mostrar archivos nuevos no intencionados.
6. **Móvil (ADB)**: se deja para mañana (no hay dispositivo conectado hoy).

## 1. Entorno de prueba

- Servidor MCP real por stdio (`node dist/index.js`) manejado por `scripts/audit/run_audit.mjs` (cliente MCP oficial).
- Interfaz: `npm run pilot` (Mission Control) revisada en el navegador integrado.
- Página local de prueba (`.hyperion/audit/testpage.html`, servida en un puerto dinámico) con botón, campo de texto, menú, enlace y diálogo, para verificar `omni_web` click/type/press/goto de verdad y con verificación de cambio.
- Perfil de prueba `hyperion-audit-test` creado y borrado por la propia auditoría.

## 2. Clasificación de herramientas (inventario real: 159 definidas, 153 con manejador)

| Clase | Qué se hace | Ejemplos |
|---|---|---|
| **A. Lectura segura** | Se llama de verdad con argumentos mínimos y se valida forma y contenido | `hyperion_status`, `hyperion_doctor`, `omni_env_get/list`, `omni_tools_catalog`, `omni_suggest`, `omni_history_*`, `omni_playbook_list/metrics`, `omni_credential_list`, `omni_windows_list`, `desktop_mouse_pos`, `desktop_pixel_color`, `desktop_screenshot_fast`, `browser_get_url/get_text`, `omni_overlay_get`, `vault_list_assets`, `template_list`, `code_view_file/list_dir/grep_search`, `games_catalog`, `aera_system_status` |
| **B. Estado local reversible** | Se llama de verdad sobre datos de prueba y se limpia | `omni_agent_profile` (crear/abrir/copiar/cerrar/borrar), `omni_flow`, `omni_web` sobre la página local, `omni_shot` (web/desktop), `omni_terminal_*` con `echo`, `code_write_file` en carpeta temporal, `template_save/render`, `vault_save_asset` temporal, `omni_set_ports` (restaurando), `omni_overlay_*`, `omni_env_save` de prueba |
| **C. Efecto externo / irreversible** | **No se ejecuta hoy.** Se verifica solo esquema, descripción y que rechaza argumentos inválidos | `b2b_gmail_send`, `b2b_whatsapp_send`, `b2b_social_*`, `b2b_gemini_prompt`, `outlook_reply_in_thread`, `outlook_cancel_vendor`, `omni_odoo_reconcile_invoice`, `omni_b2b_whatsapp_voucher`, `git_ops` (push), `desktop_admin_terminal_exec`, `omni_terminal_kill`, `desktop_window_control` (cerrar), `gta_*`, `games_launch`, `omni_banking_shield`, `mobile_*` |

Cada herramienta queda registrada en el reporte con: **clase, resultado (PASA / FALLA / OMITIDA), evidencia y motivo**.

## 3. Pruebas funcionales por área

### 3.1 Núcleo y diagnóstico
- [ ] `hyperion_status`: puertos vivos coinciden con los realmente escuchando (`netstat`).
- [ ] `hyperion_doctor` sin errores críticos; salida coherente.
- [ ] `omni_tools_catalog` por cada dominio devuelve herramientas reales (sin nombres inexistentes).
- [ ] `omni_suggest`: 15 tareas típicas (ES/EN) → herramienta esperada.
- [ ] Coherencia: 6 herramientas definidas sin manejador visible (`hyperion_guide`, `hyperion_tools_catalog`, `hyperion_dogmatic_rules`, `omni_terminal_list`, `omni_terminal_write`, `omni_visual_diff`): comprobar en vivo si responden o son código muerto.

### 3.2 Navegador (perfiles Hyperion, CDP, Manus, flujos)
- [ ] `omni_agent_profile`: list, create (con `open`), open ya abierto, close, delete, copy (con perfil de prueba), nombres duplicados/ inválidos.
- [ ] `omni_web` sobre la página local: snapshot, click por texto, click por badge, ambigüedad (`index`), type, rechazo de campos de contraseña, press, goto, cambio verificado y aviso "sin cambios".
- [ ] `omni_shot` web (vista general y recorte), tamaño y `approx_tokens` coherentes.
- [ ] `omni_flow`: start → pasos → stop → list → read (con y sin `detail`) → shot; miniaturas existen.
- [ ] Herramientas viejas siguen al perfil activo: `omni_see` (vector/svg/foveated), `omni_overlay_*`, `browser_*`.
- [ ] `omni_chrome_profile`: solo lista/adjunta; verificar que NUNCA lanza ni cierra Chrome.

### 3.3 Escritorio Windows
- [ ] `omni_windows_list`, `desktop_list_windows_by_desktop` (2 escritorios virtuales, ventanas cloaked).
- [ ] `omni_shot desktop` (vista general y `region`), `desktop_screenshot_fast`, `desktop_pixel_color`, `desktop_mouse_pos`.
- [ ] Acciones (mover ratón, teclear, atajos) solo sobre una ventana de prueba propia (bloc de notas abierto por la auditoría y cerrado con cierre normal).

### 3.4 Terminal y código
- [ ] `omni_terminal_exec` (`echo`, código de salida, timeout), spawn/status/logs/input, sin dejar procesos.
- [ ] `code_view_file`, `code_list_dir`, `code_grep_search`, `code_write_file`/`code_edit_file` en carpeta temporal.
- [ ] `toolchain_run`, `terminal_repl_eval` con expresiones inocuas.

### 3.5 Empresa y datos (solo lectura hoy)
- [ ] `aera_system_status`, `odoo_search_read` (lectura), `odoo_get_partner`, `odoo_get_invoices`.
- [ ] `outlook_search_inbox` (lectura).
- [ ] `omni_credential_list` (solo nombres), `vault_list_assets`, `template_*`, `workflow_*` con datos de prueba marcados.

### 3.6 Historial de conversaciones
- [ ] `omni_history_discover/list/read` sobre Claude Code, Antigravity, Cursor, Codex, opencode: fuentes encontradas y lectura real.

### 3.7 Interfaz Mission Control (todos los botones)
- [ ] Enumerar cada botón/selector/enlace del DOM y de cada pestaña; pulsar cada uno de forma segura y registrar: efecto visible, errores de consola, peticiones fallidas.
- [ ] Puertos en vivo, medidores de tokens, consola por agente, 3 monitores.
- [ ] Selector de navegador/perfil (solo adjuntar), "Perfiles Hyperion" (crear/abrir/cerrar/borrar), "Flujos grabados" (ver), diálogo "Crear perfil Hyperion" (campos, opciones avanzadas, copiar).
- [ ] Botones con efecto externo (enviar, publicar, matar): comprobar que piden confirmación y **no** se pulsan sin permiso.

## 4. Auditoría de buenas prácticas

| # | Comprobación | Cómo |
|---|---|---|
| B1 | Pureza de stdio: nada de `console.log` en código del servidor | `grep` + prueba MCP (stdout solo JSON-RPC) |
| B2 | Sin puertos ni secretos hardcodeados | `grep` de números de puerto 99xx/9222/9001/5037 fuera de config, y de patrones de claves |
| B3 | `tsc --noEmit` 0 errores; `npm run build` limpio | comandos |
| B4 | Suite `vitest` 100 % verde y sin dependencias de Chrome real | comando, 2 corridas |
| B5 | Sin `taskkill`/`Stop-Process -Force` sobre procesos del usuario | `grep` |
| B6 | Honestidad: ningún `catch` que devuelva éxito falso | revisar `catch {}` y retornos por defecto en herramientas |
| B7 | Descripciones de herramientas claras, sin duplicados ni contradicciones | comparar esquemas del servidor real con el inventario |
| B8 | `.gitignore` cubre datos sensibles (`.hyperion/agent_profiles`, `shots`, `flows`, `audit`, credenciales) | `git check-ignore` |
| B9 | Documentación al día (CLAUDE.md, guía, plan de fases) | revisión cruzada con el código |
| B10 | Manejo de errores: entradas inválidas devuelven error claro (no cuelgan ni lanzan) | llamadas con argumentos malos |
| B11 | Tiempos de respuesta razonables (>10 s marcar) | medición en el reporte |
| B12 | Accesibilidad/UX de la interfaz: etiquetas, foco, mensajes de estado | revisión de la UI |

## 4b. Adaptabilidad: cualquier resolución y cualquier IDE/cliente MCP

**Cualquier resolución** (portátil pequeño, 4K, varios monitores, escalado DPI 100–250 %, teléfono vertical):
- [ ] Coordenadas normalizadas (0.0–1.0) o en píxeles de la pantalla ORIGINAL, nunca números fijos como 1920x1080.
- [ ] `omni_shot`/`LightImage`: pruebas con 800x600, 1366x768, 1920x1080, 2560x1440, 3840x2160, ultra-ancho 5760x1080 (3 monitores) y vertical 1080x2400: tamaño de salida y tokens estimados razonables y proporción conservada.
- [ ] Pantalla virtual con monitores en coordenadas negativas; ventanas "cloaked" `(-32000,-32000)`.
- [ ] Capa Manus y mapa ASCII de flujos con viewports pequeños y grandes (`window.innerWidth/innerHeight`, no constantes).
- [ ] Interfaz Mission Control usable en ventana estrecha (móvil/tablet) y en 4K.

**Cualquier IDE / cliente MCP** (Claude Code, Claude Desktop, VS Code/Copilot, Cursor, Antigravity, opencode, Codex CLI, Gemini CLI, Windsurf...):
- [ ] Conexión por **stdio puro** (stdout solo JSON-RPC) y arranque sin interacción; prueba real con el cliente MCP oficial (ya hecha por el arnés) y verificación de que no hay salida extra en stdout.
- [ ] **Esquemas compatibles con clientes estrictos** (Gemini/Antigravity rechazan tipos en arreglo `['string','number']`, objetos sin `properties`, `oneOf/anyOf`): validador automático sobre todos los esquemas expuestos.
- [ ] **Límite de herramientas**: algunos clientes limitan a 40–128 herramientas. El menú por defecto expone pocas (24) y el resto se descubre con `omni_suggest`/`omni_tools_catalog`. Comprobar que el conteo expuesto se mantiene bajo el límite.
- [ ] **Plantillas de configuración** por cliente (`claude mcp add`, `.vscode/mcp.json`, `mcp_config.json` de Antigravity, `opencode.json`, `~/.codex/config.toml`, `.cursor/mcp.json`, Gemini CLI) con rutas relativas o variables, sin rutas de esta PC, y probadas leyendo el archivo real de cada IDE instalado.
- [ ] Nombres de herramientas válidos en todos (solo `[a-z0-9_]`, ≤ 64 caracteres) y descripciones cortas.
- [ ] Mensajes de error en texto plano con el siguiente paso sugerido (los clientes no muestran trazas).
- [ ] Rutas y comandos multiplataforma donde sea posible (aviso claro cuando algo es solo Windows).

## 5. Entregables

1. `scripts/audit/run_audit.mjs` (repetible) y `.hyperion/audit/report.json`.
2. `_docs/AUDITORIA_FUNCIONAL_RESULTADOS.md`: tabla por herramienta y por botón (PASA / FALLA / OMITIDA + evidencia), hallazgos de buenas prácticas y lista **"Necesita OK del usuario"**.
3. Correcciones de los fallos encontrados, cada una con su prueba, y suite completa verde al final.
4. Estado limpio: sin archivos de prueba sobrantes.

## 6. Orden de ejecución

1. Inventario y harness → 2. Clase A (lectura) → 3. Página local + perfil de prueba (clase B navegador) → 4. Escritorio y terminal (clase B) → 5. Interfaz botón por botón → 6. Buenas prácticas B1–B12 → 7. Correcciones → 8. Suite completa y reporte final.
