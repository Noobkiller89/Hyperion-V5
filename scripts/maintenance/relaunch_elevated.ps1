# ==============================================================================
# relaunch_elevated.ps1 - Relanza un script en una consola cmd.exe elevada (UAC)
# ==============================================================================
# Evita el hack clasico de comillas anidadas en batch (fragil con rutas que
# contienen espacios, como "C:\Hyperion V5\"). Usa -File con argumentos
# nombrados en vez de un bloque -Command con escapes manuales, y siempre
# reporta un exit code claro para que el .bat que lo invoca pueda detectar
# un UAC cancelado/fallido en vez de cerrarse en silencio.
#
# Ademas fuerza la ventana resultante al primer plano: si Windows la crea en
# otro escritorio virtual, SetForegroundWindow provoca el cambio automatico
# de escritorio para seguir el foco, asi la consola nunca queda "invisible".
#
# NOTA: Process.WaitForInputIdle() SIEMPRE lanza excepcion en procesos de
# consola (cmd.exe no tiene message pump de GUI) - confirmado empiricamente.
# No se usa aqui; en su lugar se hace polling simple de MainWindowHandle.
param (
    [Parameter(Mandatory = $true)][string]$TargetPath,
    [string]$TargetArgs = ""
)

$logPath = Join-Path $PSScriptRoot "..\..\logs\relaunch_elevated.log"
function Write-Log($msg) {
    try {
        $logDir = Split-Path $logPath
        if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
        "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff') $msg" | Out-File -FilePath $logPath -Append -Encoding UTF8
    } catch {}
}

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class ForegroundHelper {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int dwProcessId);
}
"@ -ErrorAction SilentlyContinue

Write-Log "=== relaunch_elevated.ps1 invoked. TargetPath=[$TargetPath] TargetArgs=[$TargetArgs] ==="

try {
    $cmdArgs = "/k `"$TargetPath`" $TargetArgs".TrimEnd()
    Write-Log "Constructed cmdArgs=[$cmdArgs]"
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $cmdArgs -Verb RunAs -WindowStyle Normal -PassThru -ErrorAction Stop
    Write-Log "Start-Process succeeded. Elevated PID=$($proc.Id)"

    try {
        [ForegroundHelper]::AllowSetForegroundWindow($proc.Id) | Out-Null
        Write-Log "AllowSetForegroundWindow called for PID=$($proc.Id)"

        $handleFound = $false
        for ($i = 0; $i -lt 25 -and -not $handleFound; $i++) {
            Start-Sleep -Milliseconds 200
            $proc.Refresh()
            if ($proc.HasExited) {
                Write-Log "WARNING: Elevated process PID=$($proc.Id) already exited after $($i * 200)ms (ExitCode=$($proc.ExitCode))."
                break
            }
            if ($proc.MainWindowHandle -ne [IntPtr]::Zero) {
                $handleFound = $true
            }
        }

        if ($handleFound) {
            Write-Log "MainWindowHandle found: $($proc.MainWindowHandle) after polling."
            [ForegroundHelper]::ShowWindowAsync($proc.MainWindowHandle, 9) | Out-Null  # SW_RESTORE
            $fgResult = [ForegroundHelper]::SetForegroundWindow($proc.MainWindowHandle)
            Write-Log "SetForegroundWindow returned: $fgResult"
        } elseif (-not $proc.HasExited) {
            Write-Log "WARNING: No MainWindowHandle found after 5s polling, but process PID=$($proc.Id) is still alive."
        }
    } catch {
        Write-Log "WARNING: Foreground-forcing block threw: $($_.Exception.GetType().FullName): $($_.Exception.Message)"
        # Best-effort only: never fail the launch just because focusing failed.
    }

    Write-Log "=== relaunch_elevated.ps1 exiting 0 (elevation request succeeded) ==="
    exit 0
} catch {
    Write-Log "ERROR: Elevation failed/cancelled: $($_.Exception.GetType().FullName): $($_.Exception.Message)"
    Write-Host "[ERROR] No se pudo elevar a Administrador: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
