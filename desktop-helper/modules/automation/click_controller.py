"""Safety-gated click adapter enforcing confidence thresholds & user confirmation."""

from __future__ import annotations

import shutil
import subprocess
from typing import Any, Dict

from ..core.safety_manager import SafetyManager


class ClickController:
    """Refuses uncertain OCR clicks and blocks sensitive targets until explicitly confirmed."""

    def __init__(self, safety: SafetyManager) -> None:
        self.safety = safety

    def click(
        self,
        x: int,
        y: int,
        *,
        target_label: str = "",
        confidence: float = 0.0,
        user_confirmed: bool = False,
    ) -> Dict[str, Any]:
        verdict, payload = self.safety.evaluate(
            "click", target_label, confidence=confidence, user_confirmed=user_confirmed
        )
        if verdict != "allow":
            return payload

        if not shutil.which("xdotool"):
            return {"ok": False, "status": "unavailable", "detail": "Install 'xdotool' for X11 mouse clicks."}

        try:
            subprocess.run(["xdotool", "mousemove", str(int(x)), str(int(y)), "click", "1"], check=True, timeout=3)
            return {"ok": True, "status": "executed", "x": int(x), "y": int(y), "target": target_label}
        except Exception as exc:
            return {"ok": False, "status": "error", "detail": str(exc)}
