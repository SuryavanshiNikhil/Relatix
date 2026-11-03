$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$venvPython = Join-Path $backend ".venv\Scripts\python.exe"
$requirements = Join-Path $backend "requirements.lock"

if (-not (Test-Path -LiteralPath $venvPython)) {
    py -3.13 -m venv (Join-Path $backend ".venv")
}

& $venvPython -m pip install --upgrade pip
& $venvPython -m pip install -r $requirements

Push-Location $backend
try {
    & $venvPython -m PyInstaller --noconfirm --clean build\relatix-backend.spec
}
finally {
    Pop-Location
}
