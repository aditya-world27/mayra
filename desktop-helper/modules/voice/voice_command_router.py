"""Natural Hindi, English, and Hinglish voice command router for desktop & visual tasks.

Wraps the existing mayra_desktop.py HTTP API via command_adapter and enforces
SafetyManager checks before forwarding any potentially sensitive action.
"""

from __future__ import annotations

import re
from typing import Any, Callable, Dict, Optional

from ..automation.command_adapter import call_existing_helper
from ..core.safety_manager import SafetyManager

_APP_ALIASES: Dict[str, str] = {
    "vscode": "code",
    "vs code": "code",
    "code": "code",
    "chrome": "google-chrome",
    "browser": "xdg-open",
    "firefox": "firefox",
    "terminal": "x-terminal-emulator",
    "files": "nautilus",
    "calculator": "gnome-calculator",
    "notepad": "gedit",
    "settings": "gnome-control-center",
    "spotify": "spotify",
}

_SITE_ALIASES: Dict[str, str] = {
    "youtube": "https://www.youtube.com",
    "github": "https://github.com",
    "google": "https://www.google.com",
    "gmail": "https://mail.google.com",
    "chatgpt": "https://chatgpt.com",
    "reddit": "https://www.reddit.com",
}


class VoiceCommandRouter:
    """Classifies natural voice commands and optionally dispatches them safely."""

    def __init__(
        self,
        safety: Optional[SafetyManager] = None,
        helper_caller: Callable[[str, Dict[str, Any]], Dict[str, Any]] = call_existing_helper,
    ) -> None:
        self.safety = safety or SafetyManager()
        self._call_helper = helper_caller

    def parse(self, raw_command: str) -> Dict[str, Any]:
        text = " ".join((raw_command or "").strip().split())
        low = text.lower()
        if not low:
            return {"intent": "unknown", "target": "", "action": "none", "confidence": 0.0}

        # Strip optional wake prefixes cleanly
        for prefix in ("hey mayra", "mayra suno", "hello mayra", "ok mayra", "mayra"):
            if low.startswith(prefix):
                low = low[len(prefix):].strip(" ,.!?")
                text = text[len(prefix):].strip(" ,.!?")
                break

        # 1. HUD toggle
        if re.search(r"\b(hud|mini\s*hud|status\s*bar|overlay\s*hud)\b", low):
            turn_off = bool(re.search(r"\b(hide|close|band|off)\b", low))
            return {
                "intent": "hud_toggle",
                "action": "hide_hud" if turn_off else "show_hud",
                "target": "mini_hud",
                "confidence": 0.94,
            }

        # 2. System status
        if re.search(r"\b(cpu|ram|gpu|battery|system\s+status|temp|temperature|disk)\b", low):
            return {
                "intent": "system_status",
                "action": "read_metrics",
                "target": low,
                "confidence": 0.92,
            }

        # 3. Scroll commands (English + Hinglish)
        if re.search(r"\b(scroll|niche|neeche|upar|top|bottom)\b", low):
            if re.search(r"\b(top|sabse\s+upar)\b", low):
                direction = "top"
            elif re.search(r"\b(bottom|sabse\s+niche|sabse\s+neeche)\b", low):
                direction = "bottom"
            elif re.search(r"\b(up|upar)\b", low):
                direction = "up"
            else:
                direction = "down"
            return {
                "intent": "scroll",
                "action": "scroll",
                "target": direction,
                "confidence": 0.93,
            }

        # 4. Highlight / Point / Visual explain
        if re.search(
            r"\b(highlight|point\s+to|dikhao|dikha|kahan\s+hai|where\s+is|explain\s+this|samjhao|what\s+is\s+on\s+screen|screen\s+dekho)\b",
            low,
        ):
            is_explain = bool(
                re.search(r"\b(explain|samjhao|what\s+is\s+on\s+screen|screen\s+dekho)\b", low)
            )
            cleaned = re.sub(
                r"\b(highlight|point\s+to|dikhao|dikha|kahan\s+hai|where\s+is|explain\s+this|samjhao|ko|mujhe|ye|yeh)\b",
                "",
                low,
            ).strip()
            return {
                "intent": "visual_explain" if is_explain else "visual_point",
                "action": "explain_screen" if is_explain else "point_to_element",
                "target": cleaned or "active_screen",
                "confidence": 0.89,
            }

        # 5. Media playback (play / pause / next / previous / volume)
        if re.search(r"\b(next\s+song|agla\s+gaana|next\s+track|gaana\s+badlo)\b", low):
            return {"intent": "media", "action": "media_next", "target": "next", "confidence": 0.94}
        if re.search(r"\b(previous\s+song|pichla\s+gaana|prev\s+track)\b", low):
            return {"intent": "media", "action": "media_prev", "target": "previous", "confidence": 0.94}
        if re.search(r"\b(pause|ruk\s+jao|resume|gaana\s+roko)\b", low):
            return {"intent": "media", "action": "media_toggle", "target": "toggle", "confidence": 0.9}
        vol_match = re.search(r"\bvolume\s*(up|down|badhao|kam|mute|(\d{1,3}))\b", low)
        if vol_match:
            val = vol_match.group(1)
            return {"intent": "volume", "action": "set_volume", "target": val, "confidence": 0.92}

        # 6. File search
        file_match = re.search(r"\b(?:find|search|dhundo|dhoondo)\s+(?:file\s+|folder\s+)?(.+)", low)
        if file_match:
            return {
                "intent": "find_files",
                "action": "find_files",
                "target": file_match.group(1).strip(),
                "confidence": 0.88,
            }

        # 7. Window controls (minimize / maximize / close / switch)
        if re.search(r"\b(close\s+window|band\s+karo\s+window|window\s+close)\b", low):
            return {
                "intent": "window_control",
                "action": "close_window",
                "target": "active_window",
                "confidence": 0.9,
            }
        if re.search(r"\b(minimize|chhota\s+karo)\b", low):
            return {
                "intent": "window_control",
                "action": "minimize",
                "target": "active_window",
                "confidence": 0.9,
            }
        if re.search(r"\b(maximize|bada\s+karo|fullscreen)\b", low):
            return {
                "intent": "window_control",
                "action": "maximize",
                "target": "active_window",
                "confidence": 0.9,
            }

        # 8. Open website or app (English + Hinglish: "open vscode", "youtube kholo")
        open_match = re.search(r"^(?:open|kholo|launch|start)\s+(.+)$", low)
        if not open_match:
            open_match = re.search(r"^(.+?)\s+(?:kholo|open\s+karo|chalu\s+karo|launch\s+karo)$", low)
        if open_match:
            target = open_match.group(1).strip(" .!?")
            if target in _SITE_ALIASES:
                return {
                    "intent": "open_url",
                    "action": "open_url",
                    "target": _SITE_ALIASES[target],
                    "label": target,
                    "confidence": 0.94,
                }
            if "." in target and " " not in target:
                url = target if target.startswith("http") else f"https://{target}"
                return {
                    "intent": "open_url",
                    "action": "open_url",
                    "target": url,
                    "label": target,
                    "confidence": 0.87,
                }
            return {
                "intent": "open_app",
                "action": "open_app",
                "target": _APP_ALIASES.get(target, target),
                "label": target,
                "confidence": 0.86,
            }

        # 9. Unsafe / destructive catch so safety gate evaluates clearly
        if re.search(r"\b(delete|rm\s+-rf|format|wipe|password|pay|checkout|submit|send)\b", low):
            return {
                "intent": "sensitive_action",
                "action": "sensitive",
                "target": text,
                "confidence": 0.85,
            }

        return {"intent": "fallback_chat", "action": "pass_through", "target": text, "confidence": 0.4}

    def route(
        self,
        raw_command: str,
        *,
        execute: bool = False,
        user_confirmed: bool = False,
    ) -> Dict[str, Any]:
        parsed = self.parse(raw_command)
        verdict, safety_info = self.safety.evaluate(
            parsed["action"],
            str(parsed.get("target", "")),
            confidence=float(parsed.get("confidence", 0.0)),
            user_confirmed=user_confirmed,
        )
        result: Dict[str, Any] = {
            "parsed": parsed,
            "safety": verdict,
            "safety_detail": safety_info,
            "executed": False,
        }

        if verdict != "allow":
            return result

        if not execute:
            return result

        intent = parsed["intent"]
        if intent == "open_app":
            result["response"] = self._call_helper("/open_app", {"app": parsed["target"]})
            result["executed"] = True
        elif intent == "open_url":
            result["response"] = self._call_helper("/open_url", {"url": parsed["target"]})
            result["executed"] = True
        elif intent == "find_files":
            result["response"] = self._call_helper("/find_files", {"query": parsed["target"]})
            result["executed"] = True
        elif intent == "window_control":
            result["response"] = self._call_helper("/window/control", {"action": parsed["action"]})
            result["executed"] = True
        elif intent == "media":
            result["response"] = self._call_helper("/media", {"action": parsed["target"]})
            result["executed"] = True
        elif intent == "volume":
            result["response"] = self._call_helper("/volume", {"value": parsed["target"]})
            result["executed"] = True

        return result
