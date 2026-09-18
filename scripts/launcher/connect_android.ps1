<#
.SYNOPSIS
    Conecta o empareja un terminal Android por depuración inalámbrica o cable USB.

.PARAMETER Target
    IP y puerto de depuración inalámbrica (ej. 192.168.137.175:38219).
.PARAMETER PairCode
    Código de emparejamiento de 6 dígitos si se requiere pairing.
.PARAMETER PairPort
    Puerto de pairing si difiere del puerto de conexión.
#>
param(
    [string]$Target = "192.168.137.175:38219",
    [string]$PairCode = "",
    [int]$PairPort = 0
)

$adbPath = "C:\Users\contabilidad\AppData\Local\Android\Sdk\platform-tools\adb.exe"
if (-not (Test-Path $adbPath)) {
    $adbPath = "adb"
}

Write-Host "[HYPERION-MOBILE] Iniciando conexión ADB..." -ForegroundColor Cyan

# 1. Asegurar que el servidor ADB esté activo
& $adbPath start-server | Out-Null

# 2. Si se proporcionó código de emparejamiento
if ($PairCode -and $PairPort -gt 0) {
    $ip = $Target.Split(":")[0]
    $pairEndpoint = "$ip`:$PairPort"
    Write-Host "[HYPERION-MOBILE] Emparejando con $pairEndpoint usando código $PairCode..." -ForegroundColor Yellow
    & $adbPath pair $pairEndpoint $PairCode
}

# 3. Conectar al endpoint objetivo
Write-Host "[HYPERION-MOBILE] Conectando a $Target..." -ForegroundColor Green
$connectOutput = & $adbPath connect $Target
Write-Host $connectOutput

# 4. Listar dispositivos conectados
Write-Host "`n[HYPERION-MOBILE] Dispositivos ADB actualmente detectados:" -ForegroundColor Cyan
& $adbPath devices -l
