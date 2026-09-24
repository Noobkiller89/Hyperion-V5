<#
.SYNOPSIS
    Escanea en 1 segundo los puertos clave de Hyperion V5 y muestra el estado y PID.
#>
$portsToCheck = @(9222, 9223, 9224, 9225, 9900, 9901, 9902, 9903, 9904, 9905, 9906, 9907, 9908, 5037)

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  HYPERION V5: ESCANEO DE PUERTOS Y PROCESOS ACTIVOS" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$connections = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $portsToCheck -contains $_.LocalPort }

$results = foreach ($port in $portsToCheck) {
    $match = $connections | Where-Object { $_.LocalPort -eq $port } | Select-Object -First 1
    if ($match) {
        $proc = Get-Process -Id $match.OwningProcess -ErrorAction SilentlyContinue
        [PSCustomObject]@{
            Port        = $port
            Status      = "OCUPADO"
            PID         = $match.OwningProcess
            ProcessName = if ($proc) { $proc.ProcessName } else { "N/A" }
            Surface     = switch ($port) {
                { $_ -ge 9222 -and $_ -le 9230 } { "Chrome CDP" }
                { $_ -eq 9900 } { "Mission Control" }
                { $_ -eq 9901 } { "Backend Core API" }
                { $_ -eq 9902 } { "Master Orchestrator" }
                { $_ -eq 9903 } { "Win32 Bridge" }
                { $_ -eq 9904 } { "Terminal Admin" }
                { $_ -eq 9905 } { "Chrome CDP (cascada)" }
                { $_ -eq 9906 } { "Android ADB Proxy" }
                { $_ -eq 9907 } { "Virtual Chrome" }
                { $_ -eq 9908 } { "SSE Stream" }
                default                          { "Auxiliar" }
            }
        }
    } else {
        [PSCustomObject]@{
            Port        = $port
            Status      = "LIBRE"
            PID         = "-"
            ProcessName = "-"
            Surface     = switch ($port) {
                { $_ -ge 9222 -and $_ -le 9230 } { "Chrome CDP" }
                { $_ -eq 9900 } { "Mission Control" }
                { $_ -eq 9901 } { "Backend Core API" }
                { $_ -eq 9902 } { "Master Orchestrator" }
                { $_ -eq 9903 } { "Win32 Bridge" }
                { $_ -eq 9904 } { "Terminal Admin" }
                { $_ -eq 9905 } { "Chrome CDP (cascada)" }
                { $_ -eq 9906 } { "Android ADB Proxy" }
                { $_ -eq 9907 } { "Virtual Chrome" }
                { $_ -eq 9908 } { "SSE Stream" }
                default                          { "Auxiliar" }
            }
        }
    }
}

$results | Format-Table -AutoSize
