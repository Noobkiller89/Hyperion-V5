<#
.SYNOPSIS
    Inicia el servidor MCP Hyperion V5 sobre transporte Stdio-Pure.
#>
param(
    [switch]$Dev = $false
)

$ErrorActionPreference = "Stop"
Set-Location "c:\Hyperion V5"

if ($Dev) {
    Write-Host "[HYPERION-V5] Iniciando en modo desarrollo (TSX Watch)..." -ForegroundColor Yellow
    npx tsx watch src/index.ts --mcp
} else {
    Write-Host "[HYPERION-V5] Iniciando servidor de producción..." -ForegroundColor Green
    node dist/index.js --mcp
}
