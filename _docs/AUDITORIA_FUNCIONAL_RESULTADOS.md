# Auditoría funcional y de buenas prácticas: resultados

Alcance: todas las herramientas MCP (156), la interfaz Mission Control (94 controles) y la estructura del código. Se probó **de verdad**: un cliente MCP real por stdio (`scripts/audit/run_audit.mjs`), Chrome real con perfiles propios, ventanas reales de Windows y una página local de prueba. Plan: `_docs/PLAN_AUDITORIA_FUNCIONAL.md`.

## Resultado final

| Área | Resultado |
|---|---|
| Herramientas (arnés MCP, fases A–F) | **178 PASAN, 0 FALLAN, 105 omitidas** (efecto externo o destructivo, ver más abajo) |
| Interfaz Mission Control | 94 controles en todas las pestañas, los modales de código y diff y el diálogo de crear perfil: **89 pasan, 0 fallan**, 5 sin pulsar por ser destructivos; 0 peticiones fallidas al cargar |
| Pruebas `vitest` (con paquete privado) | **287 de 287** |
| Pruebas `vitest` (clon público, sin paquete privado) | **234 pasan, 0 fallan**, 9 omitidas por entorno (Python de escritorio, repositorio git) |
| `tsc --noEmit` | 0 errores, también en el clon público |
| Archivos de código de más de 600 líneas | **0** (antes: `index.ts` 1.586 y `McpToolRegistry.ts` 1.667) |
| Datos personales en el árbol público | 0 (nombres, empresas, bancos, RUC, rutas, correos) |

## Fallos reales encontrados y corregidos

**Funcionalidad**
- Búsqueda en Outlook: nunca había funcionado (Python en una línea) y devolvía vacío en silencio. Ahora ejecuta el script desde archivo y falla con mensaje claro.
- Visión web antigua: el script del navegador tenía sintaxis de TypeScript, fallaba siempre y devolvía «0 elementos».
- Los submenús (tier 2) quedaron inalcanzables tras dividir los despachadores; restaurados.
- `omni_windows_list` devolvía vacío cuando el puente de escritorio estaba caído; ahora lo arranca a demanda y, si no puede, avisa.
- `omni_history_list` sin `source` no listaba nada; ahora recorre todas las fuentes.
- `code_write_file` sobrescribía sin avisar; ahora exige `overwrite:true`.
- Bóveda: fallaba al guardar en una categoría nueva.
- `omni_terminal_write` y `omni_visual_diff` estaban en el catálogo sin implementar: ahora existen y tienen prueba (hash perceptual).
- Odoo: la conexión estaba escrita en el código; ahora sale de la bóveda de credenciales o de `ODOO_*`.
- `desktop_screenshot_fast` devolvía ~850.000 caracteres en base64; ahora devuelve un JPEG liviano (~200 tokens).
- Un PyAutoGUI sin Python instalado colgaba a quien lo llamara; ahora falla al instante con instrucciones.
- Perfiles Hyperion: `close` y `delete` no funcionaban entre procesos; el borrado reintenta mientras Chrome suelta los archivos.
- `omni_web`: los campos de texto no se podían nombrar (ahora se nombran por etiqueta), los cambios en texto no interactivo pasaban desapercibidos, y cada acción tardaba ~6 s por un Chrome limitado en segundo plano (ahora ~0,9 s).

**Robustez y recursos**
- El servidor dejaba procesos `python.exe` huérfanos en cada ejecución (llegaron a 20). Ahora detiene los que inició.
- El panel tardaba ~5 s en abrir por escaneos de procesos bloqueantes; ahora son asíncronos.
- ADB sin dispositivo lanzaba un proceso y un aviso por fotograma; ahora falla rápido y recuerda el estado.
- Las pruebas escribían en la carpeta real del usuario e inflaban las métricas de ahorro de tokens (3,18 M con 0 ejecuciones); ahora usan una carpeta temporal y las métricas son reales.
- Las pruebas dejaban Chromes headless abiertos; la suite los cierra (con cierre normal) al terminar.
- Seguridad al teclear: `desktop_keyboard_type` acepta `hwnd` y no escribe si no logra enfocar esa ventana.
- El panel ya no abre el navegador por defecto en cada arranque (`HYPERION_NO_OPEN=1` o `--no-open`).

**Compatibilidad con clientes MCP**
- Esquemas portables para clientes estrictos (Gemini/Antigravity): sin tipos en arreglo, sin objetos vacíos, validados automáticamente sobre los 156 esquemas.
- Se exponen 24 herramientas por defecto (límite típico de los clientes: 40–128); el resto se descubre con `omni_suggest` / `omni_tools_catalog`.
- Argumentos obligatorios validados en un solo sitio con mensajes claros.

## Estructura (buenas prácticas)

- `src/index.ts`: 1.586 → 310 líneas. `McpToolRegistry.ts`: 1.667 → 25.
- Manejadores en `src/mcp/handlers/<dominio>.ts`, esquemas en `src/mcp/definitions/<dominio>.ts`, textos de guía y reglas en `src/mcp/prompts/`.
- Núcleo público + paquete privado por plugins (`_docs/PLUGINS.md`); la separación se puede comprobar con `node scripts/audit/check_public_clone.mjs`.
- `playbook-studio.js` se dividió (626 → 441 líneas) en módulos de código y diff. Ningún archivo de la interfaz pasa de 500 líneas.
- Bloques `catch {}` vacíos: se revisaron los que participan en decisiones (enrutador, orquestador, OTP) y ahora registran el error; el resto son limpiezas o lecturas opcionales sin efecto sobre el resultado.
- El botón «Inyectar Capa Manus» fallaba en silencio cuando no había Chrome conectado; ahora explica qué falta.

## Lo que NO se ejecutó y necesita tu permiso (105 herramientas omitidas)

No se llamaron con datos reales porque tienen efecto externo o irreversible; se verificó su esquema y su descripción.
- Enviar o publicar: correo (Gmail, Outlook), WhatsApp, redes sociales, Gemini.
- Odoo: conciliar facturas. Git: `git_ops` (push).
- Procesos y ventanas: `desktop_admin_terminal_exec`, `omni_terminal_kill`, cerrar ventanas ajenas, `omni_janitor_run`.
- Juegos y parches a binarios (paquete privado).
- Todo lo de Android/ADB (`mobile_*`): queda para probar con un dispositivo conectado.

## Notas honestas

- La primera navegación a una página web en un perfil recién creado tarda ~6 s en esta PC; las siguientes, ~1 s.
- Con la máquina muy cargada, algunas fases del arnés dieron tiempos de espera transitorios y pasaron al repetirlas; los fallos que se repitieron se corrigieron.
- La primera carga de página de un perfil nuevo podía pasar de 15 s y fallar; ahora se calienta al abrir el perfil y las cargas admiten hasta 60 s.

## Cómo repetirlo

```
npm run build
node scripts/audit/run_audit.mjs A     # y B, C, D, E, F
node scripts/audit/ui_audit.mjs <puerto-del-panel>
node scripts/audit/practices.mjs
node scripts/audit/check_public_clone.mjs
```
