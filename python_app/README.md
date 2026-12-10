# PinWP Studio — Lightweight Python Desktop Shell

PinWP Studio uses **`pywebview`** + Python 3's standard library (`http.server`, `sqlite3`, `zipfile`, `subprocess`) to run as a lightweight offline-first desktop application using the operating system's native WebView (WebView2 on Windows, WebKit on macOS/Linux) with zero Chromium or Node runtime bloat at runtime.

## Run Locally (Offline)

1. Build the static web UI once:
   ```bash
   npm install
   npm run build
   ```
2. Install the lightweight Python desktop wrapper:
   ```bash
   pip install -r python_app/requirements.txt
   ```
3. Launch the native desktop window:
   ```bash
   python python_app/desktop.py
   ```
   (Or run `python python_app/desktop.py --web` to serve the offline UI in your default browser without `pywebview`.)

## Package a Single Executable (Optional)

```bash
pip install pyinstaller
pyinstaller --onefile --windowed --name "PinWP Studio" --add-data "dist:dist" python_app/desktop.py
```
