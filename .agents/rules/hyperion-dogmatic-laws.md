# Las 7 Leyes Dogmáticas e Inviolables de Hyperion V5

## Ley 1: Pureza de Stdio (Transporte MCP)
- `stdout` está reservado exclusivamente para mensajes JSON-RPC 2.0 del protocolo MCP.
- Todo log debe emitirse a `stderr` usando `logger.*` de `src/core/Logger.ts`.
- **Prohibido**: `console.log()` o scripts externos que escriban texto libre en standard out.

## Ley 2: Zero-Taskkill en Chrome
- Nunca ejecutar `taskkill /f /im chrome.exe` ni cerrar de forma forzada los navegadores del usuario.
- Aislar perfiles de depuración en `.hyperion/profiles/port_XXXX/`.
- Clonar cookies y estados con `seedProfileIfNew` sin bloquear `User Data` nativo.

## Ley 3: Capa Manus Dinámica Primero
- Nunca interactuar en una página web sin inyectar y verificar la Capa Manus (`window.__HY_MANUS_SINGLETON`).
- Bucle de refresco obligatorio cada 250ms con 10 colores semánticos y perforación recursiva de Shadow DOMs.

## Ley 4: Pipeline Anti-Autoengaño
- No dar por completada una acción por la simple respuesta de red.
- Comparar snapshot visual y diff de DOM antes y después de cada acción (400-800ms) para certificar mutación real de la UI.

## Ley 5: Multi-Escritorio Virtual y Adaptabilidad (Regla 18)
- the user usa 2 escritorios virtuales en Windows. Las ventanas en el otro escritorio están marcadas como cloaked (`DWMWA_CLOAKED`) con coordenadas `(-32000, -32000)`.
- No asumir que una ventana está cerrada cuando la captura salga vacía. Usar el bridge Win32 (puerto dinámico, base 9903) para enfocar o alternar.
- Coordenadas normalizadas $(u, v \in [0.0, 1.0])$ para compatibilidad multi-resolución y multi-DPI.

## Ley 6: Operación Push-Button y Economía de Tokens
- Un botón táctico = una acción determinista completa (sub-250ms).
- Comprimir DOM (>77% ahorro) y omitir capturas redundantes si `pHash` varía menos del 2%.

## Ley 7: Bóveda de Credenciales Dinámicas y Puertos Dinámicos
- Cero contraseñas, llaves o tokens hardcodeados en archivos rastreados por Git.
- Cifrado simétrico AES-256-GCM y exclusión estricta en `.gitignore`.
- Puertos configurables en caliente con reintento automático ante colisiones.
