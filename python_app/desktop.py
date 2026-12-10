from __future__ import annotations

import argparse
import json
import mimetypes
import sys
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from backend import PinWPBackend


def _resolve_dist_dir() -> Path:
    if getattr(sys, "frozen", False):
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass and (Path(meipass) / "dist").exists():
            return Path(meipass) / "dist"
        exe_dist = Path(sys.executable).resolve().parent / "dist"
        if exe_dist.exists():
            return exe_dist
    return Path(__file__).resolve().parent.parent / "dist"


DIST_DIR = _resolve_dist_dir()


def make_handler(backend: PinWPBackend):
    class PinWPHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            return

        def _send_json(self, status: int, payload: Any) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _read_json(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            return json.loads(raw.decode("utf-8"))

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path

            if path.startswith("/api/"):
                self._handle_api_get(path)
                return

            if not DIST_DIR.exists():
                msg = b"<h1>Build missing</h1><p>Run <code>npm run build</code> first so dist/ can be served offline.</p>"
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(msg)))
                self.end_headers()
                self.wfile.write(msg)
                return

            rel = path.lstrip("/") or "index.html"
            candidate = (DIST_DIR / rel).resolve()
            if not str(candidate).startswith(str(DIST_DIR.resolve())) or not candidate.is_file():
                candidate = DIST_DIR / "index.html"

            ctype, _ = mimetypes.guess_type(str(candidate))
            data = candidate.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            if not parsed.path.startswith("/api/"):
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                return
            try:
                body = self._read_json()
                self._handle_api_post(parsed.path, body)
            except Exception as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

        def _handle_api_get(self, path: str) -> None:
            try:
                if path == "/api/health":
                    self._send_json(200, {"ok": True, "runtime": "python-desktop"})
                elif path == "/api/preflight":
                    self._send_json(200, backend.preflight())
                elif path == "/api/sites":
                    self._send_json(200, backend.list_sites())
                elif path == "/api/blueprints":
                    self._send_json(200, backend.list_blueprints())
                elif path == "/api/addons":
                    self._send_json(200, backend.list_addons())
                elif path == "/api/versions":
                    self._send_json(200, backend.runtime_versions())
                elif path.startswith("/api/sites/"):
                    parts = path.strip("/").split("/")
                    if len(parts) == 4:
                        site_id, resource = parts[2], parts[3]
                        if resource == "themes":
                            self._send_json(200, backend.list_themes(site_id))
                            return
                        if resource == "plugins":
                            self._send_json(200, backend.list_plugins(site_id))
                            return
                        if resource == "snapshots":
                            self._send_json(200, backend.list_snapshots(site_id))
                            return
                        if resource == "logs":
                            self._send_json(200, backend.list_logs(site_id))
                            return
                        if resource == "git":
                            self._send_json(200, backend.git_status(site_id))
                            return
                        if resource == "mailpit":
                            self._send_json(200, backend.list_mailpit(site_id))
                            return
                self._send_json(404, {"error": f"Unknown endpoint {path}"})
            except Exception as exc:
                self._send_json(400, {"error": str(exc)})

        def _handle_api_post(self, path: str, body: dict[str, Any]) -> None:
            if path == "/api/sites":
                self._send_json(200, backend.create_site(body))
                return
            if path == "/api/blueprints/delete":
                self._send_json(200, backend.delete_blueprint(body["blueprintId"]))
                return
            if path == "/api/addons/install":
                self._send_json(200, backend.toggle_addon(body["addonId"], "install"))
                return
            if path == "/api/addons/toggle":
                self._send_json(200, backend.toggle_addon(body["addonId"], "toggle"))
                return
            if path == "/api/versions/install":
                self._send_json(200, backend.update_runtime_version(body["kind"], body["key"], True))
                return
            if path == "/api/versions/remove":
                self._send_json(200, backend.update_runtime_version(body["kind"], body["key"], False))
                return
            if path == "/api/logs/read":
                self._send_json(200, {"content": backend.read_log(body["path"], body.get("maxBytes", 200_000))})
                return
            if path == "/api/open":
                target = str(body.get("target", ""))
                if target.startswith(("http://", "https://")):
                    webbrowser.open(target)
                self._send_json(200, {"ok": True})
                return

            parts = path.strip("/").split("/")
            if len(parts) >= 4 and parts[0] == "api" and parts[1] == "sites":
                site_id = parts[2]
                action = "/".join(parts[3:])
                if action == "provision":
                    self._send_json(200, backend.provision_site(site_id))
                elif action == "wp-setup":
                    self._send_json(200, backend.complete_wp_setup(site_id, body))
                elif action == "settings":
                    self._send_json(200, backend.update_site_settings(site_id, body))
                elif action == "clone":
                    self._send_json(200, backend.clone_site(site_id))
                elif action == "delete":
                    backend.delete_site(site_id)
                    self._send_json(200, {"ok": True})
                elif action == "blueprint":
                    self._send_json(200, backend.save_blueprint(site_id, body.get("name", ""), body.get("description", "")))
                elif action == "mailpit/test":
                    self._send_json(200, backend.send_test_mailpit(site_id))
                elif action == "mailpit/clear":
                    self._send_json(200, backend.clear_mailpit(site_id))
                elif action == "start":
                    self._send_json(200, backend.start_site(site_id))
                elif action == "stop":
                    self._send_json(200, backend.stop_site(site_id))
                elif action == "database":
                    self._send_json(200, backend.database_query(site_id, body.get("sql", ""), bool(body.get("allowWrite"))))
                elif action == "themes/activate":
                    self._send_json(200, backend.activate_theme(site_id, body["slug"]))
                elif action == "themes/customize":
                    self._send_json(200, backend.customize_theme(site_id, body["slug"], body["updates"]))
                elif action == "themes/install":
                    self._send_json(200, backend.install_theme(site_id, body["theme"]))
                elif action == "themes/delete":
                    self._send_json(200, backend.delete_theme(site_id, body["slug"]))
                elif action == "/".join(["plugins", "toggle"]):
                    self._send_json(200, backend.toggle_plugin(site_id, body["slug"]))
                elif action == "plugins/customize":
                    self._send_json(200, backend.customize_plugin(site_id, body["slug"], body["updates"]))
                elif action == "plugins/install":
                    self._send_json(200, backend.install_plugin(site_id, body["plugin"]))
                elif action == "plugins/delete":
                    self._send_json(200, backend.delete_plugin(site_id, body["slug"]))
                elif action == "snapshots":
                    self._send_json(200, backend.create_snapshot(site_id, body.get("name", "")))
                elif action == "snapshots/restore":
                    backend.restore_snapshot(site_id, body["snapshotId"])
                    self._send_json(200, {"ok": True})
                elif action == "snapshots/delete":
                    backend.delete_snapshot(site_id, body["snapshotId"])
                    self._send_json(200, {"ok": True})
                elif action == "export":
                    self._send_json(200, {"path": backend.export_site(site_id)})
                elif action == "export-sql":
                    self._send_json(200, {"path": backend.export_database_sql(site_id)})
                elif action == "git/init":
                    self._send_json(200, backend.git_init(site_id))
                elif action == "git/commit":
                    self._send_json(200, backend.git_commit(site_id, body.get("message", "")))
                else:
                    self._send_json(404, {"error": f"Unknown site action {action}"})
                return

            self._send_json(404, {"error": f"Unknown endpoint {path}"})

    return PinWPHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="PinWP Studio lightweight Python desktop shell")
    parser.add_argument("--web", action="store_true", help="Run local server and open default browser instead of pywebview")
    parser.add_argument("--port", type=int, default=0, help="Bind port (default: ephemeral free port)")
    args = parser.parse_args()

    backend = PinWPBackend()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(backend))
    port = server.server_address[1]
    url = f"http://127.0.0.1:{port}"

    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        if not args.web:
            try:
                import webview  # type: ignore

                webview.create_window(
                    "PinWP Studio",
                    url,
                    width=1380,
                    height=860,
                    min_size=(1024, 680),
                )
                webview.start()
                return
            except ImportError:
                print("pywebview not installed; falling back to local browser mode. Install with: pip install pywebview")

        print(f"PinWP Studio offline server running at {url}")
        webbrowser.open(url)
        thread.join()
    except KeyboardInterrupt:
        pass
    finally:
        backend.shutdown_all()
        server.shutdown()


if __name__ == "__main__":
    main()
