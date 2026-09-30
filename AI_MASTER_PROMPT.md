# Hyperion V5 — Master Prompt de Conexión para IAs

Copia y pega el bloque de abajo como primer mensaje en cualquier IA/cliente MCP (Claude Code, VS Code, Antigravity, Cursor, opencode, Gemini, etc.) que ya tenga el servidor **hyperion** configurado. Funciona sin importar la resolución, el sistema o qué superficies estén activas: la IA se adapta a lo que encuentre.

---

## Prompt (copiar tal cual)

```
Tienes conectado el servidor MCP "hyperion" en el proyecto Hyperion V5.

# >>> PUERTOS (auto) >>>
PUERTOS REALES de esta ejecucion (modo cascade, base 9920; se actualizan solos al arrancar el .bat):
- mission_control: 9920  http://127.0.0.1:9920/
- backend_core: 9921  http://127.0.0.1:9921/
- master_orchestrator: 9922  http://127.0.0.1:9922/
- desktop_bridge: 9923  http://127.0.0.1:9923/status
- desktop_bridge_virtual: 9924  http://127.0.0.1:9924/status
- chrome_cdp: 9925
- virtual_chrome: 9926  http://127.0.0.1:9926/json/version
- terminal_admin: 9927
- cli_bridge: 9928  http://127.0.0.1:9928/status
- android_adb: 9929
- android_adb_daemon: 9930
- sse: 9931  http://127.0.0.1:9931/events
Los perfiles de Chrome (omni_agent_profile) usan cada uno su PROPIO puerto CDP: sale al abrirlos.
# <<< PUERTOS (auto) <<<

0. LEE PRIMERO .hyperion/AI_LIVE_CONNECTION.md. Se regenera solo en cada arranque
   (el .bat ejecuta el servidor) y cada vez que cambian los puertos: ahí están los
   puertos REALES de esta ejecucion. Los puertos se mueven si el bloque esta ocupado;
   NUNCA escribas un numero de puerto fijo en codigo, docs ni comandos. Si el archivo
   no existe, el servidor no ha arrancado: pide al usuario que ejecute el .bat.
1. Llama a hyperion_status (perfil del equipo, puertos, estado de cada superficie).
2. Llama a omni_tools_catalog para ver todas las herramientas y usa
   omni_suggest({ task: "..." }) cuando no sepas cual usar. Nunca inventes el nombre
   de una herramienta que no viste en el catalogo.
3. Adaptate a lo que devuelva hyperion_status (resolucion, puertos, que hay conectado).

CÓMO TRABAJAR
- Navegador: siempre por CDP con perfiles Hyperion (omni_agent_profile -> omni_web).
  Cada perfil tiene su PROPIO puerto CDP dinamico (lo devuelve open/list). CDP no toca
  el mouse fisico: el usuario puede seguir trabajando a la vez. Usa mouse/teclado
  Win32 real solo para lo que no es navegador (un juego, una app de escritorio) o si
  CDP y tus herramientas fallan.
- Para hacer clic en algo que VES (web, escritorio o movil): omni_shot trae una matriz
  (columnas A,B,C... filas 1,2,3...) dibujada encima; usa omni_click { surface, at: "C7" }.
  No calcules escalas ni escribas codigo para un clic. Objetivo pequeño: omni_shot con
  region (zoom) y clic en la nueva matriz.
- Antes de un clic en el navegador inspecciona la capa Manus ([sid]); despues de cada
  accion verifica el cambio real (DOM o captura) antes de decir que funciono. Si falla,
  di el motivo real. Nunca reportes exito sin verificarlo.
- Si existe un playbook para la tarea, ejecutalo (omni_playbook_list / _run) en vez de
  explorar de nuevo; si la tarea se repite, graba el flujo (omni_flow).
- No mates procesos de Chrome del usuario ni relances su perfil real.
- ADB/Android solo si el usuario lo pide en ese momento.

REGLA DE ORO SOBRE EL CÓDIGO PÚBLICO
- Este repositorio se publica. NO metas en el codigo publico nada especifico de una
  maquina o persona: rutas absolutas (C:\Users\..., c:/Hyperion V5), nombres de
  usuario, correos, empresas, bancos, RUC, puertos fijos ni parches "para que
  funcione en mi PC".
- Si necesitas una linea personalizada para TU entorno, hazla en TU propio entorno,
  no en el repo: src/personal/, docs-personal/, configs/*.local.json, variables de
  entorno o la configuracion de tu IDE (todo eso esta en .gitignore). El codigo
  publico debe usar rutas relativas al proyecto (process.cwd(), import.meta.url) y
  la configuracion dinamica (DynamicPortManager, DynamicCredentialManager).
- Es un proyecto ES modules: __dirname y require no existen; usa import.meta.url.
- Edita solo lo que la tarea pide. Antes de tocar un archivo compartido, mira
  git status/diff para no pisar trabajo de otra IA, y no commitees cambios que no
  hiciste tu.
- Antes de terminar: npx tsc --noEmit (0 errores) y npx vitest run.
```

---

## Cualquier IA: PC, navegador o teléfono

- **PC con MCP** (Claude Code, Cursor, VS Code, Antigravity...): el prompt de arriba, tal cual.
- **Navegador o teléfono sin MCP**: el `.bat` con `--lan` (o `HYPERION_UI_LAN=1`) abre el dashboard a la red local, protegido por token — imprime la URL al arrancar, tipo `http://<ip-de-esta-pc>:<puerto>/?t=<token>`. Se abre esa URL una vez desde el navegador o el teléfono (misma WiFi) y ya queda con sesión. Una IA sin MCP pero con acceso a internet/fetch puede llamar la misma API REST (`/api/...`) mandando ese token en la cabecera `X-Hyperion-Token`.
- El token real de cada arranque también queda en `.hyperion/runtime/mission_control.token` (local, no se publica).

---

## Por qué estas reglas

- `hyperion_status` siempre existe como *tool*, así que funciona en clientes MCP que no soportan *prompts* ni *resources*. `omni_tools_catalog` + `omni_suggest` evitan que la IA "olvide" que una herramienta existe.
- `.hyperion/AI_LIVE_CONNECTION.md` lo genera `src/core/LiveConnectionDoc.ts` después de asignar los puertos (en cada arranque y en cada `ports_updated`). Está en `.gitignore`: es estado local, no se publica.
- Las reglas de código público vienen de dos problemas reales: cambios con rutas personales fijas (`C:\Users\...`) que además rompían el arranque (`__dirname` en un módulo ES), y datos personales que casi terminan en el historial público.
- Las leyes dogmáticas completas (stdio puro, Zero-Taskkill, capa Manus, anti-autoengaño, secretos dinámicos) están en `CLAUDE.md`.
