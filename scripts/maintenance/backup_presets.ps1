<#
.SYNOPSIS
    Genera un respaldo ZIP con marca de tiempo de todos los presets de entorno,
    playbooks y configuraciones de Hyperion V5.
#>
$backupRoot = "c:\Hyperion V5\.hyperion\backups"
$timestamp = (Get-Date).ToString("yyyyMMdd_HHmmss")
$zipPath = "$backupRoot\hyperion_backup_$timestamp.zip"

if (-not (Test-Path $backupRoot)) {
    New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
}

$itemsToBackup = @(
    "c:\Hyperion V5\.hyperion\learned_skills",
    "c:\Hyperion V5\configs"
)

Write-Host "[HYPERION-BACKUP] Respaldando presets, playbooks y configuraciones..." -ForegroundColor Cyan
Compress-Archive -Path $itemsToBackup -DestinationPath $zipPath -Force

Write-Host "[HYPERION-BACKUP] ✓ Respaldo creado exitosamente en:`n  ↳ $zipPath" -ForegroundColor Green
