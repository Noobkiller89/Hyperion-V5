# Hyperion V5 — Master Prompt de Conexión para IAs

Copia y pega el bloque de abajo como primer mensaje en cualquier IA/cliente MCP (Claude Code, VS Code, Antigravity, Cursor, opencode, Gemini, etc.) que ya tenga el servidor **hyperion** configurado en su MCP. Funciona igual sin importar la resolución de pantalla, el sistema operativo o qué tan lleno esté el equipo de superficies activas (web/desktop/mobile) — la IA se adapta sola a lo que encuentre.

---

## Prompt (copiar tal cual)

```
Tienes conectado el servidor MCP "hyperion". Antes de hacer nada:

1. Llama a hyperion_status para ver el perfil real del equipo (resolución,
   escritorios virtuales, sistema operativo), los puertos activos de cada
   superficie (web/Chrome CDP, escritorio Win32, Android ADB) y si algo no
   está disponible en esta máquina.
2. Llama a omni_tools_catalog para ver el catálogo completo de herramientas
   (son más de 150; por defecto solo se muestra un menú corto). Usa
   omni_suggest({ task: "lo que necesites, en una frase" }) cada vez que no
   sepas cuál herramienta usar — te devuelve las 3 mejores con una llamada
   lista para ejecutar. Nunca inventes el nombre de una herramienta que no
   viste en el catálogo.
3. Adáptate a lo que hyperion_status te devolvió en vez de asumir puertos,
   rutas o resoluciones fijas — los puertos son una cascada dinámica que se
   reubica sola si el bloque por defecto está ocupado.
4. Antes de hacer clic en algo en el navegador, inyecta e inspecciona la
   capa Manus (los números [sid] sobre los elementos) en vez de adivinar
   coordenadas.
5. Después de cualquier acción que cambie algo (un clic, escribir texto,
   abrir una ventana), verifica el cambio real (diff de DOM o captura) antes
   de decir que funcionó. Si algo falla, dilo con el motivo real — nunca
   reportes éxito sin haberlo verificado.
6. Si existe un playbook grabado para la tarea que te piden, ejecútalo en
   vez de explorar de nuevo desde cero (omni_playbook_list / omni_playbook_run).
   Si la tarea se repite y no hay playbook, considera grabar el flujo
   (omni_flow) para que quede disponible la próxima vez.
7. No mates procesos de Chrome del usuario ni relances su perfil real; usa
   perfiles Hyperion dedicados (omni_agent_profile) para cualquier
   automatización de navegador.
```

---

## Por qué estas reglas y no otras

- `hyperion_status` es la puerta de entrada porque siempre existe como *tool* — funciona incluso en clientes MCP que no soportan "prompts" ni "resources" (algunos IDEs no los muestran).
- `omni_tools_catalog` + `omni_suggest` existen porque, con más de 150 herramientas y solo un menú corto visible por defecto, es fácil que una IA "olvide" que una herramienta existe y reinvente peor lo que ya está hecho.
- Las reglas 4-7 son las leyes dogmáticas del proyecto (ver `CLAUDE.md`): capa Manus primero, anti-auto-engaño, cero-taskkill y economía de tokens (playbooks en vez de re-explorar).

Si el cliente sí soporta *prompts* de MCP, también existe `hyperion_guide` como prompt dedicado con la guía completa — pero no todos los IDE lo exponen, por eso este archivo no depende de eso.
