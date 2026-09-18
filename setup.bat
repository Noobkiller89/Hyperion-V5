@echo off
setlocal EnableDelayedExpansion
title [HYPERION V5] - INSTALADOR MAESTRO DE DEPENDENCIAS
color 0B

echo ===============================================================================
echo            HYPERION V5: OMNI-CONTROL TRINITY ENGINE SETUP
echo    Google Chrome CDP + Windows Desktop Win32 + Android Mobile Google Artemis
echo ===============================================================================
echo.

:: 1. Verificar Node.js
echo [1/5] Verificando Node.js...
where node >nul 2>nul
if errorlevel 1 (
    color 0C
    echo [ERROR] Node.js no esta instalado o no se encuentra en el PATH.
    echo Por favor instala Node.js v20+ desde https://nodejs.org/
    pause
    exit /b 1
)
node -v

:: 2. Instalar dependencias de Node.js
echo.
echo [2/5] Instalando dependencias de Node.js (package.json)...
call npm install
if errorlevel 1 (
    color 0C
    echo [ERROR] Fallo npm install.
    pause
    exit /b 1
)

:: 3. Instalar navegadores de Playwright
echo.
echo [3/5] Instalando navegador Chromium de Playwright...
call npx playwright install chromium
if errorlevel 1 (
    echo [ADVERTENCIA] No se pudo instalar el navegador Playwright automaticamente.
)

:: 4. Verificar Python e instalar requirements
echo.
echo [4/5] Verificando entorno de Python y requirements...
where python >nul 2>nul
if errorlevel 1 (
    color 0E
    echo [ADVERTENCIA] Python no encontrado en el PATH.
    echo Si deseas usar el motor Win32 y Android Artemis, instala Python 3.10-3.14.
) else (
    python -v >nul 2>nul
    echo Instalando librerias de Python (requirements.txt)...
    pip install -r requirements.txt
)

:: 5. Compilar proyecto TypeScript
echo.
echo [5/5] Compilando TypeScript a dist/...
call npm run build
if errorlevel 1 (
    color 0C
    echo [ERROR] Fallo la compilacion de TypeScript.
    pause
    exit /b 1
)

echo.
echo ===============================================================================
echo        INSTALACION COMPLETADA EXITOSAMENTE (HYPERION V5 LISTO)
echo ===============================================================================
echo Para iniciar el servidor MCP:
echo    npm start
echo.
echo Para verificar el estado de todas las dependencias:
echo    npm run doctor
echo ===============================================================================
color 0A
pause
exit /b 0
