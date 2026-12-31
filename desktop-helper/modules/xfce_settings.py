"""
MAYRA AI — Safe XFCE Settings & Wallpaper Helper (Kali Linux XFCE)

Uses strictly allowlisted xfconf-query channels/properties with list-based subprocess
calls (never shell=True). Validates wallpaper file paths and extensions before applying.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".svg", ".bmp"}

# Strictly allowlisted (channel, property, allowed_types_or_values)
ALLOWED_XFCE_SETTINGS: Dict[str, Tuple[str, str, Optional[List[str]]]] = {
    "panel_autohide": ("xfce4-panel", "/panels/panel-1/autohide-behavior", ["0", "1", "2"]),
    "panel_size": ("xfce4-panel", "/panels/panel-1/size", None),
    "theme_name": ("xsettings", "/Net/ThemeName", None),
    "icon_theme": ("xsettings", "/Net/IconThemeName", None),
    "font_name": ("xsettings", "/Gtk/FontName", None),
    "cursor_theme": ("xsettings", "/Gtk/CursorThemeName", None),
    "compositor_enabled": ("xfwm4", "/general/use_compositing", ["true", "false"]),
    "workspace_count": ("xfwm4", "/general/workspace_count", ["1", "2", "3", "4", "5", "6", "8"]),
}


def _default_run(cmd: List[str], timeout: float = 5.0) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)


def _is_safe_wallpaper_path(raw_path: str) -> Tuple[bool, str, Optional[Path]]:
    if not raw_path or not isinstance(raw_path, str):
        return False, "Wallpaper path is required.", None
    candidate = Path(raw_path).expanduser()
    try:
        resolved = candidate.resolve(strict=False)
    except Exception:
        return False, "Invalid wallpaper path.", None
    if resolved.suffix.lower() not in ALLOWED_IMAGE_EXTS:
        return False, f"Unsupported image extension '{resolved.suffix}'. Allowed: {sorted(ALLOWED_IMAGE_EXTS)}", None
    home = Path.home().resolve()
    allowed_roots = [home, Path("/usr/share/backgrounds").resolve(), Path("/usr/share/images").resolve()]
    if not any(resolved == root or str(resolved).startswith(str(root) + "/") for root in allowed_roots):
        return False, "Wallpaper path must be inside your home directory or /usr/share/backgrounds.", None
    if not resolved.exists() or not resolved.is_file():
        return False, f"Wallpaper file not found: {resolved}", None
    return True, "ok", resolved


def list_backdrop_properties(runner: Callable[..., subprocess.CompletedProcess[str]] = _default_run) -> List[str]:
    if not shutil.which("xfconf-query"):
        return []
    proc = runner(["xfconf-query", "-c", "xfce4-desktop", "-l"], timeout=4.0)
    if proc.returncode != 0:
        return []
    return [line.strip() for line in (proc.stdout or "").splitlines() if line.strip().endswith("/last-image")]


def set_wallpaper(
    image_path: str,
    runner: Callable[..., subprocess.CompletedProcess[str]] = _default_run,
    check_binary: Callable[[str], Optional[str]] = shutil.which,
) -> Dict[str, Any]:
    ok, msg, resolved = _is_safe_wallpaper_path(image_path)
    if not ok or resolved is None:
        return {"ok": False, "error": msg}

    if not check_binary("xfconf-query"):
        return {
            "ok": False,
            "error": "xfconf-query not available on this host (requires Kali Linux XFCE desktop).",
            "helper_required": True,
        }

    props = list_backdrop_properties(runner=runner)
    if not props:
        props = ["/backdrop/screen0/monitor0/workspace0/last-image"]

    updated: List[str] = []
    errors: List[str] = []
    for prop in props:
        proc = runner(
            ["xfconf-query", "-c", "xfce4-desktop", "-p", prop, "-s", str(resolved)],
            timeout=5.0,
        )
        if proc.returncode == 0:
            updated.append(prop)
        else:
            errors.append((proc.stderr or proc.stdout or f"exit {proc.returncode}").strip())

    if not updated:
        return {"ok": False, "error": "; ".join(errors) or "Failed to update XFCE wallpaper."}
    return {"ok": True, "wallpaper": str(resolved), "updated_properties": updated}


def get_xfce_setting(
    key: str,
    runner: Callable[..., subprocess.CompletedProcess[str]] = _default_run,
    check_binary: Callable[[str], Optional[str]] = shutil.which,
) -> Dict[str, Any]:
    spec = ALLOWED_XFCE_SETTINGS.get(str(key).strip())
    if not spec:
        return {"ok": False, "error": f"Setting '{key}' is not allowlisted.", "allowed_keys": sorted(ALLOWED_XFCE_SETTINGS.keys())}
    if not check_binary("xfconf-query"):
        return {"ok": False, "error": "xfconf-query not available on this host.", "helper_required": True}
    channel, prop, _ = spec
    proc = runner(["xfconf-query", "-c", channel, "-p", prop], timeout=4.0)
    if proc.returncode != 0:
        return {"ok": False, "key": key, "error": (proc.stderr or proc.stdout or "Failed to read setting.").strip()}
    return {"ok": True, "key": key, "channel": channel, "property": prop, "value": (proc.stdout or "").strip()}


def set_xfce_setting(
    key: str,
    value: Any,
    runner: Callable[..., subprocess.CompletedProcess[str]] = _default_run,
    check_binary: Callable[[str], Optional[str]] = shutil.which,
) -> Dict[str, Any]:
    spec = ALLOWED_XFCE_SETTINGS.get(str(key).strip())
    if not spec:
        return {"ok": False, "error": f"Setting '{key}' is not allowlisted.", "allowed_keys": sorted(ALLOWED_XFCE_SETTINGS.keys())}
    val_str = str(value).strip()
    if not val_str or len(val_str) > 120:
        return {"ok": False, "error": "Setting value must be non-empty and <= 120 chars."}
    channel, prop, allowed_values = spec
    if allowed_values is not None and val_str not in allowed_values:
        return {"ok": False, "error": f"Value '{val_str}' not allowed for '{key}'. Allowed: {allowed_values}"}
    if key in ("panel_size",) and (not val_str.isdigit() or not (16 <= int(val_str) <= 96)):
        return {"ok": False, "error": "panel_size must be an integer between 16 and 96."}
    if not check_binary("xfconf-query"):
        return {"ok": False, "error": "xfconf-query not available on this host.", "helper_required": True}
    proc = runner(["xfconf-query", "-c", channel, "-p", prop, "-s", val_str], timeout=4.0)
    if proc.returncode != 0:
        return {"ok": False, "key": key, "error": (proc.stderr or proc.stdout or "Failed to write setting.").strip()}
    return {"ok": True, "key": key, "channel": channel, "property": prop, "value": val_str}
