# Tutorial: primeros pasos con Hyperion V5

Esta guía te lleva de cero a tener tu primer perfil de Chrome controlado por Hyperion, con capturas reales del panel Mission Control.

---

## 1. Instalar y arrancar

**Windows (recomendado):** doble clic en `START_HYPERION_ADMIN.bat` (o el acceso directo `HYPERION V5 ADMIN.lnk` que ese `.bat` crea en tu escritorio la primera vez). Se eleva solo por UAC, arranca la cascada de puertos y abre el panel en tu navegador.

**Cualquier sistema, vía npm:**
```bash
npx hyperion-v5 --setup   # instala dependencias (Node, Python, ADB, Playwright)
npx hyperion-v5 --ui      # levanta el panel Mission Control
```

Al arrancar, Hyperion escanea el bloque de puertos por defecto (base 9900, 12 superficies) y, si está ocupado, se reubica solo al siguiente bloque libre — nunca asumas que el panel está en 9900 si ya tenías algo corriendo ahí. El puerto real queda escrito en `.hyperion/AI_LIVE_CONNECTION.md` y también se ve en el propio panel, en la sección **PUERTOS**.

## 2. El panel Mission Control

Así se ve recién abierto, con los tres motores (Chrome CDP, Desktop Win32, Android Artemis) en espera:

![Panel Mission Control mostrando las tres tarjetas de superficies: Chrome CDP, Desktop Win32 y Android Artemis, todas en estado standby](images/01-dashboard-overview.jpg)

Arriba a la derecha está el botón **🔴 Cerrar Hyperion** — lo normal es cerrar Hyperion con ese botón, no con Ctrl+C o el Administrador de tareas. Ver la sección [Cerrar Hyperion correctamente](#5-cerrar-hyperion-correctamente) más abajo.

## 3. Crear y abrir tu primer perfil

Hyperion nunca usa tu Chrome personal para automatizar nada — cada tarea tiene su **propio perfil dedicado**, con su propia carpeta de datos y su propio puerto CDP, para que tus sesiones reales nunca se mezclen ni se interrumpan.

En la tarjeta **CHROME CDP (CAPA MANUS V5)**:
1. Escribe un nombre en el campo de texto y pulsa **+ Crear perfil Hyperion**.
2. Una vez creado, selecciónalo en el desplegable y pulsa **Abrir**.

![Tarjeta de Chrome CDP con el perfil "mi-primer-perfil" ya seleccionado en el desplegable, lista para abrir](images/02-abrir-perfil.jpg)

La primera vez que abres un perfil, Chrome tarda unos segundos en arrancar (más si la máquina está cargada). Una vez abierto, el estado pasa de `OFFLINE` a `ONLINE` y aparece el nombre de la pestaña activa.

Ese perfil queda guardado: la próxima vez que lo abras, sigue logueado donde lo dejaste — por eso conviene crear un perfil por tarea (uno para el banco, otro para el correo, otro para pruebas) en vez de reusar uno solo para todo.

## 4. La Capa Manus

En cuanto el perfil abre una página, Hyperion inyecta automáticamente la **Capa Manus**: cada elemento clicable de la página (botones, links, campos) queda marcado con un badge numerado `[1]`, `[2]`, `[3]`... Así, en vez de que la IA tenga que describir coordenadas o selectores CSS, simplemente dice "haz clic en el badge 7" y funciona, sin importar cómo esté construida la página por dentro (incluyendo contenido dentro de iframes).

Si por un momento quieres usar tú mismo la pestaña sin que los badges estorben, el botón **⏸ Pausar Manus** (tanto en el panel como uno flotante en la propia página) oculta los badges sin perder el escaneo — reanudar es instantáneo.

*(Esta sección se completa con una captura en vivo de los badges la próxima vez que la máquina esté menos cargada — ver nota en el Q&A sobre por qué a veces tarda en abrir ventanas nuevas.)*

## 5. Cerrar Hyperion correctamente

Cerrar la ventana de la consola o matar el proceso a la fuerza (Task Manager, `Stop-Process -Force`) **no limpia** lo que Hyperion dejó corriendo por detrás: los puentes de escritorio en Python, el Chrome Virtual headless, sesiones de terminal. Esos procesos se quedan vivos y consumiendo memoria aunque cierres la ventana principal.

El botón **🔴 Cerrar Hyperion** (arriba a la derecha del panel) sí hace un cierre completo: para esos procesos auxiliares uno por uno y luego cierra el servidor. Lo único que **no** toca son tus perfiles de Chrome — esos se quedan abiertos a propósito, porque son sesiones persistentes que quieres conservar.

---

## Siguiente

Con el perfil abierto y la Capa Manus activa, cualquier IA conectada por MCP (Claude Code, Antigravity, Codex...) ya puede usar las herramientas `omni_web`, `omni_shot` y compañía sobre esa pestaña. Ver [`AI_MASTER_PROMPT.md`](../../AI_MASTER_PROMPT.md) para la guía operativa completa, y [`QA.md`](QA.md) para dudas frecuentes.
