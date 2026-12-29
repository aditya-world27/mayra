"""Standalone optional runtime & adapter for MAYRA Visual Desktop Intelligence.

Can be run completely independently on 127.0.0.1:8771 without touching mayra_desktop.py,
or imported later via a tiny opt-in try/except hook inside mayra_desktop.py.
"""

from __future__ import annotations

import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, Optional

from .automation.click_controller import ClickController
from .automation.scroll_controller import scroll as desktop_scroll
from .core.feature_manager import FeatureManager
from .core.permissions import PermissionAdapter
from .core.safety_manager import SafetyManager
from .cursor.cursor_controller import (
    animate_cursor_to,
    get_cursor_state,
    hide_ai_cursor,
    move_ai_cursor,
    point_to_element,
    show_ai_cursor,
)
from .monitoring.gpu_monitor import get_gpu_metrics
from .monitoring.system_monitor import get_system_metrics
from .overlay.annotation_cards import build_annotation_card
from .overlay.highlight_renderer import (
    make_arrow,
    make_circle_highlight,
    make_rect_highlight,
)
from .overlay.overlay_manager import OverlayManager
from .vision.visual_context import VisualContextBuilder
from .voice.voice_command_router import VoiceCommandRouter
from .voice.wake_word_adapter import WakeWordAdapter

DEFAULT_VISUAL_PORT = 8771


class VisualRuntime:
    """Composes all optional visual intelligence modules behind safe feature toggles."""

    def __init__(self, external_audio_hub: Any = None) -> None:
        self.features = FeatureManager()
        self.permissions = PermissionAdapter(self.features)
        self.safety = SafetyManager()
        self.vision = VisualContextBuilder()
        self.overlay = OverlayManager()
        self.clicks = ClickController(self.safety)
        self.voice_router = VoiceCommandRouter(safety=self.safety)
        self.wake_word = WakeWordAdapter(
            on_wake=self._handle_wake_command,
            external_audio_hub=external_audio_hub,
        )
        self._lock = threading.Lock()
        self._last_context: Optional[Dict[str, Any]] = None

        self.features.register_shutdown("screen_overlay", lambda: self.overlay.disable())
        self.features.register_shutdown("visual_cursor", lambda: hide_ai_cursor())
        self.features.register_shutdown("wake_word", lambda: self.wake_word.stop())

    def _handle_wake_command(self, remainder: str) -> None:
        if not remainder:
            return
        self.voice_router.route(remainder, execute=False, user_confirmed=False)

    def detect_display_session(self) -> Dict[str, Any]:
        session_type = (os.environ.get("XDG_SESSION_TYPE") or "").strip().lower()
        if not session_type:
            if os.environ.get("WAYLAND_DISPLAY"):
                session_type = "wayland"
            elif os.environ.get("DISPLAY"):
                session_type = "x11"
            else:
                session_type = "headless"
        return {
            "session": session_type,
            "has_display": bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")),
            "overlay_notes": (
                "Wayland compositors restrict global click-through positioning; "
                "use X11/XWayland or MAYRA in-app preview overlay."
                if session_type == "wayland"
                else "Ready for desktop overlay when PyQt6 is installed locally."
            ),
        }

    def set_feature(self, key: str, enabled: bool) -> Dict[str, Any]:
        res = self.features.set_enabled(key, enabled)
        if not res.get("ok"):
            return res
        if key == "screen_overlay":
            if enabled:
                overlay_res = self.overlay.enable(click_through=True)
                self.features.record_status(
                    key,
                    bool(overlay_res.get("ok")),
                    "active" if overlay_res.get("ok") else str(overlay_res.get("status", "unavailable")),
                )
            else:
                self.overlay.disable()
                self.features.record_status(key, True, "disabled")
        elif key == "visual_cursor":
            if enabled:
                show_ai_cursor()
            else:
                hide_ai_cursor()
        elif key == "wake_word":
            if enabled:
                wake_res = self.wake_word.start()
                self.features.record_status(
                    key,
                    bool(wake_res.get("ok")),
                    "listening" if wake_res.get("ok") else "Unavailable",
                    error=wake_res.get("error"),
                )
            else:
                self.wake_word.stop()
                self.features.record_status(key, True, "disabled")
        return res

    def capture_context(self) -> Dict[str, Any]:
        ok, reason = self.permissions.check("screen_vision")
        if not ok:
            return {"ok": False, "status": "disabled", "reason": reason}
        enable_ocr = self.features.is_enabled("ocr")
        ctx = self.vision.build(enable_ocr=enable_ocr, cleanup_capture=True)
        with self._lock:
            self._last_context = ctx
        return {"ok": True, "context": ctx}

    def cursor_action(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        ok, reason = self.permissions.check("visual_cursor")
        if not ok:
            return {"ok": False, "status": "disabled", "reason": reason}
        action = str(payload.get("action") or "state")
        if action == "show":
            return {"ok": True, "cursor": show_ai_cursor()}
        if action == "hide":
            return {"ok": True, "cursor": hide_ai_cursor()}
        if action == "move":
            x = float(payload.get("x", 0))
            y = float(payload.get("y", 0))
            label = str(payload.get("label") or "")
            if self.features.is_enabled("cursor_animation"):
                return {"ok": True, "cursor": animate_cursor_to(x, y, label=label)}
            return {"ok": True, "cursor": move_ai_cursor(x, y, label=label)}
        if action == "point":
            element = payload.get("element") or {}
            return {"ok": True, "cursor": point_to_element(element)}
        return {"ok": True, "cursor": get_cursor_state()}

    def overlay_action(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        ok, reason = self.permissions.check("screen_overlay")
        if not ok:
            return {"ok": False, "status": "disabled", "reason": reason}
        action = str(payload.get("action") or "snapshot")
        if action == "clear":
            self.overlay.clear()
            return {"ok": True, "overlay": self.overlay.snapshot()}
        if action == "rect":
            self.overlay.add_shape(
                make_rect_highlight(
                    int(payload.get("x", 100)),
                    int(payload.get("y", 100)),
                    int(payload.get("width", 180)),
                    int(payload.get("height", 64)),
                    label=str(payload.get("label") or ""),
                    color=str(payload.get("color") or "#38bdf8"),
                )
            )
        elif action == "circle":
            self.overlay.add_shape(
                make_circle_highlight(
                    int(payload.get("cx", 200)),
                    int(payload.get("cy", 200)),
                    int(payload.get("radius", 36)),
                    label=str(payload.get("label") or ""),
                    color=str(payload.get("color") or "#a78bfa"),
                )
            )
        elif action == "arrow":
            self.overlay.add_shape(
                make_arrow(
                    (int(payload.get("x1", 120)), int(payload.get("y1", 120))),
                    (int(payload.get("x2", 260)), int(payload.get("y2", 220))),
                    label=str(payload.get("label") or ""),
                    color=str(payload.get("color") or "#34d399"),
                )
            )
        elif action == "card":
            self.overlay.add_card(
                build_annotation_card(
                    str(payload.get("title") or "MAYRA Insight"),
                    str(payload.get("summary") or ""),
                    facts=payload.get("facts"),
                    specs=payload.get("specs"),
                    comparison=payload.get("comparison"),
                    sources=payload.get("sources"),
                    anchor_x=payload.get("anchor_x"),
                    anchor_y=payload.get("anchor_y"),
                )
            )
        return {"ok": True, "overlay": self.overlay.snapshot()}

    def run_voice_command(self, command: str, *, execute: bool = False, confirmed: bool = False) -> Dict[str, Any]:
        if execute:
            ok, reason = self.permissions.check("pc_automation")
            if not ok:
                parsed = self.voice_router.parse(command)
                return {
                    "ok": False,
                    "status": "disabled",
                    "reason": reason,
                    "parsed": parsed,
                    "executed": False,
                }
        res = self.voice_router.route(command, execute=execute, user_confirmed=confirmed)
        parsed = res.get("parsed", {})
        if execute and res.get("safety") == "allow" and parsed.get("intent") == "scroll":
            res["response"] = desktop_scroll(str(parsed.get("target") or "down"))
            res["executed"] = True
        return {"ok": True, **res}

    def status_snapshot(self) -> Dict[str, Any]:
        return {
            "ok": True,
            "features": self.features.snapshot(),
            "display": self.detect_display_session(),
            "cursor": get_cursor_state(),
            "overlay": self.overlay.snapshot(),
            "wake_word": self.wake_word.status(),
            "system": get_system_metrics(),
            "gpu": get_gpu_metrics(),
        }

    def shutdown(self) -> None:
        self.features.shutdown_all()


def create_standalone_server(port: int = DEFAULT_VISUAL_PORT) -> ThreadingHTTPServer:
    """Builds an optional localhost-only HTTP bridge on port 8771 (separate from port 8765)."""
    runtime = VisualRuntime()

    class _Handler(BaseHTTPRequestHandler):
        def _send_json(self, code: int, body: Dict[str, Any]) -> None:
            raw = json.dumps(body).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self._send_json(204, {})

        def do_GET(self) -> None:  # noqa: N802
            if self.path == "/visual/status":
                self._send_json(200, runtime.status_snapshot())
                return
            if self.path == "/visual/metrics":
                self._send_json(200, {"ok": True, "system": get_system_metrics(), "gpu": get_gpu_metrics()})
                return
            self._send_json(404, {"ok": False, "error": "Not found"})

        def do_POST(self) -> None:  # noqa: N802
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8")) if length > 0 else {}
            except Exception:
                self._send_json(400, {"ok": False, "error": "Invalid JSON"})
                return

            if self.path == "/visual/feature":
                res = runtime.set_feature(str(body.get("key") or ""), bool(body.get("enabled")))
                self._send_json(200 if res.get("ok") else 400, res)
                return
            if self.path == "/visual/context":
                self._send_json(200, runtime.capture_context())
                return
            if self.path == "/visual/cursor":
                self._send_json(200, runtime.cursor_action(body))
                return
            if self.path == "/visual/overlay":
                self._send_json(200, runtime.overlay_action(body))
                return
            if self.path == "/visual/command":
                res = runtime.run_voice_command(
                    str(body.get("command") or ""),
                    execute=bool(body.get("execute", False)),
                    confirmed=bool(body.get("confirmed", False)),
                )
                self._send_json(200, res)
                return
            self._send_json(404, {"ok": False, "error": "Not found"})

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

    server = ThreadingHTTPServer(("127.0.0.1", port), _Handler)
    server.runtime = runtime  # type: ignore[attr-defined]
    return server


if __name__ == "__main__":
    srv = create_standalone_server()
    print(f"MAYRA Visual Runtime listening on http://127.0.0.1:{DEFAULT_VISUAL_PORT}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        srv.runtime.shutdown()  # type: ignore[attr-defined]
        srv.server_close()
