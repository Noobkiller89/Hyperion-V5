---
name: hyperion-trinity-control
description: Operar, supervisar y orquestar las 3 superficies de Hyperion V5 (Chrome CDP, Desktop Win32 en puerto dinámico, Android Artemis ADB). Usar cuando se requiera verificar estado de superficies, diagnosticar caídas, reconfigurar puertos o alternar de superficie.
---

# Hyperion Trinity Control — Master Runbook

Este runbook instruye al agente sobre cómo supervisar y controlar la Trinidad de Superficies (Web, Desktop, Mobile) en Hyperion V5 sin sobreprocesamiento ni gasto innecesario de tokens.

## 1. Verificación Inicial de Estado (Turno 0)

1. Invocar la herramienta MCP `hyperion_status` para obtener el estado vivo de las 3 superficies:
   - **Web**: Endpoint CDP de Chrome (ej. `127.0.0.1:9222`).
   - **Desktop**: Puente Win32 de bajo nivel (dinámico, ej. `127.0.0.1:9903`).
   - **Mobile**: Servidor ADB y dispositivo objetivo Android (ej. `127.0.0.1:5037`).
2. Si alguna superficie muestra estado `offline` o latencia elevada:
   - Invocar `hyperion_doctor` para auditar dependencias, sockets y procesos.
   - Ejecutar el script sugerido por el doctor en lugar de improvisar comandos en terminal.

## 2. Reconfiguración Dinámica de Puertos

Si el usuario solicita cambiar puertos o se detecta colisión:
1. Usar la herramienta `omni_set_ports`:
   ```json
   {
     "chrome_port": 9223,
     "bridge_port": 9903,
     "android_target": "192.168.137.175:41443",
     "ui_port": 9900
   }
   ```
2. O acceder a la API de Mission Control:
   `POST http://127.0.0.1:9900/api/ports/update` con el payload de puertos deseado.

## 3. Enrutamiento Inteligente de Acciones (`SurfaceRouter`)

Hyperion V5 cuenta con un enrutador omni-superficie (`src/core/SurfaceRouter.ts`) que infiere la superficie adecuada a partir del target:
- Si el target es un número entero (`12`, `"45"`): Se enruta automáticamente a **Chrome CDP** (Badge de Capa Manus).
- Si el target contiene coordenadas (`"500,600"` o `{ x: 500, y: 600 }`): Se enruta a **Desktop Win32** (Bridge o PyAutoGUI).
- Si el target contiene un identificador de Android (`"com.whatsapp:id/send_btn"` o selector UIAutomator): Se enruta a **Android Artemis**.
