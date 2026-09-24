@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title HYPERION V5 - CONSOLA MAESTRA DE ADMINISTRACION (ELEVADO ADMINISTRADOR)

:: ===============================================================================
:: HYPERION V5: EJECUTOR UNIVERSAL Y ADMINISTRADOR DE PUERTOS (ADMINISTRADOR)
:: ===============================================================================

:: 0. Heartbeat de diagnostico incondicional (SIEMPRE se ejecuta, pase lo que pase)
if not exist "%~dp0logs" mkdir "%~dp0logs" >nul 2>&1
echo %date% %time% - BAT INICIADO. Args=[%*] User=%USERNAME% >> "%~dp0logs\bat_heartbeat.log"

:: 1. Verificacion y Auto-Elevacion a Administrador (UAC)
net session >nul 2>&1
echo %date% %time% - net session errorlevel=%errorlevel% >> "%~dp0logs\bat_heartbeat.log"
if %errorlevel% neq 0 (
    echo ===============================================================================
    echo [SOLICITANDO ELEVACION] Se requieren permisos de Administrador para gestionar
    echo la Power-Grid de puertos ^(9900..9908^), firewall de red y el Worker UIPI.
    echo ===============================================================================
    echo %date% %time% - A PUNTO DE LLAMAR POWERSHELL PARA ELEVAR >> "%~dp0logs\bat_heartbeat.log"
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\maintenance\relaunch_elevated.ps1" -TargetPath "%~f0" -TargetArgs "%*" > "%~dp0logs\powershell_call_output.log" 2>&1
    echo %date% %time% - POWERSHELL RETORNO CON ERRORLEVEL=%errorlevel% >> "%~dp0logs\bat_heartbeat.log"
    if errorlevel 1 (
        echo.
        echo ===============================================================================
        echo [ERROR] La elevacion a Administrador fue cancelada o fallo.
        echo Verifica el dialogo de UAC, o haz clic derecho en este archivo y elige
        echo "Ejecutar como administrador" manualmente.
        echo ===============================================================================
        pause
    )
    exit /b
)

:: Cambiar al directorio del proyecto
cd /d "%~dp0"
echo %date% %time% - DESPUES DE CD, CD=%CD% >> "%~dp0logs\bat_heartbeat.log"

:: 1b. Perfil de Chrome elegido para Hyperion (se guarda en .hyperion\chrome_profile.txt)
set "HYP_PROFILE_LABEL=(ultimo usado de Chrome)"
if exist ".hyperion\chrome_profile.txt" (
    set /p HYPERION_CHROME_PROFILE=<".hyperion\chrome_profile.txt"
    set "HYP_PROFILE_LABEL=!HYPERION_CHROME_PROFILE!"
)

:: 2. Optimizacion de Rendimiento Windows Defender (Bypass de Latencia de I/O)
powershell -NoProfile -Command "Add-MpPreference -ExclusionPath '%CD%' -ErrorAction SilentlyContinue" >nul 2>&1
echo %date% %time% - DESPUES DE DEFENDER EXCLUSION >> "%~dp0logs\bat_heartbeat.log"

:: 3. Asegurar que el Acceso Directo Elevado en el Escritorio exista y este activo
if not exist "%USERPROFILE%\Desktop\HYPERION V5 ADMIN.lnk" (
    echo [INFO] Creando acceso directo con permisos de Administrador en el Escritorio...
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\create_desktop_shortcut.ps1" >nul 2>&1
)
echo %date% %time% - DESPUES DE SHORTCUT CHECK >> "%~dp0logs\bat_heartbeat.log"

:: 4. Atajos Directos CLI / Automatizacion IA (Zero-Hang Execution)
if "%~1"=="1" goto START_CASCADE
if "%~1"=="2" goto START_MANUAL
if "%~1"=="3" goto VIEW_PORTS
if "%~1"=="--status" goto VIEW_PORTS
if "%~1"=="4" goto FREE_PORTS
if "%~1"=="--free-ports" goto FREE_PORTS
if "%~1"=="7" goto RUN_SETUP
if "%~1"=="--setup" goto RUN_SETUP
if "%~1"=="9" goto OPEN_UI
if "%~1"=="--ui" goto OPEN_UI
if "%~1"=="--non-interactive" goto START_CASCADE

if not "%~1"=="" (
    echo [INFO] Ejecutando comando directo con privilegios de Administrador: %*
    if exist "dist\index.js" (
        node dist\index.js %*
    ) else (
        npx tsx src\index.ts %*
    )
    exit /b %errorlevel%
)

:: ===============================================================================
:: 5. MENU INTERACTIVO DE ADMINISTRACION DE PUERTOS Y SERVIDOR
:: ===============================================================================
:MAIN_MENU
echo %date% %time% - LLEGO A MAIN_MENU >> "%~dp0logs\bat_heartbeat.log"
cls
echo ===============================================================================
echo   HYPERION V5: CONSOLA MAESTRA DE ADMINISTRACION (ADMIN ELEVADO)
echo   Omni-Control Trinity Engine (Chrome CDP + Win32 + Android Artemis + Swarm)
echo ===============================================================================
echo [ESTADO] Permisos: ADMINISTRADOR (UIPI Bypass Activo)
echo [OPTIMIZACION] Exclusion Windows Defender Activa (Velocidad Maxima)
echo [DIRECTORIO] %CD%
echo ===============================================================================
echo  [1] Iniciar Servidor Completo en MODO CASCADA DINAMICO (9900..9908, auto-detecta libres - Predeterminado)
echo  [2] Iniciar Servidor Completo en MODO MANUAL (Puertos Personalizados Fijos)
echo  [3] Ver Estado en Vivo de la Power-Grid de Puertos (Netstat / PIDs)
echo  [4] Liberar Puertos Ocupados / Matar Procesos Huerfanos (9900..9908)
echo  [5] Cambiar a MODO CASCADA y Definir Puerto Base (ej. 9900)
echo  [6] Configurar Puertos en MODO MANUAL (Chrome, UI, Bridge, ADB)
echo  [7] Ejecutar Auto-Instalador Preflight (Node, Python, ADB, Playwright)
echo  [8] Regenerar Acceso Directo de Administrador en el Escritorio
echo  [9] Abrir Mission Control Web UI en el Navegador (Puerto Real Asignado)
echo  [P] Elegir PERFIL de Chrome para Hyperion (CDP)   Actual: !HYP_PROFILE_LABEL!
echo  [0] Salir
echo ===============================================================================
echo [TEMPORIZADOR] Si no se selecciona ninguna opcion, se iniciara [1] MODO CASCADA DINAMICO en 15 segundos.

choice /c 1234567890P /n /t 15 /d 1 /m "Seleccione una opcion [1-9, 0, P]: "
set CHOICE_RES=%errorlevel%

if "%CHOICE_RES%"=="1" goto START_CASCADE
if "%CHOICE_RES%"=="2" goto START_MANUAL
if "%CHOICE_RES%"=="3" goto VIEW_PORTS
if "%CHOICE_RES%"=="4" goto FREE_PORTS
if "%CHOICE_RES%"=="5" goto SET_CASCADE
if "%CHOICE_RES%"=="6" goto SET_MANUAL
if "%CHOICE_RES%"=="7" goto RUN_SETUP
if "%CHOICE_RES%"=="8" goto REGEN_SHORTCUT
if "%CHOICE_RES%"=="9" goto OPEN_UI
if "%CHOICE_RES%"=="10" goto EXIT_PROMPT
if "%CHOICE_RES%"=="11" goto SELECT_PROFILE

goto MAIN_MENU

:START_CASCADE
cls
if not exist ".hyperion\chrome_profile.txt" (
    echo [PERFIL] Aun no elegiste el perfil de Chrome que Hyperion usara con CDP.
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\select_chrome_profile.ps1"
    if exist ".hyperion\chrome_profile.txt" set /p HYPERION_CHROME_PROFILE=<".hyperion\chrome_profile.txt"
)
if not exist "logs" mkdir "logs"
echo ===============================================================================
echo [INICIANDO] Hyperion V5 en MODO CASCADA DINAMICO (Puertos 9900..9908, auto-detecta libres)...
echo [LOG] Salida tambien se guarda en logs\hyperion_last_run.log para diagnostico.
echo ===============================================================================
if exist "dist\index.js" (
    node dist\index.js --both --cascade 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath 'logs\hyperion_last_run.log'"
) else (
    npx tsx src\index.ts --both --cascade 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath 'logs\hyperion_last_run.log'"
)
echo.
echo [INFO] El servicio se detuvo. Revisa logs\hyperion_last_run.log si algo fallo.
pause
goto MAIN_MENU

:START_MANUAL
cls
if not exist ".hyperion\chrome_profile.txt" (
    echo [PERFIL] Aun no elegiste el perfil de Chrome que Hyperion usara con CDP.
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\select_chrome_profile.ps1"
    if exist ".hyperion\chrome_profile.txt" set /p HYPERION_CHROME_PROFILE=<".hyperion\chrome_profile.txt"
)
if not exist "logs" mkdir "logs"
echo ===============================================================================
echo [INICIANDO] Hyperion V5 en MODO MANUAL (Puertos Personalizados)...
echo [LOG] Salida tambien se guarda en logs\hyperion_last_run.log para diagnostico.
echo ===============================================================================
if exist "dist\index.js" (
    node dist\index.js --both --manual 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath 'logs\hyperion_last_run.log'"
) else (
    npx tsx src\index.ts --both --manual 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath 'logs\hyperion_last_run.log'"
)
echo.
echo [INFO] El servicio se detuvo. Revisa logs\hyperion_last_run.log si algo fallo.
pause
goto MAIN_MENU

:SELECT_PROFILE
cls
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\select_chrome_profile.ps1"
if exist ".hyperion\chrome_profile.txt" (
    set /p HYPERION_CHROME_PROFILE=<".hyperion\chrome_profile.txt"
    set "HYP_PROFILE_LABEL=!HYPERION_CHROME_PROFILE!"
)
echo.
pause
goto MAIN_MENU

:VIEW_PORTS
cls
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\manage_ports.ps1" -Action status
echo Presione cualquier tecla para volver al menu principal...
pause >nul
goto MAIN_MENU

:FREE_PORTS
cls
echo ===============================================================================
echo [LIBERADOR DE PUERTOS] Analizando y liberando procesos huerfanos...
echo Respetando estrictamente la Ley Zero-Taskkill sobre sesiones personales de Chrome.
echo ===============================================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\manage_ports.ps1" -Action free-ports
echo.
echo Presione cualquier tecla para volver al menu principal...
pause >nul
goto MAIN_MENU

:SET_CASCADE
cls
echo ===============================================================================
echo [MODO CASCADA] Definir Puerto Base Contiguo (9 Puertos Consecutivos)
echo ===============================================================================
echo Valor predeterminado: 9900 (Ocupa 9900 a 9908)
set /p BASE="Ingrese el nuevo puerto base de cascada [ej. 9900]: "
if "%BASE%"=="" set BASE=9900
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\manage_ports.ps1" -Action set-cascade -BasePort %BASE%
echo.
pause
goto MAIN_MENU

:SET_MANUAL
cls
echo ===============================================================================
echo [MODO MANUAL] Asignar Puertos Individuales a Superficies
echo ===============================================================================
echo  [1] Chrome CDP Visible (Predeterminado: 9905 o 9222)
echo  [2] Mission Control UI (Predeterminado: 9900)
echo  [3] Win32 Desktop Superbridge (Predeterminado: 9903)
echo  [4] Android ADB Proxy (Predeterminado: 5037)
echo  [0] Volver al Menu Principal
echo ===============================================================================
set /p MAN_OPT="Seleccione superficie a configurar [0-4]: "
if "%MAN_OPT%"=="0" goto MAIN_MENU
if "%MAN_OPT%"=="1" (
    set SURF=chrome_cdp
    set /p MPORT="Ingrese nuevo puerto para Chrome CDP [ej. 9222]: "
)
if "%MAN_OPT%"=="2" (
    set SURF=mission_control
    set /p MPORT="Ingrese nuevo puerto para Mission Control UI [ej. 9100]: "
)
if "%MAN_OPT%"=="3" (
    set SURF=desktop_bridge
    set /p MPORT="Ingrese nuevo puerto para Desktop Bridge [ej. 9003]: "
)
if "%MAN_OPT%"=="4" (
    set SURF=android_adb
    set /p MPORT="Ingrese nuevo puerto para Android ADB [ej. 5037]: "
)
if not "%SURF%"=="" if not "%MPORT%"=="" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\manage_ports.ps1" -Action set-manual -Surface %SURF% -ManualPort %MPORT%
)
echo.
pause
goto MAIN_MENU

:RUN_SETUP
cls
echo ===============================================================================
echo [ASISTENTE PREFLIGHT] Ejecutando Auto-Instalador de Herramientas...
echo ===============================================================================
node bin\hyperion.js --setup
echo.
pause
goto MAIN_MENU

:REGEN_SHORTCUT
cls
echo ===============================================================================
echo [ACCESO DIRECTO] Regenerando 'HYPERION V5 ADMIN.lnk' en el Escritorio...
echo ===============================================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\maintenance\create_desktop_shortcut.ps1"
echo.
pause
goto MAIN_MENU

:OPEN_UI
cls
set MC_PORT=9900
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "try { (Get-Content '.hyperion\ports_state.json' -Raw | ConvertFrom-Json).active_allocations.mission_control } catch { '9900' }"`) do set MC_PORT=%%P
echo [INFO] Abriendo Mission Control Web UI en http://127.0.0.1:%MC_PORT%...
start http://127.0.0.1:%MC_PORT%
goto MAIN_MENU

:EXIT_PROMPT
cls
echo ===============================================================================
echo Saliendo de Hyperion V5 Consola Maestra.
echo ===============================================================================
exit /b 0
