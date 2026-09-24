# Núcleo público y paquete privado (plugins)

Hyperion V5 se publica **sin datos de nadie**: ni cuentas, ni empresas, ni juegos, ni rutas de una PC concreta. Lo que es específico de una instalación vive en un **paquete privado** que se enchufa al núcleo y nunca se sube a Git.

## Cómo funciona

- El núcleo no importa el paquete privado de forma estática. `src/core/PluginLoader.ts` busca `src/personal/index.ts` (compilado a `dist/personal/index.js`) y, si existe, lo carga; si no existe, todo funciona igual con las herramientas del núcleo.
- Un clon nuevo (sin ese folder) compila, pasa sus pruebas y arranca. Se puede comprobar con `node scripts/audit/check_public_clone.mjs`.
- Si el paquete falla al cargar, el error va a stderr y el servidor sigue con el núcleo.

## Qué puede aportar un plugin

`src/personal/index.ts` exporta un `HyperionPlugin`:

| Campo | Para qué |
|---|---|
| `definitions` | Esquemas de herramientas MCP (`core`, `phase4`, `menu`, `tier1Only`) |
| `mcpHandlers` / `dataHandlers` | Implementación de esas herramientas (con resultado MCP o datos planos) |
| `services` | Servicios con nombre que el núcleo puede usar si están (`getPluginService('nombre')`) |
| `macros` / `macroDefs` | Macros del panel de control |
| `rules` / `guide` | Texto que se añade a las reglas y a la guía de onboarding |
| (en `index.ts`) | Registro de ejecutores en los subjefes (`registerExecutor`) |

## Convenciones

- Nada del núcleo debe mencionar personas, empresas, bancos, RUC ni rutas de una PC. Los ejemplos usan nombres neutros (`Hyperion Work Agent`, `vendor_cancellation`).
- Las conexiones (Odoo, correo, etc.) salen de la bóveda de credenciales o de variables de entorno (`ODOO_URL`, `ODOO_DB`, `ODOO_USERNAME`, `ODOO_PASSWORD`), nunca del código.
- Las pruebas del paquete privado viven en `tests/personal/` y solo se ejecutan si `src/personal` existe.
- Todo lo que Hyperion aprende o genera en una máquina (perfiles, playbooks, flujos, capturas, bóveda) queda bajo `.hyperion/`, ignorado por Git. `HYPERION_STATE_DIR` lo reubica (las pruebas lo apuntan a una carpeta temporal).

## Herramientas de refactor incluidas

`scripts/refactor/` guarda los scripts (basados en el AST de TypeScript) que separaron manejadores y esquemas por dominio, movieron lo personal y sanearon documentos. Sirven de referencia si hay que repetir la operación.
