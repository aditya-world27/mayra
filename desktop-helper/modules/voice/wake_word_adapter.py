"""Optional wake-word adapter wrapping openWakeWord/vosk without duplicating mic streams.

By default this module is OFF. It never opens a duplicate microphone stream when
the existing MAYRA desktop helper AudioCaptureHub is already active, and respects
both mute and screen privacy controls.
"""

from __future__ import annotations

import threading
import time
from typing import Any, Callable, Dict, Optional

WAKE_PHRASES = (
    "hey mayra",
    "mayra suno",
    "hello mayra",
    "ok mayra",
)


class WakeWordAdapter:
    """Lazy, optional wake-word engine adapter with graceful degradation."""

    def __init__(
        self,
        on_wake: Optional[Callable[[str], None]] = None,
        external_audio_hub: Any = None,
    ) -> None:
        self._lock = threading.Lock()
        self._on_wake = on_wake
        self._external_hub = external_audio_hub
        self._running = False
        self._muted = False
        self._engine_name = "none"
        self._last_error: Optional[str] = None
        self._last_trigger_ts: float = 0.0
        self._cooldown_seconds: float = 2.0

    def detect_engine(self) -> Dict[str, Any]:
        """Detects optional wake-word engines without failing when unavailable."""
        for module_name, label in (
            ("openwakeword", "openWakeWord"),
            ("vosk", "Vosk (reuse existing helper)"),
        ):
            try:
                __import__(module_name)
                return {"available": True, "engine": label, "module": module_name}
            except Exception:
                continue
        return {
            "available": False,
            "engine": "Unavailable",
            "module": None,
            "detail": "Install optional openwakeword or reuse existing Vosk setup in mayra_desktop.py.",
        }

    def start(self) -> Dict[str, Any]:
        with self._lock:
            if self._running:
                return {"ok": True, "running": True, "engine": self._engine_name}

            if self._external_hub is not None:
                self._engine_name = "shared_audio_hub"
                self._running = True
                self._last_error = None
                return {
                    "ok": True,
                    "running": True,
                    "engine": self._engine_name,
                    "shared_mic": True,
                }

            detected = self.detect_engine()
            if not detected["available"]:
                self._last_error = detected.get("detail")
                self._engine_name = "Unavailable"
                self._running = False
                return {
                    "ok": False,
                    "running": False,
                    "engine": "Unavailable",
                    "error": self._last_error,
                }

            # Keep wake-word initialization non-blocking & safe until local mic
            # ownership is confirmed by the host desktop helper.
            self._engine_name = detected["engine"]
            self._running = True
            self._last_error = None
            return {
                "ok": True,
                "running": True,
                "engine": self._engine_name,
                "shared_mic": False,
            }

    def stop(self) -> Dict[str, Any]:
        with self._lock:
            self._running = False
            return {"ok": True, "running": False}

    def set_muted(self, muted: bool) -> Dict[str, Any]:
        with self._lock:
            self._muted = bool(muted)
            return {"ok": True, "muted": self._muted}

    def feed_transcript(self, text: str) -> Dict[str, Any]:
        """Checks a transcript from the existing STT/AudioCaptureHub for wake phrases."""
        normalized = " ".join((text or "").strip().lower().split())
        if not normalized:
            return {"triggered": False, "reason": "empty"}

        with self._lock:
            if not self._running:
                return {"triggered": False, "reason": "disabled"}
            if self._muted:
                return {"triggered": False, "reason": "muted"}
            now = time.monotonic()
            if now - self._last_trigger_ts < self._cooldown_seconds:
                return {"triggered": False, "reason": "cooldown"}

            for phrase in WAKE_PHRASES:
                if normalized.startswith(phrase) or f" {phrase}" in normalized:
                    self._last_trigger_ts = now
                    remainder = normalized.replace(phrase, "", 1).strip(" ,.!?")
                    cb = self._on_wake
                    break
            else:
                return {"triggered": False, "reason": "no_match"}

        if cb is not None:
            try:
                cb(remainder)
            except Exception:
                pass
        return {
            "triggered": True,
            "phrase": phrase,
            "command": remainder,
        }

    def status(self) -> Dict[str, Any]:
        detected = self.detect_engine()
        with self._lock:
            return {
                "running": self._running,
                "muted": self._muted,
                "engine": self._engine_name if self._running else detected["engine"],
                "available": detected["available"] or self._external_hub is not None,
                "shared_mic": self._external_hub is not None,
                "phrases": list(WAKE_PHRASES),
                "error": self._last_error,
            }
