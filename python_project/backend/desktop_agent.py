import base64
from datetime import datetime
import ipaddress
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import tempfile
from urllib.parse import quote_plus, urlparse
import urllib.request
import webbrowser
from zoneinfo import ZoneInfo

TZ_MAP = {
    "india": "Asia/Kolkata",
    "delhi": "Asia/Kolkata",
    "mumbai": "Asia/Kolkata",
    "japan": "Asia/Tokyo",
    "tokyo": "Asia/Tokyo",
    "usa": "America/New_York",
    "london": "Europe/London",
}

WORKSPACE_ROOT = Path.cwd().resolve()
HOME_DIR = Path.home().resolve()
PERMS_FILE = WORKSPACE_ROOT / "data" / "permissions.json"
BLOCKED_SEGMENTS = {".ssh", ".gnupg", ".aws", ".kube", ".env"}

DEFAULT_PERMISSIONS = [
    {"key": "microphone", "label": "Microphone", "status": "prompt"},
    {"key": "camera", "label": "Camera", "status": "prompt"},
    {"key": "contacts", "label": "Contacts", "status": "granted"},
    {"key": "screen_capture", "label": "Screen Capture", "status": "prompt"},
    {"key": "accessibility", "label": "Accessibility (Keyboard & Mouse)", "status": "prompt"},
    {"key": "browser_control", "label": "Browser Control", "status": "granted"},
    {"key": "file_access", "label": "File Access", "status": "prompt"},
    {"key": "application_control", "label": "Application & System Control", "status": "prompt"},
    {"key": "notifications", "label": "Notifications", "status": "prompt"},
]

APP_MAP = {
    "chrome": ["google-chrome", "chromium", "chromium-browser"],
    "google chrome": ["google-chrome", "chromium", "chromium-browser"],
    "firefox": ["firefox"],
    "vscode": ["code"],
    "vs code": ["code"],
    "code": ["code"],
    "terminal": ["x-terminal-emulator", "gnome-terminal", "xfce4-terminal", "konsole", "xterm"],
    "files": ["nautilus", "thunar", "dolphin", "nemo", "pcmanfm"],
    "file manager": ["nautilus", "thunar", "dolphin", "nemo", "pcmanfm"],
    "vlc": ["vlc"],
    "spotify": ["spotify"],
    "calculator": ["gnome-calculator", "galculator", "kcalc"],
}

ALLOWED_TERMINAL_COMMANDS = {
    "ls",
    "pwd",
    "whoami",
    "date",
    "uname",
    "df",
    "free",
    "uptime",
    "ps",
    "which",
    "echo",
    "cat",
    "head",
    "tail",
    "wc",
    "python3",
    "node",
    "git",
}

EXT_CATEGORIES = {
    "Documents": {".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xlsx", ".pptx"},
    "Images": {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"},
    "Videos": {".mp4", ".mkv", ".mov", ".avi", ".webm"},
    "Audio": {".mp3", ".wav", ".ogg", ".flac", ".m4a"},
    "Code": {".py", ".ts", ".tsx", ".js", ".jsx", ".json", ".html", ".css", ".sh"},
    "Archives": {".zip", ".tar", ".gz", ".7z", ".rar"},
}


class PermissionStore:
    def __init__(self):
        self.entries = {d["key"]: dict(d) for d in DEFAULT_PERMISSIONS}
        self._load()

    def _load(self):
        if PERMS_FILE.exists():
            try:
                data = json.loads(PERMS_FILE.read_text(encoding="utf-8"))
                if isinstance(data, list):
                    for item in data:
                        k = item.get("key")
                        s = item.get("status")
                        if k in self.entries and s in ("granted", "denied", "prompt"):
                            self.entries[k]["status"] = s
            except Exception:
                pass

    def _save(self):
        try:
            PERMS_FILE.parent.mkdir(parents=True, exist_ok=True)
            PERMS_FILE.write_text(json.dumps(self.list(), indent=2), encoding="utf-8")
        except Exception:
            pass

    def list(self):
        return [self.entries[d["key"]] for d in DEFAULT_PERMISSIONS]

    def set_status(self, key: str, status: str):
        if key not in self.entries or status not in ("granted", "denied", "prompt"):
            return None
        self.entries[key]["status"] = status
        self._save()
        return self.entries[key]

    def check(self, key: str):
        entry = self.entries.get(key)
        if entry and entry.get("status") == "granted":
            return True, None
        label = entry["label"] if entry else key
        return False, f"{label} permission is required. Grant it in Integrations -> Permission Manager."


class DesktopAgent:
    """
    Secure desktop automation agent with persistent permission checks,
    real Kali Linux tools (xdotool, wmctrl, wpctl, pactl, playerctl, scrot, tesseract, mss, playwright, pypdf),
    scoped file operations, and webpage reading.
    """

    def __init__(self):
        self.permissions = PermissionStore()

    def detect_capabilities(self) -> dict:
        has_gui = os.name == "nt" or bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"))
        bins = [
            "xdg-open",
            "xdotool",
            "wmctrl",
            "wpctl",
            "pactl",
            "playerctl",
            "scrot",
            "import",
            "tesseract",
            "google-chrome",
            "firefox",
            "code",
            "pkill",
        ]
        tools = {b: bool(shutil.which(b)) for b in bins}
        try:
            import playwright  # noqa: F401
            tools["playwright"] = True
        except Exception:
            tools["playwright"] = False
        try:
            import mss  # noqa: F401
            tools["mss"] = True
        except Exception:
            tools["mss"] = False
        return {
            "platform": os.name,
            "hasGuiDisplay": has_gui,
            "tools": tools,
        }

    def _resolve_safe_path(self, target_path: str) -> tuple[bool, Path | None, str | None]:
        raw = (target_path or ".").strip()
        shortcuts = {
            "downloads": HOME_DIR / "Downloads",
            "my downloads": HOME_DIR / "Downloads",
            "documents": HOME_DIR / "Documents",
            "desktop": HOME_DIR / "Desktop",
            "pictures": HOME_DIR / "Pictures",
            "music": HOME_DIR / "Music",
            "videos": HOME_DIR / "Videos",
            "home": HOME_DIR,
            "python project": WORKSPACE_ROOT / "python_project",
            "workspace": WORKSPACE_ROOT,
        }
        lower = raw.lower().rstrip("/")
        if lower in shortcuts:
            resolved = shortcuts[lower].resolve()
        elif raw.startswith("~"):
            resolved = Path(raw).expanduser().resolve()
        elif Path(raw).is_absolute():
            resolved = Path(raw).resolve()
        else:
            resolved = (WORKSPACE_ROOT / raw).resolve()

        allowed = (
            resolved == WORKSPACE_ROOT
            or WORKSPACE_ROOT in resolved.parents
            or resolved == HOME_DIR
            or HOME_DIR in resolved.parents
        )
        if not allowed:
            return False, None, "Path outside workspace/home directory."
        if any(part in BLOCKED_SEGMENTS for part in resolved.parts):
            return False, None, "Blocked sensitive path."
        return True, resolved, None

    def _search_desktop_entries(self, query: str) -> list[dict]:
        q = query.strip().lower()
        dirs = [
            Path("/usr/share/applications"),
            Path("/usr/local/share/applications"),
            HOME_DIR / ".local/share/applications",
        ]
        matches = []
        for d in dirs:
            if not d.is_dir():
                continue
            for entry in d.glob("*.desktop"):
                try:
                    txt = entry.read_text(encoding="utf-8", errors="ignore")
                    name_m = re.search(r"^Name=(.+)$", txt, re.M)
                    exec_m = re.search(r"^Exec=(.+)$", txt, re.M)
                    name = name_m.group(1).strip() if name_m else entry.stem
                    exec_cmd = exec_m.group(1).strip() if exec_m else ""
                    exec_clean = re.sub(r"\s+%[fFuUdDnNickvm]", "", exec_cmd).strip()
                    if not q or q in name.lower() or q in entry.stem.lower():
                        matches.append({"name": name, "desktopId": entry.stem, "exec": exec_clean})
                except Exception:
                    continue
        return matches[:25]

    def open_youtube_song(self, query: str) -> dict:
        ok, err = self.permissions.check("browser_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        url = f"https://www.youtube.com/results?search_query={quote_plus(query)}"
        caps = self.detect_capabilities()
        if caps["hasGuiDisplay"]:
            webbrowser.open(url)
            return {"ok": True, "status": "verified", "url": url, "query": query}
        return {"ok": False, "status": "environment_restricted", "url": url, "detail": "Headless host; returned URL."}

    def open_whatsapp(self, phone: str, message: str) -> dict:
        ok, err = self.permissions.check("contacts")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        digits = "".join(ch for ch in phone if ch.isdigit())
        encoded = quote_plus(message)
        url = (
            f"https://wa.me/{digits}?text={encoded}"
            if digits
            else f"https://web.whatsapp.com/send?text={encoded}"
        )
        caps = self.detect_capabilities()
        if caps["hasGuiDisplay"]:
            webbrowser.open(url)
            return {"ok": True, "status": "verified", "url": url}
        return {"ok": False, "status": "environment_restricted", "url": url, "detail": "Headless host; returned URL."}

    def search_web(self, query: str) -> dict:
        ok, err = self.permissions.check("browser_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        url = f"https://www.google.com/search?q={quote_plus(query)}"
        caps = self.detect_capabilities()
        if caps["hasGuiDisplay"]:
            webbrowser.open(url)
            return {"ok": True, "status": "verified", "url": url, "query": query}
        return {"ok": False, "status": "environment_restricted", "url": url, "detail": "Headless host."}

    def playwright_browse(self, url: str, action: str = "read", selector: str = "") -> dict:
        ok, err = self.permissions.check("browser_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        parsed = urlparse(url if url.startswith(("http://", "https://")) else f"https://{url}")
        host = (parsed.hostname or "").lower()
        if not host or host in ("localhost", "127.0.0.1", "::1") or host.endswith((".local", ".internal")):
            return {"ok": False, "status": "invalid_input", "detail": "Blocked local/private host."}
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local:
                return {"ok": False, "status": "invalid_input", "detail": "Blocked private IP."}
        except ValueError:
            pass
        try:
            from playwright.sync_api import sync_playwright
        except Exception as exc:
            return {"ok": False, "status": "environment_restricted", "detail": f"Playwright unavailable: {exc}"}

        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page()
                page.goto(parsed.geturl(), timeout=12000, wait_until="domcontentloaded")
                title = page.title()
                if action == "click" and selector:
                    page.locator(selector).first.click(timeout=5000)
                text = page.inner_text("body")[:5000]
                final_url = page.url
                browser.close()
                return {"ok": True, "status": "verified", "url": final_url, "title": title, "excerpt": text}
        except Exception as exc:
            return {"ok": False, "status": "environment_restricted", "detail": f"Playwright launch failed: {exc}"}

    def read_webpage(self, raw_url: str) -> dict:
        ok, err = self.permissions.check("browser_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        parsed = urlparse(raw_url if raw_url.startswith(("http://", "https://")) else f"https://{raw_url}")
        host = (parsed.hostname or "").lower()
        if not host or host in ("localhost", "127.0.0.1", "::1") or host.endswith((".local", ".internal")):
            return {"ok": False, "status": "invalid_input", "detail": "Blocked local/private host."}
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local:
                return {"ok": False, "status": "invalid_input", "detail": "Blocked private IP."}
        except ValueError:
            pass
        req = urllib.request.Request(
            parsed.geturl(),
            headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) MAYRA/3.0"},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            html = resp.read().decode("utf-8", errors="ignore")
        title_m = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
        title = re.sub(r"\s+", " ", title_m.group(1)).strip() if title_m else host
        clean = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.IGNORECASE | re.DOTALL)
        clean = re.sub(r"<[^>]+>", " ", clean)
        clean = re.sub(r"\s+", " ", clean).strip()[:7000]
        return {"ok": True, "status": "verified", "url": parsed.geturl(), "title": title, "excerpt": clean}

    def open_app(self, app_name: str, target_arg: str = "") -> dict:
        ok, err = self.permissions.check("application_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        if not caps["hasGuiDisplay"]:
            return {"ok": False, "status": "environment_restricted", "detail": "No GUI display detected."}
        candidates = APP_MAP.get(app_name.strip().lower(), [re.sub(r"[^a-z0-9_-]", "", app_name.lower())])
        for bin_name in candidates:
            if bin_name and shutil.which(bin_name):
                args = [bin_name] + ([target_arg] if target_arg else [])
                proc = subprocess.Popen(args, start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return {"ok": True, "status": "verified", "detail": f"Launched {bin_name} (PID {proc.pid})."}
        desktop_matches = self._search_desktop_entries(app_name)
        if desktop_matches:
            parts = shlex.split(desktop_matches[0]["exec"])
            if parts and shutil.which(parts[0]):
                proc = subprocess.Popen(parts, start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return {"ok": True, "status": "verified", "detail": f"Launched {desktop_matches[0]['name']} (PID {proc.pid})."}
        return {"ok": False, "status": "environment_restricted", "detail": f"App not found: {app_name}"}

    def search_apps(self, query: str) -> dict:
        matches = self._search_desktop_entries(query)
        return {"ok": True, "status": "verified", "matches": matches}

    def close_app(self, app_name: str) -> dict:
        ok, err = self.permissions.check("application_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        if not caps["hasGuiDisplay"]:
            return {"ok": False, "status": "environment_restricted", "detail": "No GUI display detected."}
        candidates = APP_MAP.get(app_name.strip().lower(), [re.sub(r"[^a-z0-9_-]", "", app_name.lower())])
        if shutil.which("wmctrl"):
            try:
                subprocess.run(["wmctrl", "-c", app_name.strip()], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"Closed window matching '{app_name}'."}
            except Exception:
                pass
        for bin_name in candidates:
            if bin_name and shutil.which("pkill"):
                res = subprocess.run(["pkill", "-x", bin_name], timeout=3)
                if res.returncode == 0:
                    return {"ok": True, "status": "verified", "detail": f"Stopped process {bin_name}."}
        return {"ok": False, "status": "environment_restricted", "detail": f"Could not close {app_name}."}

    def window_control(self, action: str, target: str = "") -> dict:
        ok, err = self.permissions.check("accessibility")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        if not caps["hasGuiDisplay"]:
            return {"ok": False, "status": "environment_restricted", "detail": "Requires GUI display."}
        if action in ("switch_window", "focus") and target and caps["tools"].get("wmctrl"):
            subprocess.run(["wmctrl", "-a", target], check=False, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Focused window '{target}'."}
        if not caps["tools"].get("xdotool"):
            return {"ok": False, "status": "environment_restricted", "detail": "Requires xdotool."}
        combo_map = {
            "minimize": "Super_L+h",
            "maximize": "Alt+F10",
            "show_desktop": "Super_L+d",
            "nav_back": "Alt+Left",
            "nav_forward": "Alt+Right",
            "next_tab": "ctrl+Tab",
            "prev_tab": "ctrl+Shift+Tab",
            "close_tab": "ctrl+w",
        }
        combo = combo_map.get(action)
        if not combo:
            return {"ok": False, "status": "invalid_input", "detail": f"Unknown window action: {action}"}
        subprocess.run(["xdotool", "key", combo], check=True, timeout=3)
        return {"ok": True, "status": "verified", "detail": f"Executed {action} ({combo})."}

    def input_control(self, action: str, x: int = 0, y: int = 0, text: str = "", key_combo: str = "", scroll_delta: int = 3) -> dict:
        ok, err = self.permissions.check("accessibility")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        if not caps["hasGuiDisplay"] or not caps["tools"].get("xdotool"):
            return {"ok": False, "status": "environment_restricted", "detail": "Requires GUI display and xdotool."}
        if action == "click":
            subprocess.run(["xdotool", "mousemove", str(int(x)), str(int(y)), "click", "1"], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Clicked ({x}, {y})."}
        if action == "double_click":
            subprocess.run(["xdotool", "mousemove", str(int(x)), str(int(y)), "click", "--repeat", "2", "1"], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Double-clicked ({x}, {y})."}
        if action == "right_click":
            subprocess.run(["xdotool", "mousemove", str(int(x)), str(int(y)), "click", "3"], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Right-clicked ({x}, {y})."}
        if action in ("scroll", "scroll_up", "scroll_down"):
            btn = "4" if action == "scroll_up" or scroll_delta < 0 else "5"
            reps = str(max(1, min(20, abs(int(scroll_delta)))))
            subprocess.run(["xdotool", "click", "--repeat", reps, btn], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Scrolled {reps} steps."}
        if action == "type" and text:
            subprocess.run(["xdotool", "type", "--delay", "20", "--", text], check=True, timeout=5)
            return {"ok": True, "status": "verified", "detail": f"Typed {len(text)} chars."}
        if action == "key" and key_combo:
            safe_combo = re.sub(r"[^a-zA-Z0-9_+]", "", key_combo)
            subprocess.run(["xdotool", "key", safe_combo], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Pressed {safe_combo}."}
        return {"ok": False, "status": "invalid_input", "detail": "Unsupported desktop input action."}

    def media_control(self, action: str, value: int = 50, device: str = "") -> dict:
        ok, err = self.permissions.check("application_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        has_wpctl = caps["tools"].get("wpctl")
        has_pactl = caps["tools"].get("pactl")
        has_player = caps["tools"].get("playerctl")
        pct = max(0, min(150, int(value)))

        if action in ("volume_up", "volume_down", "volume_set", "mute", "unmute"):
            if has_wpctl:
                if action == "volume_up":
                    subprocess.run(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", "10%+"], check=True, timeout=3)
                elif action == "volume_down":
                    subprocess.run(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", "10%-"], check=True, timeout=3)
                elif action == "volume_set":
                    subprocess.run(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{min(100, pct)}%"], check=True, timeout=3)
                elif action == "mute":
                    subprocess.run(["wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "1"], check=True, timeout=3)
                else:
                    subprocess.run(["wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "0"], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"PipeWire {action} executed."}
            if has_pactl:
                if action == "volume_up":
                    subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", "+10%"], check=True, timeout=3)
                elif action == "volume_down":
                    subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", "-10%"], check=True, timeout=3)
                elif action == "volume_set":
                    subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{min(100, pct)}%"], check=True, timeout=3)
                elif action == "mute":
                    subprocess.run(["pactl", "set-sink-mute", "@DEFAULT_SINK@", "1"], check=True, timeout=3)
                else:
                    subprocess.run(["pactl", "set-sink-mute", "@DEFAULT_SINK@", "0"], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"PulseAudio {action} executed."}
            return {"ok": False, "status": "environment_restricted", "detail": "Neither wpctl nor pactl audio control utility is available."}

        if action == "mic_volume":
            if has_wpctl:
                subprocess.run(["wpctl", "set-volume", "@DEFAULT_AUDIO_SOURCE@", f"{min(100, pct)}%"], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"Mic volume set to {min(100, pct)}%."}
            if has_pactl:
                subprocess.run(["pactl", "set-source-volume", "@DEFAULT_SOURCE@", f"{min(100, pct)}%"], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"Mic volume set to {min(100, pct)}%."}
            return {"ok": False, "status": "environment_restricted", "detail": "No wpctl/pactl available for microphone control."}

        if action == "list_audio_devices":
            if has_pactl:
                out = subprocess.run(["pactl", "list", "short", "sinks"], capture_output=True, text=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": out.stdout.strip() or "No sinks listed."}
            return {"ok": False, "status": "environment_restricted", "detail": "pactl unavailable to enumerate audio devices."}

        if action == "switch_audio_output" and device:
            if has_pactl:
                safe_dev = re.sub(r"[^a-zA-Z0-9_.:-]", "", device)
                subprocess.run(["pactl", "set-default-sink", safe_dev], check=True, timeout=3)
                return {"ok": True, "status": "verified", "detail": f"Switched default sink to {safe_dev}."}
            return {"ok": False, "status": "environment_restricted", "detail": "pactl unavailable."}

        if action in ("play_pause", "next", "previous", "stop"):
            if not has_player:
                return {"ok": False, "status": "environment_restricted", "detail": "playerctl MPRIS controller is not installed."}
            cmd_map = {"play_pause": "play-pause", "next": "next", "previous": "previous", "stop": "stop"}
            subprocess.run(["playerctl", cmd_map[action]], check=True, timeout=3)
            return {"ok": True, "status": "verified", "detail": f"Media {action} executed via playerctl."}

        return {"ok": False, "status": "invalid_input", "detail": f"Unsupported media action: {action}"}

    def capture_screen(self) -> dict:
        ok, err = self.permissions.check("screen_capture")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        caps = self.detect_capabilities()
        if not caps["hasGuiDisplay"]:
            return {"ok": False, "status": "environment_restricted", "detail": "Requires GUI display for native screen capture."}
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tmp_path = tf.name
        try:
            captured = False
            if caps["tools"].get("scrot"):
                subprocess.run(["scrot", tmp_path], check=True, timeout=4)
                captured = True
            elif caps["tools"].get("mss"):
                import mss
                import mss.tools
                with mss.mss() as sct:
                    shot = sct.grab(sct.monitors[0])
                    mss.tools.to_png(shot.rgb, shot.size, output=tmp_path)
                captured = True
            if not captured:
                return {"ok": False, "status": "environment_restricted", "detail": "Requires scrot or mss with GUI display."}

            ocr_text = ""
            if caps["tools"].get("tesseract"):
                out = subprocess.run(["tesseract", tmp_path, "stdout", "--psm", "6"], capture_output=True, text=True, timeout=8)
                ocr_text = out.stdout.strip()[:4000]
            b64 = base64.b64encode(Path(tmp_path).read_bytes()).decode("ascii")
            return {"ok": True, "status": "verified", "ocrText": ocr_text, "imageBase64": b64}
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)

    def extract_pdf_text(self, target_path: str) -> dict:
        ok, err = self.permissions.check("file_access")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        valid, resolved, err = self._resolve_safe_path(target_path)
        if not valid or resolved is None:
            return {"ok": False, "status": "invalid_input", "detail": err}
        if not resolved.is_file():
            return {"ok": False, "status": "invalid_input", "detail": "PDF file not found."}
        try:
            from pypdf import PdfReader
            reader = PdfReader(str(resolved))
            text = "\n".join(page.extract_text() or "" for page in reader.pages[:25]).strip()
            return {"ok": True, "status": "verified", "path": str(resolved), "pages": len(reader.pages), "text": text[:16000]}
        except Exception as exc:
            return {"ok": False, "status": "environment_restricted", "detail": f"PDF extraction failed: {exc}"}

    def scoped_file(self, operation: str, target_path: str, content: str = "", dest_path: str = "", query: str = "") -> dict:
        ok, err = self.permissions.check("file_access")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        valid, resolved, err = self._resolve_safe_path(target_path)
        if not valid or resolved is None:
            return {"ok": False, "status": "invalid_input", "detail": err}

        if operation == "list":
            if not resolved.exists():
                return {"ok": False, "status": "invalid_input", "detail": "Directory not found."}
            entries = [f"{'[DIR]' if e.is_dir() else '[FILE]'} {e.name}" for e in sorted(resolved.iterdir())[:80]]
            return {"ok": True, "status": "verified", "path": str(resolved), "entries": entries}

        if operation == "search":
            needle = (query or "").strip().lower()
            if not needle:
                return {"ok": False, "status": "invalid_input", "detail": "Search query is required."}
            matches = []
            for root, dirs, files in os.walk(resolved):
                dirs[:] = [d for d in dirs if d not in BLOCKED_SEGMENTS and d not in ("node_modules", ".git")]
                for name in files + dirs:
                    if needle in name.lower():
                        matches.append(os.path.join(root, name))
                        if len(matches) >= 40:
                            return {"ok": True, "status": "verified", "path": str(resolved), "matches": matches}
            return {"ok": True, "status": "verified", "path": str(resolved), "matches": matches}

        if operation == "read":
            if not resolved.is_file():
                return {"ok": False, "status": "invalid_input", "detail": "File not found."}
            if resolved.suffix.lower() == ".pdf":
                return self.extract_pdf_text(str(resolved))
            return {"ok": True, "status": "verified", "path": str(resolved), "content": resolved.read_text(encoding="utf-8", errors="ignore")[:12000]}

        if operation == "write":
            resolved.parent.mkdir(parents=True, exist_ok=True)
            resolved.write_text(content, encoding="utf-8")
            return {"ok": True, "status": "verified", "path": str(resolved), "bytes": resolved.stat().st_size}

        if operation == "mkdir":
            resolved.mkdir(parents=True, exist_ok=True)
            return {"ok": True, "status": "verified", "path": str(resolved)}

        if operation in ("rename", "move"):
            ok2, dest_resolved, err2 = self._resolve_safe_path(dest_path)
            if not ok2 or dest_resolved is None:
                return {"ok": False, "status": "invalid_input", "detail": err2 or "Invalid destination."}
            if not resolved.exists():
                return {"ok": False, "status": "invalid_input", "detail": "Source path not found."}
            dest_resolved.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(resolved), str(dest_resolved))
            return {"ok": True, "status": "verified", "from": str(resolved), "to": str(dest_resolved)}

        if operation == "open":
            caps = self.detect_capabilities()
            if not caps["hasGuiDisplay"] or not caps["tools"].get("xdg-open"):
                return {"ok": False, "status": "environment_restricted", "detail": f"Resolved {resolved}, requires GUI xdg-open."}
            subprocess.Popen(["xdg-open", str(resolved)], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return {"ok": True, "status": "verified", "path": str(resolved), "detail": f"Opened {resolved.name}"}

        if operation == "organize":
            if not resolved.is_dir():
                return {"ok": False, "status": "invalid_input", "detail": "Target must be a directory."}
            moved = 0
            for item in list(resolved.iterdir()):
                if not item.is_file():
                    continue
                ext = item.suffix.lower()
                folder_name = next((cat for cat, exts in EXT_CATEGORIES.items() if ext in exts), None)
                if folder_name:
                    target_dir = resolved / folder_name
                    target_dir.mkdir(exist_ok=True)
                    shutil.move(str(item), str(target_dir / item.name))
                    moved += 1
            return {"ok": True, "status": "verified", "path": str(resolved), "detail": f"Organized {moved} files."}

        return {"ok": False, "status": "invalid_input", "detail": "Unsupported file operation."}

    def execute_terminal_command(self, command: str) -> dict:
        ok, err = self.permissions.check("application_control")
        if not ok:
            return {"ok": False, "status": "permission_denied", "detail": err}
        if not command or any(tok in command for tok in (";", "&&", "||", "|", ">", "<", "`", "$(")):
            return {"ok": False, "status": "invalid_input", "detail": "Shell chaining/redirection operators are blocked."}
        try:
            parts = shlex.split(command.strip())
        except ValueError:
            return {"ok": False, "status": "invalid_input", "detail": "Malformed command."}
        if not parts or parts[0] not in ALLOWED_TERMINAL_COMMANDS:
            return {"ok": False, "status": "invalid_input", "detail": f"Command '{parts[0] if parts else ''}' is not in the safe allowlist."}
        res = subprocess.run(parts, cwd=str(WORKSPACE_ROOT), capture_output=True, text=True, timeout=6, shell=False)
        return {
            "ok": res.returncode == 0,
            "status": "verified" if res.returncode == 0 else "invalid_input",
            "stdout": res.stdout[:4000],
            "stderr": res.stderr[:1500],
        }

    def get_world_time(self, location: str) -> dict:
        tz_name = TZ_MAP.get(location.strip().lower(), "Asia/Kolkata")
        now = datetime.now(ZoneInfo(tz_name))
        return {
            "location": location,
            "timezone": tz_name,
            "formatted_time": now.strftime("%a, %d %b %Y %I:%M:%S %p"),
        }
