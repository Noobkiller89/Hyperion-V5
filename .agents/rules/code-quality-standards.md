# Estándares de Calidad de Código y Arquitectura

## 1. Rigor Absoluto en TypeScript
- Cero tolerancia a errores de compilación (`npx tsc --noEmit` debe retornar código 0).
- Evitar el uso indiscriminado de `any`. Definir siempre interfaces o tipos exportables.
- Exportar interfaces en los módulos correspondientes para facilitar contratos limpios.

## 2. Separación de Responsabilidades (SoC)
- Los controladores (`src/ui/controllers/`) deben ser delgados y delegar la lógica pesada a los servicios o engines core.
- La comunicación entre Node.js y Python o bridges nativos debe estar encapsulada en clases tipo Singleton (`PyAutoGuiEngine`, `DesktopVisionEngine`, `DesktopBridgeClient`).

## 3. Manejo Resiliente de Subprocesos y Timeouts
- En Windows, los subprocesos de Python o PowerShell pueden experimentar latencia variable.
- Configurar siempre timeouts explícitos en llamadas `exec` y en tests (`testTimeout: 20000`).
- No bloquear llamadas síncronas sin salvaguardas de timeout y fallback.
