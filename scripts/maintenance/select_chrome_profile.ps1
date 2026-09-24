# Lists every Chromium-based browser profile on this PC (Chrome, Chromium,
# Brave, Edge), lets the user pick one, and saves it to .hyperion\chrome_profile.txt
# as "browser|folder". Hyperion then takes CDP control of THAT real browser and
# profile (same window as a normal launch, no clone).
# -Show prints the saved choice, -Clear removes it.
param(
    [switch]$Show,
    [switch]$Clear
)

$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$saveDir = Join-Path $root '.hyperion'
$saveFile = Join-Path $saveDir 'chrome_profile.txt'
New-Item -ItemType Directory -Force $saveDir | Out-Null

if ($Clear) {
    Remove-Item $saveFile -ErrorAction SilentlyContinue
    Write-Host 'Eleccion borrada. Hyperion usara el ultimo perfil usado de Chrome.'
    exit 0
}
if ($Show) {
    if (Test-Path $saveFile) { Write-Host ('Navegador|perfil actual: ' + (Get-Content $saveFile -Raw).Trim()) }
    else { Write-Host 'Ninguno elegido (se usa el ultimo perfil usado de Chrome)' }
    exit 0
}

$local = $env:LOCALAPPDATA
$browsers = @(
    @{ Id = 'chrome';   Name = 'Google Chrome';   Dir = Join-Path $local 'Google\Chrome\User Data' },
    @{ Id = 'chromium'; Name = 'Chromium';        Dir = Join-Path $local 'Chromium\User Data' },
    @{ Id = 'brave';    Name = 'Brave';           Dir = Join-Path $local 'BraveSoftware\Brave-Browser\User Data' },
    @{ Id = 'edge';     Name = 'Microsoft Edge';  Dir = Join-Path $local 'Microsoft\Edge\User Data' }
)

$items = @()
foreach ($b in $browsers) {
    $state = Join-Path $b.Dir 'Local State'
    if (-not (Test-Path $state)) { continue }
    try {
        $cache = (Get-Content $state -Raw | ConvertFrom-Json).profile.info_cache
        foreach ($p in $cache.PSObject.Properties) {
            $items += [pscustomobject]@{ Browser = $b.Id; BrowserName = $b.Name; Folder = $p.Name; Name = $p.Value.name; Email = $p.Value.user_name }
        }
    } catch {}
}
if ($items.Count -eq 0) {
    Write-Host 'No se encontraron navegadores Chromium con perfiles.'
    exit 1
}

$current = ''
if (Test-Path $saveFile) { $current = (Get-Content $saveFile -Raw).Trim() }

Write-Host ''
Write-Host '=== NAVEGADORES Y PERFILES DISPONIBLES ==='
for ($i = 0; $i -lt $items.Count; $i++) {
    $it = $items[$i]
    $mark = ''
    if (("{0}|{1}" -f $it.Browser, $it.Folder) -eq $current) { $mark = '  <-- actual' }
    Write-Host ('  [{0}] {1} / {2} ({3})  {4}{5}' -f ($i + 1), $it.BrowserName, $it.Name, $it.Folder, $it.Email, $mark)
}
Write-Host '  [0] Cancelar'
Write-Host ''
$answer = Read-Host 'Elige el navegador y perfil que Hyperion controlara por CDP'
$n = 0
if (-not [int]::TryParse($answer, [ref]$n) -or $n -lt 1 -or $n -gt $items.Count) {
    Write-Host 'Sin cambios.'
    exit 0
}

$chosen = $items[$n - 1]
Set-Content -Path $saveFile -Value ("{0}|{1}" -f $chosen.Browser, $chosen.Folder) -NoNewline
Write-Host ('Guardado: {0} / {1} ({2}). Hyperion tomara el control de ese perfil real.' -f $chosen.BrowserName, $chosen.Name, $chosen.Folder)
