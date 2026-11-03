$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
& (Join-Path $PSScriptRoot "build-backend.ps1")

Push-Location $root
try {
    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Renderer/main build failed."
    }

    npx electron-builder --win nsis --x64
    if ($LASTEXITCODE -ne 0) {
        throw "Electron Builder failed."
    }
}
finally {
    Pop-Location
}
