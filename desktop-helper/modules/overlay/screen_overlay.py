"""Lightweight PyQt6 click-through transparent desktop overlay (lazy-loaded on Linux X11/XFCE)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional


class ScreenOverlayWindow:
    """Renders AI cursor, glow highlights, arrows, and cards without blocking physical mouse clicks."""

    def __init__(self) -> None:
        self._available: Optional[bool] = None
        self._app = None
        self._window = None
        self.click_through: bool = True
        self.visible: bool = False

    def is_available(self) -> bool:
        if self._available is not None:
            return self._available
        try:
            import PyQt6.QtWidgets  # noqa: F401
            self._available = True
        except Exception:
            self._available = False
        return self._available

    def start(self, click_through: bool = True) -> Dict[str, Any]:
        self.click_through = bool(click_through)
        if not self.is_available():
            return {
                "ok": False,
                "status": "unavailable",
                "detail": "PyQt6 not installed. Install locally via: pip install -r desktop-helper/requirements-visual.txt",
            }
        try:
            from PyQt6.QtCore import Qt
            from PyQt6.QtWidgets import QApplication, QWidget

            self._app = QApplication.instance() or QApplication([])
            win = QWidget()
            flags = (
                Qt.WindowType.FramelessWindowHint
                | Qt.WindowType.WindowStaysOnTopHint
                | Qt.WindowType.Tool
            )
            if self.click_through:
                flags |= Qt.WindowType.WindowTransparentForInput
            win.setWindowFlags(flags)
            win.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, True)
            win.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating, True)

            screen = self._app.primaryScreen()
            if screen:
                win.setGeometry(screen.geometry())
            win.show()
            self._window = win
            self.visible = True
            return {"ok": True, "status": "running", "click_through": self.click_through}
        except Exception as exc:
            return {"ok": False, "status": "error", "detail": str(exc)}

    def stop(self) -> None:
        if self._window is not None:
            try:
                self._window.close()
            except Exception:
                pass
            self._window = None
        self.visible = False

    def render_frame(self, cursor_state: Dict[str, Any], shapes: List[Dict[str, Any]], cards: List[Dict[str, Any]]) -> None:
        """Queues non-blocking state refresh on the overlay window when active."""
        if self._window is None:
            return
        try:
            self._window._mayra_state = {"cursor": cursor_state, "shapes": shapes, "cards": cards}
            self._window.update()
        except Exception:
            pass
