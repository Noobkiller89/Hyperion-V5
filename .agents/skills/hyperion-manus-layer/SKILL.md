---
name: hyperion-manus-layer
description: Inyectar y operar la Capa Manus V5 en Chrome CDP, consultar badges numéricos [sid], ejecutar clics biomecánicos en elementos del DOM y verificar la mutación real de la interfaz con el pipeline Anti-Autoengaño. Usar en cualquier interacción web o navegación asistida.
---

# Hyperion Manus Layer V5 — Master Runbook

Este runbook gobierna la interacción visual directa en el navegador mediante el overlay Manus de Hyperion V5.

## 1. La Ley Inviolable de la Capa Manus

- **Nunca ejecutar un clic, tipeo o scroll a ciegas**:
  Antes de cualquier acción en el navegador, debe inyectarse o verificarse la capa activa mediante `overlay_inject` o evaluando `window.__HY_MANUS_SINGLETON`.
- La capa asigna identificadores numéricos `[sid]` flotantes a cada elemento interactivo con un código de colores semántico:
  - Botones de acción / submit: Rosa Neón (`#FF3366`)
  - Inputs y textareas: Cian (`#33CCFF`)
  - Checkboxes y toggles: Verde (`#33FF66`)
  - Enlaces: Amarillo (`#FFCC00`)
  - Dropdowns / select: Púrpura (`#CC33FF`)

## 2. Flujo de Ejecución de Clic y Verificación

1. **Obtener Badges Activos**:
   Llamar a `overlay_get` para listar los elementos visibles con sus rectángulos físicos y textos accesibles.
2. **Despachar Clic Biomecánico**:
   Llamar a `overlay_click(sid)` o `cdp_click_biomechanical(x, y)`.
   - El sistema ejecuta la secuencia en 3 fases: `mouseMoved` con curva de aproximación, `mousePressed` y `mouseReleased` con jitter estocástico de 20-50ms.
3. **Validación Anti-Autoengaño**:
   - El pipeline `AntiSelfDeception` captura el frame previo y posterior (tras 400-800ms de espera adaptativa).
   - Comprueba la mutación del árbol DOM (aparición de modales, toasts, cambio de URLs o clases).
   - Si no hubo cambio visual o estructural, se activa el fallback a coordenadas directas o reintento asistido.

## 3. Manejo de Subida de Archivos Sin Ventanas Modales

- **Regla Zero-Popup**:
  - Para subir comprobantes, PDFs o imágenes, utilizar `uploadFileZeroPopup(selector, filePaths)` de `BrowserMediaTools`.
  - El sistema activa `Page.setInterceptFileChooserDialog` y despacha los archivos directamente vía `DOM.setFileInputFiles` sin congelar el hilo del navegador con ventanas del explorador de Windows.
