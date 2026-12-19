$ErrorActionPreference = 'Stop'
$srcRoot = Split-Path -Parent $PSScriptRoot
$dashPublic = Resolve-Path (Join-Path $srcRoot '..\learning-platform-dashboard\public')
$dashGame = Join-Path $dashPublic 'games\baking-chef'

if (Test-Path $dashGame) {
  Remove-Item -Recurse -Force $dashGame
}
New-Item -ItemType Directory -Force -Path $dashGame | Out-Null

foreach ($dir in @('vendor', 'fonts', 'assets', 'src')) {
  Copy-Item -Recurse -Force (Join-Path $srcRoot $dir) (Join-Path $dashGame $dir)
}

$hashBytes = [System.Text.Encoding]::UTF8.GetBytes(
  ((Get-ChildItem -Recurse -File (Join-Path $srcRoot 'src') | Sort-Object FullName | ForEach-Object { "$($_.Name):$($_.Length):$($_.LastWriteTimeUtc.Ticks)" }) -join '|')
)
$sha = [System.Security.Cryptography.SHA256]::Create()
$ver = ([BitConverter]::ToString($sha.ComputeHash($hashBytes)) -replace '-', '').Substring(0, 8).ToLowerInvariant()

$html = Get-Content (Join-Path $srcRoot 'index.html') -Raw -Encoding UTF8
$html = [regex]::Replace($html, 'window\.CHEF_ASSET_BASE\s*=\s*"[^"]*";', 'window.CHEF_ASSET_BASE = "./games/baking-chef/";')
$html = [regex]::Replace($html, 'window\.CHEF_ASSET_VERSION\s*=\s*"[^"]*";', "window.CHEF_ASSET_VERSION = `"$ver`";")
$html = $html.Replace('./fonts/', './games/baking-chef/fonts/')
$html = $html.Replace('./vendor/', './games/baking-chef/vendor/')
$html = $html.Replace('./src/', './games/baking-chef/src/')
$html = [regex]::Replace($html, '(\./games/baking-chef/(?:fonts|vendor|src)/[^"'']+\.(?:css|js))(?:\?v=[^"'']*)?', "`$1?v=$ver")
Set-Content -Path (Join-Path $dashPublic 'baking-chef.html') -Value $html -Encoding UTF8

Write-Host "Synced baking-chef-game (v=$ver) -> $dashPublic\baking-chef.html and $dashGame"
