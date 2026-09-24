# Reglas de Seguridad y Bóveda Dinámica de Credenciales

## 1. Aislamiento Estricto de Secretos
- Ningún archivo con nombres como `credentials.local.json`, `*.secret.*`, `*.local.json` o la carpeta `.hyperion/vault/` puede ser añadido a Git.
- Verificar periódicamente con `git check-ignore -v configs/credentials.local.json`.
- En caso de duda, correr `git status --porcelain` y auditar que ningún archivo de configuración privada aparezca para commit.

## 2. Acceso y Uso de DynamicCredentialManager
- Todos los servicios de autenticación (Odoo, Outlook, a vendor, the company Backend) deben consumir credenciales a través de `dynamicCredentialManager.get(service, key)` o `dynamicCredentialManager.resolve(...)`.
- Si una credencial no existe en memoria ni en el archivo local cifrado, el sistema debe solicitarla al usuario o permitir su registro vía REST (`/api/credentials/update`) o MCP (`omni_credential_set`).

## 3. Enmascaramiento Obligatorio en Logs y Telemetría
- Toda contraseña o token sensible debe ser formateada mediante `maskValue()` antes de ser mostrada en logs de stderr o emitida a través del dashboard de Mission Control UI (ej. `Dy****6!`).
