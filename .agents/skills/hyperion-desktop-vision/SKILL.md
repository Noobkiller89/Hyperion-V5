---
name: hyperion-desktop-vision
description: Automatizar el escritorio de Windows a bajo nivel mediante capturas ultrarrápidas MSS, template matching con OpenCV (DesktopVisionEngine), puente Win32 en su puerto dinámico (base 9903), control de ratón/teclado con PyAutoGUI y gestión de ventanas cloaked en multi-escritorio virtual (Regla 18).
---

# Hyperion Desktop Vision & Win32 Bridge — Master Runbook

Este runbook instruye al agente sobre la interacción de hardware y visión por computador en el entorno Windows de Hyperion V5.

## 1. La Regla Dogmática de los 2 Escritorios Virtuales (Regla 18)

- En la estación de trabajo del usuario existen **DOS (2) Escritorios Virtuales**:
  - Escritorio 1: Entorno de accounting / IDE / desarrollo.
  - Escritorio 2: Ventanas productivas de usuario (Google Chrome con POS/WhatsApp, Brave, etc.).
- **Comportamiento Crítico**:
  - Cuando una ventana reside en el otro escritorio, Windows le asigna el flag `DWMWA_CLOAKED` y sus coordenadas retornan en `(-32000, -32000)`.
  - **NUNCA** asumir que una aplicación está cerrada o que la pantalla falló si la captura se visualiza vacía.
  - Usar el puente Win32 en su puerto dinámico (base 9903) (`desktop_bridge_call` con subacción `focus` o `switch_desktop`) para traer la ventana al primer plano de forma no destructiva.

## 2. Visión y Template Matching con OpenCV

- **Captura Rápida en Memoria (<15ms)**:
  `desktopVisionEngine.captureScreenFast()` utiliza la librería MSS en memoria, evitando escribir archivos temporales en disco.
- **Localizar Plantilla Gráfica**:
  `desktopVisionEngine.locateOnScreen(templatePath, confidence)` ejecuta `cv2.matchTemplate` con umbral de correlación normalizada (`TM_CCOEFF_NORMED`) y retorna el centro `(x, y)` del elemento coincidente.
- **Localizar Múltiples Elementos**:
  `desktopVisionEngine.locateAllOnScreen(templatePath, confidence)` aplica supresión de no máximos (NMS) para agrupar clústeres redundantes.
- **Inspección de Color de Píxel**:
  `desktopVisionEngine.getPixelColor(x, y)` obtiene los valores RGB y hexadecimal (`#RRGGBB`) de cualquier coordenada de pantalla.

## 3. Movimientos Suaves y Control Biomecánico

- Todos los desplazamientos de ratón generados por `DesktopBridgeClient` o `PyAutoGuiEngine` emplean curvas de Bézier cúbicas con aceleración humana (*easing* `sin(t * π / 2)`) para no disparar sistemas de detección anti-bot en aplicaciones de escritorio o juegos.
