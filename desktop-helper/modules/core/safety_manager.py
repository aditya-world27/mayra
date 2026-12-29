"""Safety gate preventing destructive, irreversible, sensitive, or low-confidence automation."""

from __future__ import annotations

import re
from typing import Any, Dict, Tuple

BLOCKED_PATTERNS = re.compile(
    r"\b(delete\s+all|rm\s+-rf|format\s+disk|wipe|password|passwd|cvv|credit\s+card|bank\s+otp|"
    r"captcha|bypass\s+auth|purchase|checkout|pay\s+now|place\s+order|sudo\s+rm)\b",
    re.I,
)

CONFIRM_REQUIRED_ACTIONS = {
    "click",
    "double_click",
    "type_text",
    "send_message",
    "submit_form",
    "close_window",
    "file_move",
}

MIN_CLICK_CONFIDENCE = 0.72


class SafetyManager:
    """Evaluates whether an automated action is safe, requires confirmation, or is blocked."""

    def evaluate(
        self,
        action: str,
        target: str = "",
        *,
        confidence: float = 1.0,
        user_confirmed: bool = False,
    ) -> Tuple[str, Dict[str, Any]]:
        combined = f"{action} {target}".strip()
        if BLOCKED_PATTERNS.search(combined):
            return "blocked", {
                "ok": False,
                "status": "blocked",
                "reason": "Blocked by MAYRA safety policy (destructive, credential, payment, or security-bypass action).",
            }

        if action in ("click", "double_click") and confidence < MIN_CLICK_CONFIDENCE:
            return "blocked", {
                "ok": False,
                "status": "low_confidence",
                "confidence": round(confidence, 3),
                "reason": f"Click aborted: OCR/UI confidence ({confidence:.2f}) is below safe threshold ({MIN_CLICK_CONFIDENCE:.2f}). Use AI Cursor highlight instead.",
            }

        if action in CONFIRM_REQUIRED_ACTIONS and not user_confirmed:
            return "confirm", {
                "ok": False,
                "status": "confirmation_required",
                "action": action,
                "target": target,
                "confidence": round(confidence, 3),
                "reason": f"Confirm before performing '{action}' on '{target or 'current target'}'.",
            }

        return "allow", {"ok": True, "status": "allowed"}
