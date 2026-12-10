param(
  [switch]$IncludeRuntime
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Write-Host "==> 1. Building offline web assets (dist/)"
npm install
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
npm run build
if ($LASTEXITCODE -ne 0) { throw "npm run build failed" }

if ($IncludeRuntime) {
  Write-Host "==> 2. Bundling offline PHP + WordPress + SQLite Windows runtime"
  & "$PSScriptRoot\build-runtime-windows.ps1" -OutputRoot "dist/runtime-windows-x64"
}

Write-Host "==> 3. Installing Python desktop dependencies + PyInstaller"
python -m pip install --upgrade pip
python -m pip install -r python_app/requirements.txt pyinstaller
if ($LASTEXITCODE -ne 0) { throw "pip install failed" }

Write-Host "==> 4. Packaging PinWP Studio.exe with PyInstaller"
if (Test-Path "build-win") { Remove-Item "build-win" -Recurse -Force }
python -m PyInstaller `
  --noconfirm `
  --clean `
  --windowed `
  --name "PinWP Studio" `
  --icon "src-tauri/icons/icon.ico" `
  --paths "python_app" `
  --add-data "dist;dist" `
  --distpath "build-win" `
  python_app/desktop.py
if ($LASTEXITCODE -ne 0) { throw "PyInstaller build failed" }

# PyInstaller bundles dist/ inside _internal/dist in --onedir mode; copy dist beside exe too for clarity
if (-not (Test-Path "build-win/PinWP Studio/dist") -and (Test-Path "dist/index.html")) {
  Copy-Item "dist" "build-win/PinWP Studio/dist" -Recurse -Force
}

Write-Host "==> 5. Compiling installable Windows setup EXE (Inno Setup)"
$isccPaths = @(
  "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
  "${env:ProgramFiles}\Inno Setup 6\ISCC.exe",
  (Get-Command ISCC.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -ErrorAction SilentlyContinue)
) | Where-Object { $_ -and (Test-Path $_) }

$iscc = $isccPaths | Select-Object -First 1
if (-not $iscc) {
  throw "Inno Setup 6 (ISCC.exe) not found. Install Inno Setup 6 or run via GitHub Actions windows-latest."
}

& $iscc "$PSScriptRoot\pinwp-installer.iss"
if ($LASTEXITCODE -ne 0) { throw "Inno Setup compilation failed" }

$setupExe = Join-Path $repoRoot "dist/PinWP-Studio-Setup.exe"
if (-not (Test-Path $setupExe)) {
  throw "Expected installer was not created at $setupExe"
}

$hash = (Get-FileHash $setupExe -Algorithm SHA256).Hash.ToLowerInvariant()
"SHA256: $hash" | Set-Content (Join-Path $repoRoot "dist/PinWP-Studio-Setup.sha256.txt") -Encoding UTF8
Write-Host "==> Built offline Windows installer: $setupExe (SHA256: $hash)"
