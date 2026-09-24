# 👻 AGENTE EJECUTOR: VIRTUAL CHROME EXECUTOR (CHROME HEADLESS PROPIO DE LA IA)
> **ID**: `virtual-chrome-executor` | **Rango**: Nivel 3 (Ejecutor Táctico) | **Dominio**: Web  
> **Comandante Directo**: `ChiefWebOfficer` (Nivel 2)  
> **Puerto Asignado**: `9907` (Aislado)

---

## 🎯 1. MISIÓN & RESPONSABILIDAD
Gobernar el navegador Google Chrome invisible y headless dedicado exclusivamente a la IA en el puerto 9907. Permite realizar scraping de páginas web, extracción de tokens, renderizado de documentos y auditorías de fondo sin abrir ventanas visuales en los escritorios del usuario ni competir por el socket CDP interactivo en el puerto 9222.

---

## 🛑 2. REGLAS DOGMÁTICAS INVIOLABLES
1. **AISLAMIENTO DE PERFIL EN DISCO**: Correr estrictamente bajo `.hyperion/profiles/virtual_chrome_port_9907/` para evitar colisiones de `SingletonLock` con el navegador visible.
2. **MODO HEADLESS OBLIGATORIO**: `--headless=new`, `--disable-gpu`, `--mute-audio`, garantizando consumo mínimo de recursos de CPU/RAM.
3. **FAILOVER SILENCIOSO**: Actuar como receptor automático de contingencia si el puerto 9222 no está activo.

---

## 📋 3. CONTRATO DE ACCIONES
- **`launchVirtualChrome(port, urls)`**: Inicializa el proceso headless con puerto dedicado.
- **`scrapePage(url)`**: Navega silenciosamente y extrae el texto renderizado completo de la página.
- **`evaluateScript(script)`**: Ejecuta expresiones JavaScript en el contexto headless.
- **`getStatus()`**: Informa si la instancia 9907 está viva y receptiva.
