# PinWP Studio — Offline Windows Desktop & Installer

PinWP Studio runs as a standalone **offline Windows desktop application** using Python + native Windows WebView2 (`pywebview`), an embedded local server, SQLite, and optional bundled PHP + WordPress runtime—**no web connection or browser required**.

## Build Installable Windows `.exe` (`PinWP-Studio-Setup.exe`)

On Windows 10/11 (with Node.js 20+, Python 3.11+, and [Inno Setup 6](https://jrsoftware.org/isinfo.php)):

```powershell
# Builds the desktop app + offline PHP/WordPress runtime into dist\PinWP-Studio-Setup.exe
.\scripts\build-windows-exe.ps1 -IncludeRuntime
```

Or without bundling the PHP/WordPress archive (~20 MB lightweight installer):

```powershell
.\scripts\build-windows-exe.ps1
```

This creates:
- `dist\PinWP-Studio-Setup.exe` — Standard Windows installer (Start Menu + Desktop shortcut + Uninstaller, no admin rights required).
- `dist\PinWP-Studio-Setup.sha256.txt` — SHA-256 verification checksum.

## Automated Windows Build (GitHub Actions)

Every push to `main` runs `.github/workflows/windows-installer.yml` on `windows-latest` and publishes `PinWP-Studio-Setup.exe` under **GitHub Actions Artifacts** and the **`windows-latest` GitHub Release**.

## Run From Source (Offline)

```bash
npm install
npm run build
pip install -r python_app/requirements.txt
python python_app/desktop.py
```
