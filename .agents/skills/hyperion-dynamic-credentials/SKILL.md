---
name: hyperion-dynamic-credentials
description: Gestionar de forma segura contraseñas, llaves API y tokens mediante la Bóveda Cifrada AES-256-GCM (DynamicCredentialManager). Usar para registrar credenciales nuevas, consultar secretos en caliente, verificar aislamiento de .gitignore y evitar filtraciones en Git.
---

# Hyperion Dynamic Credentials Vault — Master Runbook

Este runbook instruye al agente sobre la administración de secretos dinámicos en Hyperion V5 sin riesgo de filtraciones en repositorios de Git.

## 1. La Regla Inquebrantable de Cero Hardcoding

- **NUNCA** escribir contraseñas, tokens de sesión o llaves de API en archivos rastreados por Git (como `.ts`, `.js`, `.json`, `.md` o tests).
- Las credenciales privadas del usuario se alojan en:
  - `configs/credentials.local.json`: Archivo local en texto plano, **estrictamente ignorado** en `.gitignore`.
  - `.hyperion/vault/credentials.enc`: Bóveda cifrada simétrica persistente en disco (AES-256-GCM).

## 2. Operaciones con `DynamicCredentialManager`

### Registro o Actualización de una Credencial
1. Mediante herramienta MCP:
   `omni_credential_set({ service: "odoo", key: "password", value: "MiContrasenaSegura!" })`
2. Mediante la API REST de Mission Control:
   `POST http://127.0.0.1:9100/api/credentials/update` con body `{ "service": "...", "key": "...", "value": "..." }`.
3. Desde la interfaz web del Piloto:
   Abrir el modal de Credenciales desde el menú superior del Mission Control HUD.

### Consulta Segura
- `dynamicCredentialManager.get(service, key)`: Retorna el valor en texto plano en memoria para el módulo solicitante (Odoo, Outlook, the company).
- `dynamicCredentialManager.listMasked()`: Retorna la lista de credenciales registradas con sus valores ofuscados (`maskValue`, ej. `Mi****a!`) para presentación segura en logs o dashboards.

## 3. Verificación Preventiva de Aislamiento Git

Antes de realizar cualquier commit o push:
```bash
git check-ignore -v configs/credentials.local.json
# Debe responder: .gitignore:18:configs/credentials.local.json  configs/credentials.local.json
```
Si el comando no retorna la regla de exclusión, abstenerse de hacer commit y corregir `.gitignore` inmediatamente.
