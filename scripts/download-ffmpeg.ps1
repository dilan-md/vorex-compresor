# Descarga archivos FFmpeg para uso local (mismo origen que Live Server)
$root = Split-Path $PSScriptRoot -Parent
$coreDir = Join-Path $root "vendor\ffmpeg"
$esmDir = Join-Path $root "vendor\ffmpeg-esm"

New-Item -ItemType Directory -Force -Path $coreDir, $esmDir | Out-Null

$coreFiles = @{
  "ffmpeg-core.js"  = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js"
  "ffmpeg-core.wasm" = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm"
}
foreach ($k in $coreFiles.Keys) {
  Invoke-WebRequest -Uri $coreFiles[$k] -OutFile (Join-Path $coreDir $k) -UseBasicParsing
  Write-Host "OK $k"
}

$esmNames = @(
  "classes.js","const.js","errors.js","index.js","types.js","utils.js","worker.js",
  "classes.d.ts","const.d.ts","errors.d.ts","index.d.ts","types.d.ts","utils.d.ts","worker.d.ts",
  "empty.mjs","empty.d.mts"
)
foreach ($name in $esmNames) {
  $url = "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/$name"
  Invoke-WebRequest -Uri $url -OutFile (Join-Path $esmDir $name) -UseBasicParsing
  Write-Host "OK $name"
}
Write-Host "Listo. Recarga la app con Ctrl+F5."
