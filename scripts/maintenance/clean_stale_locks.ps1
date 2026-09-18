<#
.SYNOPSIS
    Limpia de forma segura los archivos de bloqueo huérfanos en los perfiles de Chrome
    aislados (.hyperion/profiles/) para evitar errores de "perfil en uso".
#>
$profilesRoot = "c:\Hyperion V5\.hyperion\profiles"

if (-not (Test-Path $profilesRoot)) {
    Write-Host "[HYPERION] No existe directorio de perfiles aún. Nada que limpiar." -ForegroundColor Green
    exit 0
}

$lockPatterns = @("SingletonLock", "SingletonCookie", "SingletonSocket", "LOCK", "LOCK-journal", "*-wal", "*-shm")
$deletedCount = 0

Write-Host "[HYPERION-MAINTENANCE] Buscando bloqueos SQLite y sockets huérfanos en $profilesRoot..." -ForegroundColor Cyan

foreach ($pattern in $lockPatterns) {
    $files = Get-ChildItem -Path $profilesRoot -Filter $pattern -Recurse -File -Force -ErrorAction SilentlyContinue
    foreach ($f in $files) {
        try {
            Remove-Item -Path $f.FullName -Force -ErrorAction Stop
            Write-Host "  ↳ Eliminado: $($f.FullName)" -ForegroundColor Yellow
            $deletedCount++
        } catch {
            Write-Warning "No se pudo eliminar $($f.FullName) (puede estar en uso por Chrome activo)."
        }
    }
}

Write-Host "[HYPERION-MAINTENANCE] [OK] Limpieza finalizada. Total bloqueos eliminados: $deletedCount" -ForegroundColor Green
