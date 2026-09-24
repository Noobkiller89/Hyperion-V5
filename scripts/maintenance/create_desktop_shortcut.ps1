# ==============================================================================
# 🚀 create_desktop_shortcut.ps1
# Creates a desktop shortcut pointing to START_HYPERION_ADMIN.bat
# ==============================================================================
# Deliberately NOT setting the native 'Run as Administrator' .lnk flag anymore:
# that path elevates via Explorer's own ShellExecute, which cannot be
# instrumented and has been observed landing its console on the wrong virtual
# desktop with no way to force it to the foreground. Instead, this shortcut is
# a plain (non-elevated) pointer to the .bat, which does its OWN elevation via
# scripts\maintenance\relaunch_elevated.ps1 -- that script explicitly forces
# the resulting window to the foreground (and, as a side effect, forces
# Windows to switch to whichever virtual desktop the window lands on).
# ==============================================================================

$projectDir = (Get-Item $PSScriptRoot).Parent.Parent.FullName
$batPath = Join-Path $projectDir "START_HYPERION_ADMIN.bat"
$desktopPath = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Desktop)
$shortcutPath = Join-Path $desktopPath "HYPERION V5 ADMIN.lnk"

Write-Host "[SHORTCUT] Generando acceso directo en el Escritorio: $shortcutPath"

$wshShell = New-Object -ComObject WScript.Shell
$shortcut = $wshShell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $batPath
$shortcut.WorkingDirectory = $projectDir
$shortcut.WindowStyle = 1 # SW_SHOWNORMAL - siempre visible en primer plano, nunca minimizado
$shortcut.Description = "Hyperion V5: Omni-Control Trinity Engine (pide UAC y se enfoca solo)"
$shortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,220" # High-tech shield/server icon
$shortcut.Save()

Write-Host "[OK] Acceso directo 'HYPERION V5 ADMIN.lnk' listo en el Escritorio (elevacion via relaunch_elevated.ps1)."
