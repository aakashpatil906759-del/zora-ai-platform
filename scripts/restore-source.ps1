# Restore the Zora source archive from the repository's transport chunks.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$partsDir = Join-Path $root ".zora-upload/parts"
$archive = Join-Path $root "zora-source.tar.xz"

if (-not (Test-Path $partsDir)) {
  throw "Missing .zora-upload/parts. Run this script from a complete clone of the Zora repository."
}

$parts = Get-ChildItem -Path $partsDir -Filter "part*.b64" | Sort-Object Name
if ($parts.Count -ne 12) {
  throw "Expected 12 archive parts, found $($parts.Count). Re-clone the repository and try again."
}

$encoded = ($parts | ForEach-Object { (Get-Content -Raw $_.FullName).Trim() }) -join ""
[IO.File]::WriteAllBytes($archive, [Convert]::FromBase64String($encoded))

tar -xJf $archive -C $root
if ($LASTEXITCODE -ne 0) {
  throw "Could not extract zora-source.tar.xz. Ensure Windows has a recent tar implementation."
}

Remove-Item $archive -Force
Write-Host "Zora source restored. Next run: npm install; npm run dev" -ForegroundColor Green
