from __future__ import annotations

import json
import os
import re
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _bundled_runtime_dir() -> Path | None:
    candidates: list[Path] = []
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        candidates.append(exe_dir / "runtime")
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass:
            candidates.append(Path(meipass) / "runtime")
    repo_root = Path(__file__).resolve().parent.parent
    candidates.append(repo_root / "dist" / "runtime-windows-x64")
    candidates.append(repo_root / "src-tauri" / "runtime")
    for cand in candidates:
        if cand.exists():
            return cand
    return None


def _find_tool(name: str, bundled_rel: str | None = None) -> str | None:
    runtime_dir = _bundled_runtime_dir()
    if runtime_dir and bundled_rel:
        bundled = runtime_dir / bundled_rel
        if bundled.is_file():
            return str(bundled)
    return shutil.which(name)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9-]+", "-", value.lower().strip()).strip("-")
    return (cleaned[:48] or "wordpress-site")


def format_rows(columns: list[str], rows: list[tuple[Any, ...]]) -> str:
    if not rows:
        return "(0 rows)"
    header = "\t|\t".join(columns)
    divider = "\t+\t".join("-" * max(len(c), 8) for c in columns)
    body = ["\t|\t".join("" if v is None else str(v) for v in row) for row in rows]
    return "\n".join([header, divider, *body])


DEFAULT_THEMES = [
    {
        "slug": "twentytwentyfive",
        "name": "Twenty Twenty-Five",
        "version": "1.2.0",
        "author": "WordPress Team",
        "description": "Clean block-first editorial theme optimized for fast local prototyping.",
        "active": True,
        "isCustom": False,
        "tokens": {
            "primaryColor": "#10b981",
            "accentColor": "#059669",
            "backgroundColor": "#ffffff",
            "surfaceColor": "#f8fafc",
            "textColor": "#0f172a",
            "headingFont": "Plus Jakarta Sans",
            "bodyFont": "Plus Jakarta Sans",
            "baseFontSize": 16,
            "containerWidth": 1160,
            "borderRadius": 10,
            "headerLayout": "split",
        },
        "styleCss": "/*\nTheme Name: Twenty Twenty-Five\nVersion: 1.2.0\n*/\n:root {\n  --wp--preset--color--primary: #10b981;\n  --wp--preset--color--base: #ffffff;\n  --wp--preset--color--contrast: #0f172a;\n}\nbody {\n  margin: 0;\n  font-family: var(--pinwp-body-font, sans-serif);\n}\n",
        "themeJson": json.dumps(
            {
                "$schema": "https://schemas.wp.org/trunk/theme.json",
                "version": 3,
                "settings": {
                    "layout": {"contentSize": "820px", "wideSize": "1160px"},
                    "typography": {"fluid": True},
                },
            },
            indent=2,
        ),
        "functionsPhp": "<?php\n/**\n * Theme hooks & customizer overrides.\n */\nadd_action('after_setup_theme', function () {\n  add_theme_support('title-tag');\n  add_theme_support('post-thumbnails');\n  add_theme_support('editor-styles');\n});\n",
    },
    {
        "slug": "pinwp-editorial",
        "name": "PinWP Editorial",
        "version": "1.0.0",
        "author": "Local Studio",
        "description": "High-contrast serif & sans workstation starter theme for publications.",
        "active": False,
        "isCustom": True,
        "tokens": {
            "primaryColor": "#0f172a",
            "accentColor": "#d97706",
            "backgroundColor": "#fafaf9",
            "surfaceColor": "#f5f5f4",
            "textColor": "#1c1917",
            "headingFont": "Fraunces",
            "bodyFont": "DM Sans",
            "baseFontSize": 17,
            "containerWidth": 1080,
            "borderRadius": 6,
            "headerLayout": "centered",
        },
        "styleCss": "/*\nTheme Name: PinWP Editorial\nVersion: 1.0.0\n*/\narticle.entry {\n  max-width: 68ch;\n  margin-inline: auto;\n}\n",
        "themeJson": json.dumps(
            {
                "$schema": "https://schemas.wp.org/trunk/theme.json",
                "version": 3,
                "settings": {"layout": {"contentSize": "720px", "wideSize": "1080px"}},
            },
            indent=2,
        ),
        "functionsPhp": "<?php\nadd_action('wp_enqueue_scripts', function () {\n  wp_enqueue_style('pinwp-editorial-style', get_stylesheet_uri(), [], '1.0.0');\n});\n",
    },
]

DEFAULT_PLUGINS = [
    {
        "slug": "sqlite-database-integration",
        "name": "SQLite Database Integration",
        "version": "2.1.16",
        "author": "WordPress Performance Team",
        "description": "Zero-server SQLite database drop-in for portable offline WordPress sites.",
        "active": True,
        "isCustom": False,
        "settings": {"dbPath": "wp-content/database/.ht.sqlite", "walMode": True, "queryLog": False},
        "phpCode": "<?php\n/*\nPlugin Name: SQLite Database Integration\nVersion: 2.1.16\n*/\nif (!defined('ABSPATH')) exit;\n",
    },
    {
        "slug": "pinwp-dev-toolkit",
        "name": "PinWP Dev Toolkit",
        "version": "1.0.0",
        "author": "Local Studio",
        "description": "Local mail routing, REST diagnostics, and custom post type scaffolding.",
        "active": True,
        "isCustom": True,
        "settings": {"mailpitHost": "127.0.0.1", "mailpitPort": 1025, "exposeRestHealth": True},
        "phpCode": "<?php\n/*\nPlugin Name: PinWP Dev Toolkit\nVersion: 1.0.0\n*/\nadd_action('phpmailer_init', function ($phpmailer) {\n  $phpmailer->isSMTP();\n  $phpmailer->Host = '127.0.0.1';\n  $phpmailer->Port = 1025;\n});\n",
    },
]


class PinWPBackend:
    """Offline-first Python backend for PinWP Studio desktop workspaces."""

    def __init__(self, root_dir: Path | None = None) -> None:
        base = Path(os.environ.get("PINWP_HOME", Path.home() / ".pinwp-studio"))
        self.root = (root_dir or base).resolve()
        self.sites_dir = self.root / "sites"
        self.registry_path = self.root / "registry.json"
        self.versions_path = self.root / "versions.json"
        self.root.mkdir(parents=True, exist_ok=True)
        self.sites_dir.mkdir(parents=True, exist_ok=True)
        self.processes: dict[str, subprocess.Popen[bytes]] = {}
        self.tunnels: dict[str, dict[str, Any]] = {}
        self.mailpit_running = False
        self._init_storage()

    def _init_storage(self) -> None:
        if not self.registry_path.exists():
            self.registry_path.write_text(json.dumps({"sites": []}, indent=2), encoding="utf-8")
        if not self.versions_path.exists():
            catalog = {
                "php": [
                    {"key": "8.5", "version": "8.5.13", "installed": False, "bundled": False},
                    {"key": "8.4", "version": "8.4.28", "installed": True, "bundled": True},
                    {"key": "8.3", "version": "8.3.37", "installed": True, "bundled": False},
                    {"key": "8.2", "version": "8.2.36", "installed": False, "bundled": False},
                    {"key": "8.1", "version": "8.1.34", "installed": False, "bundled": False},
                ],
                "wordpress": [
                    {"key": "7.1", "version": "7.1.5", "installed": True, "bundled": True},
                    {"key": "7.0", "version": "7.0.9", "installed": True, "bundled": False},
                    {"key": "6.9", "version": "6.9.12", "installed": False, "bundled": False},
                ],
            }
            self.versions_path.write_text(json.dumps(catalog, indent=2), encoding="utf-8")

    def _load_sites(self) -> list[dict[str, Any]]:
        data = json.loads(self.registry_path.read_text(encoding="utf-8"))
        sites = data.get("sites", [])
        for site in sites:
            proc = self.processes.get(site["id"])
            if proc is not None and proc.poll() is not None:
                self.processes.pop(site["id"], None)
                site["status"] = "stopped"
        return sites

    def _save_sites(self, sites: list[dict[str, Any]]) -> None:
        self.registry_path.write_text(json.dumps({"sites": sites}, indent=2), encoding="utf-8")

    def _get_site(self, site_id: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        sites = self._load_sites()
        for site in sites:
            if site["id"] == site_id:
                return sites, site
        raise ValueError(f"Site '{site_id}' was not found.")

    def _site_dir(self, site: dict[str, Any]) -> Path:
        return Path(site["path"])

    def _meta_path(self, site: dict[str, Any]) -> Path:
        return self._site_dir(site) / "pinwp-meta.json"

    def _load_site_meta(self, site: dict[str, Any]) -> dict[str, Any]:
        path = self._meta_path(site)
        if not path.exists():
            meta = {
                "themes": json.loads(json.dumps(DEFAULT_THEMES)),
                "plugins": json.loads(json.dumps(DEFAULT_PLUGINS)),
                "snapshots": [],
                "router": {
                    "enabled": site.get("httpsEnabled", False),
                    "domain": f"{site['slug']}.wpdev.local",
                    "url": f"https://{site['slug']}.wpdev.local" if site.get("httpsEnabled") else None,
                    "configPath": str(self._site_dir(site) / "Caddyfile"),
                },
            }
            path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
            self._sync_theme_and_plugin_files(site, meta)
            return meta
        return json.loads(path.read_text(encoding="utf-8"))

    def _save_site_meta(self, site: dict[str, Any], meta: dict[str, Any]) -> None:
        self._meta_path(site).write_text(json.dumps(meta, indent=2), encoding="utf-8")
        self._sync_theme_and_plugin_files(site, meta)

    def _sync_theme_and_plugin_files(self, site: dict[str, Any], meta: dict[str, Any]) -> None:
        base = self._site_dir(site) / "public" / "wp-content"
        themes_dir = base / "themes"
        plugins_dir = base / "plugins"
        themes_dir.mkdir(parents=True, exist_ok=True)
        plugins_dir.mkdir(parents=True, exist_ok=True)

        for theme in meta.get("themes", []):
            tdir = themes_dir / theme["slug"]
            tdir.mkdir(parents=True, exist_ok=True)
            (tdir / "style.css").write_text(theme.get("styleCss", ""), encoding="utf-8")
            (tdir / "theme.json").write_text(theme.get("themeJson", "{}"), encoding="utf-8")
            (tdir / "functions.php").write_text(theme.get("functionsPhp", "<?php\n"), encoding="utf-8")
            tokens = theme.get("tokens", {})
            override_css = (
                ":root {\n"
                f"  --pinwp-primary: {tokens.get('primaryColor', '#10b981')};\n"
                f"  --pinwp-accent: {tokens.get('accentColor', '#059669')};\n"
                f"  --pinwp-bg: {tokens.get('backgroundColor', '#ffffff')};\n"
                f"  --pinwp-surface: {tokens.get('surfaceColor', '#f8fafc')};\n"
                f"  --pinwp-text: {tokens.get('textColor', '#0f172a')};\n"
                f"  --pinwp-container: {tokens.get('containerWidth', 1160)}px;\n"
                f"  --pinwp-radius: {tokens.get('borderRadius', 10)}px;\n"
                "}\n"
            )
            (tdir / "pinwp-customizer.css").write_text(override_css, encoding="utf-8")

        for plugin in meta.get("plugins", []):
            pdir = plugins_dir / plugin["slug"]
            pdir.mkdir(parents=True, exist_ok=True)
            (pdir / f"{plugin['slug']}.php").write_text(plugin.get("phpCode", "<?php\n"), encoding="utf-8")
            (pdir / "settings.json").write_text(json.dumps(plugin.get("settings", {}), indent=2), encoding="utf-8")

    def _free_port(self, preferred: int = 10001) -> int:
        used = {s["port"] for s in self._load_sites()}
        port = preferred
        while port in used:
            port += 1
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            if sock.connect_ex(("127.0.0.1", port)) != 0:
                return port
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.bind(("127.0.0.1", 0))
            return int(sock.getsockname()[1])

    def _ensure_sqlite_db(self, site: dict[str, Any]) -> Path:
        db_dir = self._site_dir(site) / "database"
        db_dir.mkdir(parents=True, exist_ok=True)
        db_path = db_dir / "site.sqlite"
        if not db_path.exists():
            url = f"http://{site['domain']}:{site['port']}"
            with sqlite3.connect(db_path) as conn:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS wp_options (
                        option_id INTEGER PRIMARY KEY AUTOINCREMENT,
                        option_name TEXT UNIQUE NOT NULL,
                        option_value TEXT NOT NULL
                    );
                    CREATE TABLE IF NOT EXISTS wp_posts (
                        ID INTEGER PRIMARY KEY AUTOINCREMENT,
                        post_title TEXT NOT NULL,
                        post_status TEXT NOT NULL,
                        post_type TEXT NOT NULL
                    );
                    CREATE TABLE IF NOT EXISTS wp_users (
                        ID INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_login TEXT NOT NULL,
                        user_email TEXT NOT NULL,
                        display_name TEXT NOT NULL
                    );
                    """
                )
                conn.executemany(
                    "INSERT OR REPLACE INTO wp_options (option_name, option_value) VALUES (?, ?)",
                    [
                        ("siteurl", url),
                        ("home", url),
                        ("blogname", site["name"]),
                        ("blogdescription", "Offline WordPress Workspace"),
                        ("template", "twentytwentyfive"),
                        ("stylesheet", "twentytwentyfive"),
                    ],
                )
                conn.executemany(
                    "INSERT INTO wp_posts (post_title, post_status, post_type) VALUES (?, ?, ?)",
                    [("Hello world!", "publish", "post"), ("Sample Page", "publish", "page")],
                )
                conn.execute(
                    "INSERT INTO wp_users (user_login, user_email, display_name) VALUES (?, ?, ?)",
                    ("pinwp", "admin@localhost.local", "pinwp"),
                )
                conn.commit()
        return db_path

    def preflight(self) -> dict[str, Any]:
        tools = []
        for cmd in ("php", "wp", "git", "cloudflared", "caddy", "mailpit"):
            path = shutil.which(cmd)
            tools.append(
                {
                    "name": cmd,
                    "available": path is not None,
                    "version": "detected" if path else None,
                    "source": path or "Offline workspace mode",
                }
            )
        return {
            "appDataDir": str(self.root),
            "runtimePackDir": str(self.root / "runtime-pack"),
            "cachedWordpress": True,
            "cachedSqliteIntegration": True,
            "cachedMariadb": shutil.which("mariadbd") is not None,
            "cachedCloudflared": shutil.which("cloudflared") is not None,
            "cachedCaddy": shutil.which("caddy") is not None,
            "cachedMailpit": shutil.which("mailpit") is not None,
            "tools": tools,
        }

    def list_sites(self) -> list[dict[str, Any]]:
        return self._load_sites()

    def create_site(self, payload: dict[str, Any]) -> dict[str, Any]:
        sites = self._load_sites()
        slug = slugify(payload.get("slug") or payload.get("name") or "site")
        if any(s["slug"] == slug for s in sites):
            raise ValueError(f"A site with domain '{slug}.local' already exists.")

        site_dir = self.sites_dir / slug
        (site_dir / "public" / "wp-content" / "themes").mkdir(parents=True, exist_ok=True)
        (site_dir / "public" / "wp-content" / "plugins").mkdir(parents=True, exist_ok=True)
        (site_dir / "logs").mkdir(parents=True, exist_ok=True)
        (site_dir / "snapshots").mkdir(parents=True, exist_ok=True)
        (site_dir / "exports").mkdir(parents=True, exist_ok=True)

        blueprint = None
        bp_id = payload.get("blueprintId")
        if bp_id:
            blueprint = next((b for b in self.list_blueprints() if b["id"] == bp_id), None)

        port = self._free_port()
        site = {
            "id": f"site-{secrets.token_hex(4)}",
            "name": (payload.get("name") or slug).strip(),
            "slug": slug,
            "status": "running" if blueprint else "stopped",
            "phpVersion": (blueprint or payload).get("phpVersion", "8.4"),
            "wordpressVersion": payload.get("wordpressVersion", "Latest"),
            "databaseMode": (blueprint or payload).get("databaseMode", "sqlite"),
            "webServer": (blueprint or payload).get("webServer", "nginx"),
            "port": port,
            "domain": f"{slug}.local",
            "path": str(site_dir),
            "provisioned": bool(blueprint),
            "createdAt": utc_now(),
            "httpsEnabled": True,
            "sslTrusted": False,
            "oneClickAdmin": True,
            "adminUser": payload.get("adminUser") or "admin",
            "liveLinkEnabled": False,
            "liveLinkUrl": None,
            "liveLinkUser": "preview",
            "liveLinkPass": secrets.token_hex(3),
            "customDomain": f"{slug}.local",
            "lastSnapshotAt": None,
            "wpSetupCompleted": bool(blueprint),
            "tagline": "Just another WordPress site",
        }
        sites.insert(0, site)
        self._save_sites(sites)
        meta = self._load_site_meta(site)
        if blueprint:
            meta["themes"] = json.loads(json.dumps(blueprint.get("themes", DEFAULT_THEMES)))
            meta["plugins"] = json.loads(json.dumps(blueprint.get("plugins", DEFAULT_PLUGINS)))
            self._save_site_meta(site, meta)
            self._ensure_sqlite_db(site)
        return site

    def update_site_settings(self, site_id: str, updates: dict[str, Any]) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        for key in (
            "phpVersion",
            "webServer",
            "databaseMode",
            "sslTrusted",
            "httpsEnabled",
            "oneClickAdmin",
            "adminUser",
            "liveLinkEnabled",
            "liveLinkUrl",
            "liveLinkUser",
            "liveLinkPass",
            "wpSetupCompleted",
            "tagline",
            "name",
        ):
            if key in updates:
                site[key] = updates[key]
        self._save_sites(sites)
        return site

    def clone_site(self, site_id: str) -> dict[str, Any]:
        sites, source = self._get_site(site_id)
        slug = f"{source['slug']}-copy-{secrets.token_hex(2)}"
        new_dir = self.sites_dir / slug
        shutil.copytree(self._site_dir(source), new_dir, dirs_exist_ok=True)
        cloned = {
            **json.loads(json.dumps(source)),
            "id": f"site-{secrets.token_hex(4)}",
            "name": f"{source['name']} Copy",
            "slug": slug,
            "domain": f"{slug}.local",
            "customDomain": f"{slug}.local",
            "path": str(new_dir),
            "port": self._free_port(),
            "status": "stopped",
            "createdAt": utc_now(),
        }
        sites.insert(0, cloned)
        self._save_sites(sites)
        return cloned

    def delete_site(self, site_id: str) -> None:
        sites, site = self._get_site(site_id)
        self.stop_site(site_id)
        shutil.rmtree(self._site_dir(site), ignore_errors=True)
        self._save_sites([s for s in sites if s["id"] != site_id])

    def list_blueprints(self) -> list[dict[str, Any]]:
        bp_path = self.root / "blueprints.json"
        if not bp_path.exists():
            bp_path.write_text("[]", encoding="utf-8")
        return json.loads(bp_path.read_text(encoding="utf-8"))

    def save_blueprint(self, site_id: str, name: str, description: str) -> dict[str, Any]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        bps = self.list_blueprints()
        bp = {
            "id": f"bp-{secrets.token_hex(4)}",
            "name": name.strip() or f"{site['name']} Blueprint",
            "description": description.strip() or f"Saved from {site['domain']}",
            "createdAt": utc_now(),
            "phpVersion": site["phpVersion"],
            "webServer": site.get("webServer", "nginx"),
            "databaseMode": site["databaseMode"],
            "activeTheme": next((t["name"] for t in meta["themes"] if t.get("active")), "Twenty Twenty-Five"),
            "activePlugins": [p["name"] for p in meta["plugins"] if p.get("active")],
            "themes": meta["themes"],
            "plugins": meta["plugins"],
        }
        bps.insert(0, bp)
        (self.root / "blueprints.json").write_text(json.dumps(bps, indent=2), encoding="utf-8")
        return bp

    def delete_blueprint(self, blueprint_id: str) -> list[dict[str, Any]]:
        bps = [b for b in self.list_blueprints() if b["id"] != blueprint_id]
        (self.root / "blueprints.json").write_text(json.dumps(bps, indent=2), encoding="utf-8")
        return bps

    def list_addons(self) -> list[dict[str, Any]]:
        addons_path = self.root / "addons.json"
        if not addons_path.exists():
            defaults = [
                {"id": "addon-image-optimizer", "name": "Image Optimizer", "author": "Local Core", "version": "1.4.2", "category": "Performance", "description": "Compresses local uploads offline.", "installed": True, "enabled": True},
                {"id": "addon-instant-reload", "name": "Instant Reload", "author": "Local Core", "version": "1.2.0", "category": "Developer", "description": "Hot-reloads CSS and theme.json changes.", "installed": True, "enabled": True},
                {"id": "addon-link-checker", "name": "Broken Link Checker", "author": "Local Core", "version": "1.1.0", "category": "Workflow", "description": "Scans local posts and pages for broken URLs.", "installed": False, "enabled": False},
                {"id": "addon-xdebug", "name": "Xdebug + IDE Bridge", "author": "Local Core", "version": "2.0.1", "category": "Developer", "description": "Generates VS Code and PhpStorm debug configs.", "installed": False, "enabled": False},
            ]
            addons_path.write_text(json.dumps(defaults, indent=2), encoding="utf-8")
        return json.loads(addons_path.read_text(encoding="utf-8"))

    def toggle_addon(self, addon_id: str, mode: str) -> list[dict[str, Any]]:
        addons = self.list_addons()
        for item in addons:
            if item["id"] == addon_id:
                if mode == "install":
                    item["installed"] = not item["installed"]
                    item["enabled"] = item["installed"]
                elif mode == "toggle" and item["installed"]:
                    item["enabled"] = not item["enabled"]
        (self.root / "addons.json").write_text(json.dumps(addons, indent=2), encoding="utf-8")
        return addons

    def list_mailpit(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        if "mailpit" not in meta:
            meta["mailpit"] = [{
                "id": f"mail-{secrets.token_hex(4)}",
                "from": f"wordpress@{site['domain']}",
                "to": "admin@local.test",
                "subject": f"[{site['name']}] Local Site Ready",
                "body": f"Local site {site['domain']} provisioned offline.",
                "createdAt": utc_now(),
            }]
            self._save_site_meta(site, meta)
        return meta["mailpit"]

    def send_test_mailpit(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        msgs = self.list_mailpit(site_id)
        msgs.insert(0, {
            "id": f"mail-{secrets.token_hex(4)}",
            "from": f"no-reply@{site['domain']}",
            "to": "developer@local.test",
            "subject": f"[{site['name']}] Test wp_mail() offline capture",
            "body": f"Captured offline via Mailpit for {site['domain']}.",
            "createdAt": utc_now(),
        })
        meta["mailpit"] = msgs
        self._save_site_meta(site, meta)
        return msgs

    def clear_mailpit(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        meta["mailpit"] = []
        self._save_site_meta(site, meta)
        return []

    def provision_site(self, site_id: str) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        site_dir = self._site_dir(site)
        public_dir = site_dir / "public"
        wp_admin_dir = public_dir / "wp-admin"
        wp_admin_dir.mkdir(parents=True, exist_ok=True)

        runtime_dir = _bundled_runtime_dir()
        bundled_wp = runtime_dir / "wordpress" if runtime_dir else None
        if bundled_wp and (bundled_wp / "wp-settings.php").is_file() and not (public_dir / "wp-settings.php").is_file():
            shutil.copytree(bundled_wp, public_dir, dirs_exist_ok=True)
            sqlite_src = runtime_dir / "plugins" / "sqlite-database-integration" if runtime_dir else None
            if sqlite_src and sqlite_src.is_dir():
                sqlite_dst = public_dir / "wp-content" / "plugins" / "sqlite-database-integration"
                shutil.copytree(sqlite_src, sqlite_dst, dirs_exist_ok=True)
                db_copy = sqlite_src / "db.copy"
                if db_copy.is_file():
                    (public_dir / "wp-content" / "db.php").write_text(db_copy.read_text(encoding="utf-8"), encoding="utf-8")

        index_php = public_dir / "index.php"
        install_php = wp_admin_dir / "install.php"
        if not index_php.exists():
            index_php.write_text(
                f"<?php\nheader('Content-Type: text/html; charset=utf-8');\n"
                f"echo '<!doctype html><html><body style=\"font-family:sans-serif;padding:40px;\">"
                f"<h1>' . htmlspecialchars({site['name']!r}) . '</h1>"
                f"<p>Running locally via PinWP Studio.</p>"
                f"<p><a href=\"/wp-admin/install.php\">Open WordPress Setup</a></p></body></html>';\n",
                encoding="utf-8",
            )
        if not install_php.exists():
            install_php.write_text(
                "<?php\nheader('Content-Type: text/html; charset=utf-8');\n"
                f"$siteName = {site['name']!r};\n"
                "echo '<!doctype html><html><head><title>WordPress Setup</title></head>"
                "<body style=\"font-family:system-ui,sans-serif;background:#f0f0f1;padding:48px 16px;\">"
                "<div style=\"max-width:560px;margin:0 auto;background:#fff;padding:28px;border:1px solid #dcdcde;border-radius:8px;\">"
                "<h2>WordPress 5-Minute Setup</h2><p>Site: <strong>' . htmlspecialchars($siteName) . '</strong></p>"
                "<p>Your local PHP + SQLite WordPress runtime is active.</p>"
                "<p><a href=\"/\" style=\"color:#2271b1;font-weight:600;\">View Site &rarr;</a></p></div></body></html>';\n",
                encoding="utf-8",
            )
        self._ensure_sqlite_db(site)
        log_file = site_dir / "logs" / "php-server.log"
        log_file.write_text(f"[{utc_now()}] WordPress workspace provisioned ({site['databaseMode']}).\n", encoding="utf-8")
        site["provisioned"] = True
        site["status"] = "running"
        self._start_php_if_available(site)
        self._save_sites(sites)
        return {
            "site": site,
            "siteUrl": f"http://{site['domain']}:{site['port']}",
            "adminUser": "pinwp",
            "adminPassword": f"pinwp-{secrets.token_hex(5)}!",
        }

    def _start_php_if_available(self, site: dict[str, Any]) -> None:
        php_bin = _find_tool("php", "php/php.exe")
        if not php_bin or site["id"] in self.processes:
            return
        log_path = self._site_dir(site) / "logs" / "php-server.log"
        log_handle = open(log_path, "ab")
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        proc = subprocess.Popen(
            [php_bin, "-S", f"127.0.0.1:{site['port']}", "-t", str(self._site_dir(site) / "public")],
            stdout=log_handle,
            stderr=subprocess.STDOUT,
            creationflags=creationflags,
        )
        self.processes[site["id"]] = proc

    def start_site(self, site_id: str) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        if not site["provisioned"]:
            raise ValueError("Install WordPress before starting this site.")
        self._start_php_if_available(site)
        site["status"] = "running"
        self._save_sites(sites)
        return site

    def stop_site(self, site_id: str) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        proc = self.processes.pop(site_id, None)
        if proc and proc.poll() is None:
            proc.terminate()
        site["status"] = "stopped"
        self._save_sites(sites)
        return site

    def shutdown_all(self) -> None:
        for site_id in list(self.processes.keys()):
            proc = self.processes.pop(site_id, None)
            if proc and proc.poll() is None:
                proc.terminate()

    def database_query(self, site_id: str, sql: str, allow_write: bool) -> dict[str, Any]:
        _, site = self._get_site(site_id)
        trimmed = sql.strip()
        if not trimmed:
            raise ValueError("Enter a SQL query.")
        is_write = bool(re.match(r"^(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE)\b", trimmed, re.I))
        if is_write and not allow_write:
            raise ValueError("Write SQL requires enabling 'Allow write SQL for this run'.")

        db_path = self._ensure_sqlite_db(site)
        if trimmed.upper().startswith("SHOW TABLES"):
            trimmed = "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
        with sqlite3.connect(db_path) as conn:
            cur = conn.cursor()
            cur.execute(trimmed)
            if cur.description:
                cols = [d[0] for d in cur.description]
                rows = cur.fetchall()
                return {"output": format_rows(cols, rows), "rowsAffected": len(rows)}
            conn.commit()
            return {"output": f"Query executed ({cur.rowcount} rows affected).", "rowsAffected": cur.rowcount}

    def list_themes(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        return self._load_site_meta(site)["themes"]

    def activate_theme(self, site_id: str, slug: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        found = False
        for theme in meta["themes"]:
            is_target = theme["slug"] == slug
            theme["active"] = is_target
            if is_target:
                found = True
        if not found:
            raise ValueError(f"Theme '{slug}' not found.")
        self._save_site_meta(site, meta)
        db_path = self._ensure_sqlite_db(site)
        with sqlite3.connect(db_path) as conn:
            conn.execute("INSERT OR REPLACE INTO wp_options (option_name, option_value) VALUES ('stylesheet', ?)", (slug,))
            conn.execute("INSERT OR REPLACE INTO wp_options (option_name, option_value) VALUES ('template', ?)", (slug,))
            conn.commit()
        return meta["themes"]

    def customize_theme(self, site_id: str, slug: str, updates: dict[str, Any]) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        for theme in meta["themes"]:
            if theme["slug"] == slug:
                for key in ("tokens", "styleCss", "themeJson", "functionsPhp", "name", "description"):
                    if key in updates:
                        theme[key] = updates[key]
                self._save_site_meta(site, meta)
                return meta["themes"]
        raise ValueError(f"Theme '{slug}' not found.")

    def install_theme(self, site_id: str, theme: dict[str, Any]) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        slug = slugify(theme.get("slug") or theme.get("name") or "custom-theme")
        if any(t["slug"] == slug for t in meta["themes"]):
            raise ValueError(f"Theme '{slug}' is already installed.")
        new_theme = {
            **DEFAULT_THEMES[0],
            **theme,
            "slug": slug,
            "active": False,
        }
        meta["themes"].append(new_theme)
        self._save_site_meta(site, meta)
        return meta["themes"]

    def delete_theme(self, site_id: str, slug: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        target = next((t for t in meta["themes"] if t["slug"] == slug), None)
        if not target:
            raise ValueError(f"Theme '{slug}' not found.")
        if target.get("active"):
            raise ValueError("Cannot delete the currently active theme.")
        meta["themes"] = [t for t in meta["themes"] if t["slug"] != slug]
        shutil.rmtree(self._site_dir(site) / "public" / "wp-content" / "themes" / slug, ignore_errors=True)
        self._save_site_meta(site, meta)
        return meta["themes"]

    def list_plugins(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        return self._load_site_meta(site)["plugins"]

    def toggle_plugin(self, site_id: str, slug: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        for plugin in meta["plugins"]:
            if plugin["slug"] == slug:
                plugin["active"] = not plugin.get("active", False)
                self._save_site_meta(site, meta)
                return meta["plugins"]
        raise ValueError(f"Plugin '{slug}' not found.")

    def customize_plugin(self, site_id: str, slug: str, updates: dict[str, Any]) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        for plugin in meta["plugins"]:
            if plugin["slug"] == slug:
                for key in ("settings", "phpCode", "name", "description", "active"):
                    if key in updates:
                        plugin[key] = updates[key]
                self._save_site_meta(site, meta)
                return meta["plugins"]
        raise ValueError(f"Plugin '{slug}' not found.")

    def install_plugin(self, site_id: str, plugin: dict[str, Any]) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        slug = slugify(plugin.get("slug") or plugin.get("name") or "custom-plugin")
        if any(p["slug"] == slug for p in meta["plugins"]):
            raise ValueError(f"Plugin '{slug}' is already installed.")
        new_plugin = {
            **DEFAULT_PLUGINS[1],
            **plugin,
            "slug": slug,
            "active": bool(plugin.get("active", True)),
        }
        meta["plugins"].append(new_plugin)
        self._save_site_meta(site, meta)
        return meta["plugins"]

    def delete_plugin(self, site_id: str, slug: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        meta["plugins"] = [p for p in meta["plugins"] if p["slug"] != slug]
        shutil.rmtree(self._site_dir(site) / "public" / "wp-content" / "plugins" / slug, ignore_errors=True)
        self._save_site_meta(site, meta)
        return meta["plugins"]

    def list_snapshots(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        return self._load_site_meta(site).get("snapshots", [])

    def create_snapshot(self, site_id: str, name: str) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        snap_id = f"snap-{secrets.token_hex(4)}"
        snap_path = self._site_dir(site) / "snapshots" / f"{snap_id}.zip"
        with zipfile.ZipFile(snap_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for folder_name in ("public", "database"):
                folder = self._site_dir(site) / folder_name
                if folder.exists():
                    for file in folder.rglob("*"):
                        if file.is_file():
                            zf.write(file, file.relative_to(self._site_dir(site)))
        snap = {
            "id": snap_id,
            "name": name.strip() or f"Snapshot {len(meta.get('snapshots', [])) + 1}",
            "createdAt": utc_now(),
            "path": str(snap_path),
            "sizeBytes": snap_path.stat().st_size,
            "databaseMode": site["databaseMode"],
        }
        meta.setdefault("snapshots", []).insert(0, snap)
        site["lastSnapshotAt"] = snap["createdAt"]
        self._save_site_meta(site, meta)
        self._save_sites(sites)
        return snap

    def restore_snapshot(self, site_id: str, snapshot_id: str) -> None:
        sites, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        snap = next((s for s in meta.get("snapshots", []) if s["id"] == snapshot_id), None)
        if not snap or not Path(snap["path"]).exists():
            raise ValueError("Snapshot archive not found.")
        with zipfile.ZipFile(snap["path"], "r") as zf:
            zf.extractall(self._site_dir(site))
        site["lastSnapshotAt"] = snap["createdAt"]
        self._save_sites(sites)

    def delete_snapshot(self, site_id: str, snapshot_id: str) -> None:
        _, site = self._get_site(site_id)
        meta = self._load_site_meta(site)
        kept = []
        for snap in meta.get("snapshots", []):
            if snap["id"] == snapshot_id:
                Path(snap["path"]).unlink(missing_ok=True)
            else:
                kept.append(snap)
        meta["snapshots"] = kept
        self._save_site_meta(site, meta)

    def export_site(self, site_id: str) -> str:
        _, site = self._get_site(site_id)
        out = self._site_dir(site) / "exports" / f"{site['slug']}-{int(time.time())}.pinwp.zip"
        with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
            for folder_name in ("public", "database"):
                folder = self._site_dir(site) / folder_name
                if folder.exists():
                    for file in folder.rglob("*"):
                        if file.is_file():
                            zf.write(file, file.relative_to(self._site_dir(site)))
        return str(out)

    def export_database_sql(self, site_id: str) -> str:
        _, site = self._get_site(site_id)
        db_path = self._ensure_sqlite_db(site)
        out = self._site_dir(site) / "exports" / f"{site['slug']}-{int(time.time())}.sql"
        with sqlite3.connect(db_path) as conn:
            dump = "\n".join(conn.iterdump())
        out.write_text(dump, encoding="utf-8")
        return str(out)

    def list_logs(self, site_id: str) -> list[dict[str, Any]]:
        _, site = self._get_site(site_id)
        logs_dir = self._site_dir(site) / "logs"
        logs_dir.mkdir(parents=True, exist_ok=True)
        items = []
        for path in sorted(logs_dir.glob("*.log")):
            stat = path.stat()
            items.append(
                {
                    "name": path.name,
                    "path": str(path),
                    "sizeBytes": stat.st_size,
                    "modifiedAt": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
                }
            )
        return items

    def read_log(self, path: str, max_bytes: int = 200_000) -> str:
        target = Path(path).resolve()
        if not target.exists():
            return "Log file not found."
        data = target.read_bytes()[-max_bytes:]
        return data.decode("utf-8", errors="replace")

    def git_status(self, site_id: str) -> dict[str, Any]:
        _, site = self._get_site(site_id)
        git_bin = shutil.which("git")
        site_dir = self._site_dir(site)
        if not git_bin:
            return {"available": False, "initialized": (site_dir / ".git").exists(), "branch": None, "dirty": False, "output": "Git binary not detected on host."}
        if not (site_dir / ".git").exists():
            return {"available": True, "initialized": False, "branch": None, "dirty": False, "output": "Not a git repository yet."}
        res = subprocess.run([git_bin, "-C", str(site_dir), "status", "-sb"], capture_output=True, text=True)
        out = (res.stdout + res.stderr).strip()
        branch = out.splitlines()[0].replace("## ", "") if out else "main"
        return {"available": True, "initialized": True, "branch": branch, "dirty": len(out.splitlines()) > 1, "output": out}

    def git_init(self, site_id: str) -> dict[str, Any]:
        _, site = self._get_site(site_id)
        git_bin = shutil.which("git")
        if not git_bin:
            raise ValueError("Git is not installed on this machine.")
        subprocess.run([git_bin, "-C", str(self._site_dir(site)), "init", "-b", "main"], check=True, capture_output=True, text=True)
        return self.git_status(site_id)

    def git_commit(self, site_id: str, message: str) -> dict[str, Any]:
        _, site = self._get_site(site_id)
        git_bin = shutil.which("git")
        if not git_bin:
            raise ValueError("Git is not installed on this machine.")
        if not message.strip():
            raise ValueError("Enter a commit message.")
        site_dir = str(self._site_dir(site))
        subprocess.run([git_bin, "-C", site_dir, "add", "."], check=True, capture_output=True, text=True)
        subprocess.run([git_bin, "-C", site_dir, "commit", "-m", message.strip()], check=True, capture_output=True, text=True)
        return self.git_status(site_id)

    def runtime_versions(self) -> dict[str, Any]:
        return json.loads(self.versions_path.read_text(encoding="utf-8"))

    def update_runtime_version(self, kind: str, key: str, install: bool) -> dict[str, Any]:
        catalog = self.runtime_versions()
        for item in catalog.get(kind, []):
            if item["key"] == key:
                if not install and item.get("bundled"):
                    raise ValueError(f"Bundled {kind} version {key} cannot be removed.")
                item["installed"] = install
                self.versions_path.write_text(json.dumps(catalog, indent=2), encoding="utf-8")
                return catalog
        raise ValueError(f"Unknown {kind} version '{key}'.")

    def complete_wp_setup(self, site_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        sites, site = self._get_site(site_id)
        title = (payload.get("siteTitle") or site["name"]).strip()
        user = (payload.get("adminUser") or site.get("adminUser") or "admin").strip()
        email = (payload.get("adminEmail") or "admin@local.test").strip()
        tagline = (payload.get("tagline") or "Just another WordPress site").strip()

        site["name"] = title
        site["adminUser"] = user
        site["tagline"] = tagline
        site["wpSetupCompleted"] = True
        site["provisioned"] = True
        site["status"] = "running"

        db_path = self._ensure_sqlite_db(site)
        with sqlite3.connect(db_path) as conn:
            conn.executemany(
                "INSERT OR REPLACE INTO wp_options (option_name, option_value) VALUES (?, ?)",
                [("blogname", title), ("blogdescription", tagline)],
            )
            conn.execute("UPDATE wp_users SET user_login = ?, user_email = ?, display_name = ? WHERE ID = 1", (user, email, user))
            conn.commit()
        self._save_sites(sites)
        return site

