"""Independent ON/OFF feature registry with privacy-first defaults and safe lifecycle."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any, Callable, Dict, Optional

CONFIG_PATH = Path.home() / ".config" / "mayra" / "visual_features.json"

DEFAULT_FEATURE_FLAGS: Dict[str, bool] = {
    "visual_cursor": False,
    "screen_overlay": False,
    "screen_vision": False,
    "ocr": False,
    "visual_explanation": True,
    "pc_automation": False,
    "wake_word": False,
    "mini_hud": False,
    "cursor_animation": True,
    "screen_privacy_mode": True,
}


class FeatureManager:
    """Thread-safe feature toggle & health registry that isolates optional module failures."""

    def __init__(self, config_path: Optional[Path] = None) -> None:
        self._lock = threading.Lock()
        self._config_path = config_path or CONFIG_PATH
        self._flags: Dict[str, bool] = dict(DEFAULT_FEATURE_FLAGS)
        self._status: Dict[str, Dict[str, Any]] = {}
        self._shutdown_hooks: Dict[str, Callable[[], None]] = {}
        self.load()

    def load(self) -> Dict[str, bool]:
        with self._lock:
            if self._config_path.exists():
                try:
                    raw = json.loads(self._config_path.read_text(encoding="utf-8"))
                    if isinstance(raw, dict):
                        for k in DEFAULT_FEATURE_FLAGS:
                            if isinstance(raw.get(k), bool):
                                self._flags[k] = raw[k]
                except Exception:
                    pass
            return dict(self._flags)

    def save(self) -> None:
        with self._lock:
            try:
                self._config_path.parent.mkdir(parents=True, exist_ok=True)
                self._config_path.write_text(
                    json.dumps(self._flags, indent=2) + "\n", encoding="utf-8"
                )
            except OSError:
                pass

    def is_enabled(self, key: str) -> bool:
        with self._lock:
            return bool(self._flags.get(key, False))

    def set_enabled(self, key: str, value: bool) -> Dict[str, Any]:
        if key not in DEFAULT_FEATURE_FLAGS:
            return {"ok": False, "error": f"Unknown feature key: {key}"}
        with self._lock:
            self._flags[key] = bool(value)
        self.save()
        if not value:
            self._run_shutdown_hook(key)
        return {"ok": True, "feature": key, "enabled": bool(value)}

    def record_status(
        self,
        key: str,
        available: bool,
        message: str = "ready",
        error: Optional[str] = None,
    ) -> None:
        with self._lock:
            self._status[key] = {
                "enabled": self._flags.get(key, False),
                "available": available,
                "message": message,
                "error": error,
            }

    def register_shutdown(self, key: str, fn: Callable[[], None]) -> None:
        with self._lock:
            self._shutdown_hooks[key] = fn

    def _run_shutdown_hook(self, key: str) -> None:
        hook = self._shutdown_hooks.get(key)
        if hook:
            try:
                hook()
            except Exception:
                pass

    def shutdown_all(self) -> None:
        for key in list(self._shutdown_hooks.keys()):
            self._run_shutdown_hook(key)

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "flags": dict(self._flags),
                "status": dict(self._status),
            }
