<#
.SYNOPSIS
    Sincroniza limpiamente el repositorio con GitHub (Status -> Add -> Commit -> Push).
#>
param(
    [string]$Message = "chore: update environment configurations and reusable scripts"
)

Set-Location "c:\Hyperion V5"

Write-Host "[HYPERION-GIT] Verificando estado del repositorio..." -ForegroundColor Cyan
git status -s

$changes = git status --porcelain
if (-not $changes) {
    Write-Host "[HYPERION-GIT] No hay cambios pendientes por sincronizar." -ForegroundColor Green
    exit 0
}

Write-Host "[HYPERION-GIT] Agregando cambios..." -ForegroundColor Cyan
git add .

Write-Host "[HYPERION-GIT] Creando commit: $Message..." -ForegroundColor Yellow
git commit -m "$Message"

Write-Host "[HYPERION-GIT] Sincronizando con rama main en GitHub..." -ForegroundColor Green
git push origin main
