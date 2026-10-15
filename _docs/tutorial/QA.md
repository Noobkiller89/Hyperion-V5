# Preguntas frecuentes

## Arranque y puertos

### ¿Por qué el panel a veces abre en un puerto distinto a 9900?
Porque 9900 (o el bloque completo de 12 puertos que le sigue) ya estaba ocupado por otra instancia de Hyperion o por otro programa. La cascada de puertos se reubica sola al siguiente bloque libre — nunca hace falta liberar el puerto a mano ni configurarlo. El puerto real de la ejecución actual siempre está en `.hyperion/AI_LIVE_CONNECTION.md` y en el bloque `PUERTOS (auto)` de `AI_MASTER_PROMPT.md` (ese archivo se reescribe solo en cada arranque del `.bat`, con timestamp solo si los puertos realmente cambiaron).

### ¿Qué son las 12 "superficies" de puertos que se ven en el panel?
Cada una es un servicio real y separado, no solo una etiqueta: `mission_control` (el panel web), `backend_core`, `master_orchestrator`, `desktop_bridge` (puente Win32 de tu escritorio real), `desktop_bridge_virtual` (mismo puente pero para el escritorio virtual dedicado a la IA), `chrome_cdp`, `virtual_chrome` (Chrome headless aparte, sandbox de la IA), `terminal_admin`, `cli_bridge`, `android_adb` (proxy), `android_adb_daemon`, `sse` (eventos en tiempo real del panel).

### Arranqué dos veces seguidas y me dio puertos distintos cada vez
Si dejaste una instancia ANTERIOR corriendo (o el `.bat`) sin cerrarla bien, la cascada va a saltar al siguiente bloque de 12 puertos libre en vez de reutilizar el mismo. Eso es correcto — Hyperion nunca reutiliza un bloque de puertos que otra instancia ya tiene en uso — pero significa que esa instancia previa sigue viva consumiendo recursos. Ver la sección de cierre más abajo.

## Cerrar Hyperion

### Cerré la consola/ventana, ¿ya quedó todo cerrado?
No necesariamente. Cerrar la ventana o matar el proceso a la fuerza (Task Manager, `Stop-Process -Force`) no le da tiempo a Hyperion de parar lo que dejó corriendo por detrás: los dos puentes de escritorio en Python (real + virtual), el Chrome Virtual headless, sesiones de terminal interactivas. Esos procesos NO mueren con la ventana principal en Windows (no hay agrupación de procesos automática) y se quedan vivos consumiendo memoria indefinidamente.

### ¿Cuál es la forma correcta de cerrar?
El botón **🔴 Cerrar Hyperion** (arriba a la derecha del panel). Llama a `/api/server/shutdown`, que para uno por uno todos los procesos hijos que Hyperion registró al crearlos, y recién después cierra el servidor. Verificado en vivo: se lanzó una instancia, se le hizo arrancar sus puentes y una sesión de terminal, y al pulsar el botón los tres murieron junto con el servidor.

### El botón de Cerrar Hyperion, ¿también cierra mis perfiles de Chrome?
No, a propósito. Los perfiles de Chrome (tus sesiones logueadas) sobreviven un cierre de Hyperion — esa es la idea de tenerlos en procesos separados y detached: puedes reiniciar Hyperion sin perder ninguna sesión abierta.

### Vi que había muchos procesos de Python todos intentando el mismo puerto
Es un problema real y conocido (no arreglado todavía, ver abajo "Pendiente"): si el puente de escritorio en Python falla en arrancar (por ejemplo porque la máquina está muy cargada y no alcanza a responder a tiempo), Hyperion reintenta cada 20 segundos indefinidamente, sin límite de intentos. Cada reintento fallido deja un proceso zombie más. Con la sesión corriendo muchos minutos, eso se acumula en decenas de procesos — y esos procesos de más son justamente lo que hace que la máquina se sienta cada vez más lenta.

## Perfiles de Chrome

### ¿Por qué cada tarea tiene su propio "perfil" en vez de usar uno solo?
Cada perfil es una carpeta de datos y un puerto CDP completamente aparte — así una sesión bancaria, una de correo y una de pruebas nunca se pisan entre sí, y si algo sale mal en una no afecta a las demás. También significa que tu Chrome personal (el que usas tú a diario) nunca es tocado por la automatización — Hyperion nunca reutiliza ni clona tu perfil "de verdad" para controlarlo directamente.

### Abrir un perfil nuevo está tardando mucho / parece colgado
Internamente Hyperion espera hasta 30 segundos antes de darlo por fallido (spawnear Chrome + esperar a que responda su puerto CDP). Si la máquina está muy cargada, puede agotarse ese tiempo sin que Chrome llegue a arrancar del todo — y quedan procesos `chrome.exe` a medias, sin su puerto de depuración nunca respondiendo. Revisa cuántos `chrome.exe`/`python.exe` hay corriendo; sesiones viejas sin cerrar correctamente son la causa más común.

### Cada vez que abro un perfil, Google me pide "verificar que soy yo" aunque ya había iniciado sesión ahí
Esto es Google detectando que el navegador está siendo controlado por automatización (vía Chrome DevTools Protocol, que marca `navigator.webdriver` en la página) y tratándolo como señal de riesgo de toma de cuenta — es su sistema de seguridad haciendo su trabajo, no un bug de Hyperion. **No hay arreglo de nuestro lado**: ocultar esa señal sería evadir deliberadamente el sistema de detección de fraude de Google, y eso no se va a implementar aunque la cuenta sea tuya y el navegador sea tuyo. La única alternativa real es volver a verificar cuando lo pida.

### Un perfil quedó "abierto" según el panel pero no veo la ventana
Puede estar en otro escritorio virtual de Windows, o simplemente detrás de otras ventanas — Hyperion nunca minimiza ni oculta ventanas por su cuenta. El botón **⚡ Traer al frente** (en la tarjeta de Desktop Win32) trae al frente cualquier ventana, incluida una en otro escritorio virtual.

## La Capa Manus

### ¿Qué son los números `[1] [2] [3]` que aparecen sobre la página?
Cada uno marca un elemento con el que se puede interactuar (botón, link, campo de texto...) detectado automáticamente en la página, incluyendo dentro de iframes y Shadow DOM. Así, en vez de que la IA tenga que describir coordenadas o selectores CSS frágiles, simplemente dice "haz clic en el badge 7" y funciona sin importar cómo esté construida la página por dentro.

### Quiero usar la pestaña yo mismo sin que los badges estorben
El botón **⏸ Pausar Manus** — hay uno en el panel y otro flotante inyectado directamente en la propia página (esquina inferior derecha) — oculta los badges y detiene el escaneo sin perder el estado. Reanudar es instantáneo: no vuelve a escanear todo desde cero, solo reaparecen los badges que ya tenía.

### Cambié de pestaña a mano (no desde el panel) y el visor del panel no se actualizaba
Esto era un bug real, corregido: el panel se quedaba pegado a la pestaña a la que se conectó por primera vez. Ahora, antes de cada captura, Hyperion revisa cuál pestaña está realmente al frente (usando el propio orden de `/json/list` de Chrome, que pone la pestaña activada más reciente primero) y se re-adjunta si cambió — sin importar si el cambio lo hizo Hyperion o tú a mano.

### En páginas con menús que cargan lento (ej. un panel empresarial dentro de un iframe), algunos elementos no salen marcados
También era un bug real: el contenido de iframes solo se escaneaba una vez, al momento de inyectar la Capa Manus. Si ese contenido tardaba en cargar (común en aplicaciones empresariales pesadas), quedaba sin marcar para siempre. Ahora hay un refresco periódico (cada 2.5s) específico para contenido de iframes, igual que la página principal ya se re-escaneaba sola cada segundo.

## Imprimir / generar PDF

### Imprimí un comprobante y salió cortado, o con el menú de al lado incluido
La herramienta `print_pdf` (parte de `omni_web`) nunca abre el diálogo nativo de impresión de Windows — usa `Page.printToPDF` directamente. Además oculta automáticamente cualquier elemento de la página que sea de posición `fixed` o `sticky` (menús laterales, cabeceras, widgets de chat flotantes) antes de generar el PDF, así que esto no debería volver a pasar en ningún sitio, no solo el que lo disparó. Si un sitio tiene el contenido real en un elemento fijo (poco común), se puede desactivar ese comportamiento con `auto_hide_fixed:false`.

### ¿Por qué no simplemente hacer clic en el botón "Imprimir" de la página?
Porque el botón real de "Imprimir" casi siempre llama a `window.print()`, que abre el diálogo nativo de impresión de Windows — y ese diálogo es una ventana del sistema operativo, no parte de la página web, así que ninguna automatización basada en el navegador puede verlo ni controlarlo. `print_pdf` evita el problema de raíz: intercepta esa llamada y genera el PDF directamente vía el protocolo de depuración de Chrome, sin que el diálogo llegue a existir.

## Arquitectura / multi-proyecto

### ¿Puedo usar Hyperion desde un proyecto que no es este repo?
Sí. El servidor MCP de Hyperion no depende de en qué carpeta esté trabajando el agente — cualquier IDE o CLI (incluyendo uno en un proyecto totalmente distinto) puede registrarlo apuntando a la ruta donde está instalado, exactamente como conectar cualquier otro servidor MCP. Ver la sección ["Usar Hyperion desde otro proyecto"](../../README.md#usar-hyperion-desde-otro-proyecto) del README.

### Si dos proyectos distintos usan Hyperion al mismo tiempo, ¿se pisan?
Los puertos y el estado de conexión viven en el proceso de Hyperion (uno solo, donde sea que esté corriendo) — así que dos agentes de proyectos distintos conectándose a la MISMA instancia comparten esos recursos (perfiles de Chrome, playbooks aprendidos) tal como lo harían dos sesiones dentro del mismo proyecto. Lo que debe vivir en cada proyecto por separado son los skills/instrucciones específicas de ESE trabajo (credenciales, selectores de un sitio en particular) — nunca deben copiarse dentro del repo público de Hyperion.

### ¿Qué pasa con los flujos/playbooks que graba una IA — los puede usar otra IA distinta?
Sí. Lo que una IA aprende (un flujo grabado, un botón táctico en `.hyperion/learned_skills/playbooks/`) queda disponible para cualquier otra sesión que se conecte al mismo servidor Hyperion, sin tener que reaprenderlo desde cero — sea Claude Code, Antigravity o Codex quien lo use después.

## Pendiente / limitaciones conocidas

- El reintento indefinido de los puentes de escritorio (ver arriba, "vi muchos procesos de Python") no tiene todavía un límite de intentos — queda pendiente ponerle un tope.
- No hay forma de grabar video de demostración desde Hyperion ni desde esta documentación — solo capturas estáticas y texto.
