# ==============================================================================
# 🌌 manage_ports.ps1 - Administrador Maestro de Puertos Hyperion V5
# ==============================================================================
param (
    [string]$Action = "status",
    [int]$BasePort = 9900,
    [int]$TargetPort = 0,
    [string]$Surface = "",
    [int]$ManualPort = 0
)

$projectDir = (Get-Item $PSScriptRoot).Parent.Parent.FullName
$configPath = Join-Path $projectDir "configs\omni.config.json"
$statePath = Join-Path $projectDir ".hyperion\ports_state.json"

function Get-HyperionConfig {
    if (Test-Path $configPath) {
        try {
            return Get-Content $configPath -Raw | ConvertFrom-Json
        } catch {
            return $null
        }
    }
    return $null
}

function Set-HyperionConfig ($cfg) {
    try {
        $json = $cfg | ConvertTo-Json -Depth 5
        Set-Content -Path $configPath -Value $json -Encoding UTF8
        if (-not (Test-Path (Split-Path $statePath))) {
            New-Item -ItemType Directory -Path (Split-Path $statePath) -Force | Out-Null
        }
        Set-Content -Path $statePath -Value $json -Encoding UTF8
        Write-Host "[CONFIG] Configuracion de puertos guardada exitosamente." -ForegroundColor Green
    } catch {
        Write-Error "[CONFIG] Error al guardar configuracion: $($_.Exception.Message)"
    }
}

$surfaceOrder = @(
    "mission_control",
    "backend_core",
    "master_orchestrator",
    "desktop_bridge",
    "terminal_admin",
    "chrome_cdp",
    "android_adb",
    "virtual_chrome",
    "sse"
)

$surfaceLabels = @{
    "mission_control"     = "Mission Control UI"
    "backend_core"        = "Backend Core API"
    "master_orchestrator" = "Master Orchestrator"
    "desktop_bridge"      = "Desktop Superbridge"
    "terminal_admin"      = "Terminal Worker"
    "chrome_cdp"          = "Chrome CDP Primary"
    "android_adb"         = "Android ADB Proxy"
    "virtual_chrome"      = "Virtual Chrome AI"
    "sse"                 = "Agent Event SSE"
}

function Get-PortMap {
    $cfg = Get-HyperionConfig
    $map = [ordered]@{}
    $mode = "cascade"
    $base = 9900

    if ($null -ne $cfg) {
        if ($cfg.port_mode) { $mode = $cfg.port_mode }
        if ($cfg.cascade_base_port) { $base = [int]$cfg.cascade_base_port }
    }

    $idx = 0
    foreach ($s in $surfaceOrder) {
        if ($mode -eq "manual" -and ($null -ne $cfg) -and $cfg.manual_ports -and $cfg.manual_ports.$s) {
            $map[$s] = [int]$cfg.manual_ports.$s
        } else {
            $map[$s] = $base + $idx
        }
        $idx++
    }

    return @{
        Mode = $mode
        BasePort = $base
        Map = $map
    }
}

# ------------------------------------------------------------------------------
# ACTION: STATUS
# ------------------------------------------------------------------------------
if ($Action -eq "status") {
    $portInfo = Get-PortMap
    Write-Host ""
    Write-Host "==========================================================================================" -ForegroundColor Cyan
    Write-Host "   🌌 ESTADO EN VIVO DE LA POWER-GRID DE PUERTOS HYPERION V5" -ForegroundColor White
    Write-Host "   Modo Actual: $($portInfo.Mode.ToUpper()) | Base Cascada: $($portInfo.BasePort)" -ForegroundColor Yellow
    Write-Host "==========================================================================================" -ForegroundColor Cyan
    Write-Host ("{0,-20} | {1,-20} | {2,-6} | {3,-10} | {4,-7} | {5,-18}" -f "SUPERFICIE", "DESCRIPCION", "PUERTO", "ESTADO", "PID", "PROCESO") -ForegroundColor DarkGray
    Write-Host ("-" * 90) -ForegroundColor DarkGray

    foreach ($s in $surfaceOrder) {
        $port = $portInfo.Map[$s]
        $label = $surfaceLabels[$s]
        $conn = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1

        if ($conn) {
            $pidVal = $conn.OwningProcess
            $procName = "Desconocido"
            try {
                $proc = Get-Process -Id $pidVal -ErrorAction SilentlyContinue
                if ($proc) { $procName = $proc.ProcessName }
            } catch {}

            $statusText = "OCUPADO"
            Write-Host ("{0,-20} | {1,-20} | {2,-6} | " -f $s, $label, $port) -NoNewline
            Write-Host ("{0,-10}" -f $statusText) -ForegroundColor Red -NoNewline
            Write-Host (" | {0,-7} | {1,-18}" -f $pidVal, $procName) -ForegroundColor Yellow
        } else {
            $statusText = "LIBRE"
            Write-Host ("{0,-20} | {1,-20} | {2,-6} | " -f $s, $label, $port) -NoNewline
            Write-Host ("{0,-10}" -f $statusText) -ForegroundColor Green -NoNewline
            Write-Host (" | {0,-7} | {1,-18}" -f "-", "-") -ForegroundColor DarkGray
        }
    }
    Write-Host "==========================================================================================" -ForegroundColor Cyan
    Write-Host ""
}

# ------------------------------------------------------------------------------
# ACTION: SET-CASCADE
# ------------------------------------------------------------------------------
elseif ($Action -eq "set-cascade") {
    $cfg = Get-HyperionConfig
    if ($null -eq $cfg) {
        $cfg = [PSCustomObject]@{
            port_mode = "cascade"
            cascade_base_port = $BasePort
            manual_ports = [PSCustomObject]@{}
        }
    } else {
        $cfg.port_mode = "cascade"
        $cfg.cascade_base_port = $BasePort
    }
    Set-HyperionConfig $cfg
    Write-Host "[OK] Modo cambiado a CASCADA con puerto base: $BasePort (Puertos $BasePort..$($BasePort + 8))" -ForegroundColor Green
}

# ------------------------------------------------------------------------------
# ACTION: SET-MANUAL
# ------------------------------------------------------------------------------
elseif ($Action -eq "set-manual") {
    $cfg = Get-HyperionConfig
    if ($null -eq $cfg) {
        $cfg = [PSCustomObject]@{
            port_mode = "manual"
            cascade_base_port = 9900
            manual_ports = [PSCustomObject]@{}
        }
    } else {
        $cfg.port_mode = "manual"
        if (-not $cfg.manual_ports) {
            $cfg | Add-Member -MemberType NoteProperty -Name "manual_ports" -Value ([PSCustomObject]@{})
        }
    }

    if ($Surface -and $ManualPort -gt 0) {
        $cfg.manual_ports | Add-Member -MemberType NoteProperty -Name $Surface -Value $ManualPort -Force
        Write-Host "[OK] Asignado puerto manual $ManualPort para superficie '$Surface'." -ForegroundColor Green
    }
    Set-HyperionConfig $cfg
}

# ------------------------------------------------------------------------------
# ACTION: FREE-PORTS (Kill orphan processes on Hyperion ports, respecting Zero-Taskkill)
# ------------------------------------------------------------------------------
elseif ($Action -eq "free-ports") {
    $portInfo = Get-PortMap
    Write-Host "[FREE-PORTS] Analizando puertos para liberar procesos huerfanos..." -ForegroundColor Cyan
    $freedCount = 0

    foreach ($s in $surfaceOrder) {
        $port = $portInfo.Map[$s]
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue

        foreach ($conn in $connections) {
            $pidVal = $conn.OwningProcess
            if ($pidVal -gt 0 -and $pidVal -ne $PID) {
                try {
                    $proc = Get-Process -Id $pidVal -ErrorAction SilentlyContinue
                    if ($proc) {
                        # Zero-Taskkill rule: DO NOT kill user's personal Chrome session
                        if ($proc.ProcessName -eq "chrome" -and $s -ne "chrome_cdp" -and $s -ne "virtual_chrome") {
                            Write-Warning "[PROTECCION] Saltando proceso Chrome personal (PID $pidVal) bajo Ley Zero-Taskkill."
                            continue
                        }

                        Write-Host "  ↳ Terminando proceso huerfano '$($proc.ProcessName)' (PID $pidVal) en puerto $port..." -ForegroundColor Yellow
                        Stop-Process -Id $pidVal -Force -ErrorAction SilentlyContinue
                        $freedCount++
                    }
                } catch {
                    Write-Warning "No se pudo terminar PID $pidVal : $($_.Exception.Message)"
                }
            }
        }
    }

    Write-Host "[OK] Puertos analizados. Procesos liberados: $freedCount" -ForegroundColor Green
}
