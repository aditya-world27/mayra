"""Controlled smooth scroll adapter using xdotool (with safe fallback when unavailable)."""

from __future__ import annotations

import shutil
import subprocess
from typing import Any, Dict


def scroll(direction: str = "down", amount: int = 5) -> Dict[str, Any]:
    """Scrolls active window cleanly without modifying focus or stealing clicks."""
    d = direction.strip().lower()
    if d not in ("up", "down", "top", "bottom"):
        return {"ok": False, "error": f"Unsupported scroll direction: {direction}"}

    if not shutil.which("xdotool"):
        return {"ok": False, "status": "unavailable", "detail": "Install 'xdotool' for Linux scroll control."}

    try:
        if d == "top":
            subprocess.run(["xdotool", "key", "Home"], check=True, timeout=3)
        elif d == "bottom":
            subprocess.run(["xdotool", "key", "End"], check=True, timeout=3)
        else:
            btn = "4" if d == "up" else "5"
            repeats = str(max(1, min(20, int(amount))))
            subprocess.run(["xdotool", "click", "--repeat", repeats, "--delay", "35", btn], check=True, timeout=4)
        return {"ok": True, "direction": d, "amount": amount}
    except Exception as exc:
        return {"ok": False, "status": "error", "detail": str(exc)}
