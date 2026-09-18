<#
.SYNOPSIS
    Lanza una instancia secundaria y aislada de Google Chrome con Remote Debugging (CDP)
    sin tocar ni cerrar la sesión personal de Chrome del usuario (REGLA ZERO-TASKKILL).

.PARAMETER Port
    Puerto dinámico de depuración CDP (por defecto: 9223).
#>
param(
    [int]$Port = 9223
)

$ErrorActionPreference = "Stop"
$profileDir = "c:\Hyperion V5\.hyperion\profiles\port_$Port"

# 1. Crear directorio del perfil si no existe
if (-not (Test-Path $profileDir)) {
    New-Item -ItemType Directory -Path $profileDir -Force | Out-Null
    Write-Host "[HYPERION] Creado directorio de perfil aislado en: $profileDir" -ForegroundColor Cyan
}

# 2. Localizar chrome.exe en Windows
$chromePaths = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)

$chromeExe = $null
foreach ($path in $chromePaths) {
    if (Test-Path $path) {
        $chromeExe = $path
        break
    }
}

if (-not $chromeExe) {
    Write-Error "No se encontró chrome.exe en las rutas estándar del sistema."
    exit 1
}

# 3. Lanzar Chrome de forma desacoplada con flags CDP
$chromeArgs = @(
    "--remote-debugging-port=$Port",
    "--user-data-dir=$profileDir",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-client-side-phishing-detection",
    "--disable-default-apps",
    "--disable-popup-blocking",
    "--enable-automation"
)

Write-Host "[HYPERION] Iniciando Chrome aislado en puerto CDP: $Port" -ForegroundColor Green
Start-Process -FilePath $chromeExe -ArgumentList $chromeArgs

# 4. Esperar a que el socket /json/version esté en escucha
$endpoint = "http://127.0.0.1:$Port/json/version"
$attempts = 0
$connected = $false

while ($attempts -lt 15) {
    Start-Sleep -Milliseconds 300
    try {
        $res = Invoke-RestMethod -Uri $endpoint -TimeoutSec 2 -ErrorAction SilentlyContinue
        if ($res.Browser) {
            $connected = $true
            Write-Host "[HYPERION] ✓ Chrome conectado exitosamente en puerto $Port!" -ForegroundColor Green
            Write-Host "            Navegador: $($res.Browser)" -ForegroundColor Gray
            Write-Host "            WebSocket: $($res.webSocketDebuggerUrl)" -ForegroundColor Gray
            break
        }
    } catch {
        $attempts++
    }
}

if (-not $connected) {
    Write-Warning "[HYPERION] Advertencia: Chrome fue lanzado pero no respondió en $endpoint tras 4.5 segundos."
}
