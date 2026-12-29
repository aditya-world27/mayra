"""Lightweight multi-monitor screen capture using MSS (with graceful fallbacks)."""

from __future__ import annotations

import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any, Dict, Optional


class ScreenCapture:
    """Captures full screen or regions lazily without polling when Vision is OFF."""

    def __init__(self) -> None:
        self._last_capture_ts: float = 0.0
        self.min_interval_sec: float = 0.8

    def is_available(self) -> bool:
        try:
            import mss  # noqa: F401
            return True
        except Exception:
            return bool(shutil.which("scrot") or shutil.which("import"))

    def capture(self, region: Optional[Dict[str, int]] = None, monitor_index: int = 1) -> Dict[str, Any]:
        now = time.monotonic()
        if now - self._last_capture_ts < self.min_interval_sec:
            return {"ok": False, "status": "rate_limited", "detail": "Capture throttled to save CPU."}
        self._last_capture_ts = now

        # Prefer lightweight MSS
        try:
            import mss
            import mss.tools

            with mss.mss() as sct:
                if region and all(k in region for k in ("left", "top", "width", "height")):
                    target = region
                else:
                    idx = min(max(monitor_index, 0), len(sct.monitors) - 1)
                    target = sct.monitors[idx]
                shot = sct.grab(target)
                out_path = Path(tempfile.gettempdir()) / f"mayra_cap_{int(time.time() * 1000)}.png"
                mss.tools.to_png(shot.rgb, shot.size, output=str(out_path))
                return {
                    "ok": True,
                    "engine": "mss",
                    "path": str(out_path),
                    "width": shot.width,
                    "height": shot.height,
                    "monitor": monitor_index,
                }
        except ImportError:
            pass
        except Exception as exc:
            return {"ok": False, "status": "error", "detail": str(exc)}

        # Fallback to scrot (X11)
        if shutil.which("scrot"):
            out_path = Path(tempfile.gettempdir()) / f"mayra_cap_{int(time.time() * 1000)}.png"
            try:
                subprocess.run(["scrot", str(out_path)], check=True, timeout=6, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return {"ok": True, "engine": "scrot", "path": str(out_path)}
            except Exception as exc:
                return {"ok": False, "status": "error", "detail": str(exc)}

        return {
            "ok": False,
            "status": "unavailable",
            "detail": "Install 'mss' (pip install -r desktop-helper/requirements-visual.txt) or 'scrot' for screen capture.",
        }
