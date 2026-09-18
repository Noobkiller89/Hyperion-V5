<#
.SYNOPSIS
    Escanea en 1 segundo los puertos clave de Hyperion V5 y muestra el estado y PID.
#>
$portsToCheck = @(9222, 9223, 9224, 9225, 9000, 9001, 5037, 9100, 9300)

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
                { $_ -ge 9000 -and $_ -le 9005 } { "Win32 Bridge" }
                5037                             { "Android ADB" }
                9100                             { "Mission Control" }
                9300                             { "SSE MCP" }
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
                { $_ -ge 9000 -and $_ -le 9005 } { "Win32 Bridge" }
                5037                             { "Android ADB" }
                9100                             { "Mission Control" }
                9300                             { "SSE MCP" }
                default                          { "Auxiliar" }
            }
        }
    }
}

$results | Format-Table -AutoSize
