"""Coordinates screen overlay lifecycle, real visible AI cursor sync, highlights & multi-monitor safety."""

from __future__ import annotations

import threading
from typing import Any, Dict, List

from .highlight_renderer import prune_expired
from .screen_overlay import ScreenOverlayWindow


class OverlayManager:
    """Thread-safe coordinator managing overlay visibility, click-through mode, cursor, shapes & cards."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.window = ScreenOverlayWindow()
        self._shapes: List[Dict[str, Any]] = []
        self._cards: List[Dict[str, Any]] = []
        self._last_cursor: Dict[str, Any] = {}

    def enable(self, click_through: bool = True) -> Dict[str, Any]:
        res = self.window.start(click_through=click_through)
        if res.get("ok") and self._last_cursor:
            self.sync_cursor(self._last_cursor)
        return res

    def disable(self) -> Dict[str, Any]:
        with self._lock:
            self._shapes.clear()
            self._cards.clear()
        self.window.stop()
        return {"ok": True, "visible": False, "backend": self.window.backend}

    def sync_cursor(self, cursor_state: Dict[str, Any], ripple_kind: str = "") -> None:
        with self._lock:
            self._last_cursor = dict(cursor_state)
            self._shapes = prune_expired(self._shapes)
            self._cards = prune_expired(self._cards)
            shapes = list(self._shapes)
            cards = list(self._cards)
        self.window.render_frame(cursor_state, shapes, cards, ripple_kind=ripple_kind)

    def add_shape(self, shape: Dict[str, Any]) -> None:
        with self._lock:
            self._shapes = prune_expired(self._shapes)
            self._shapes.append(shape)
            self._shapes = self._shapes[-40:]
            shapes = list(self._shapes)
            cards = list(self._cards)
            cursor = dict(self._last_cursor)
        if self.window.visible:
            self.window.render_frame(cursor, shapes, cards)

    def add_card(self, card: Dict[str, Any]) -> None:
        with self._lock:
            self._cards = prune_expired(self._cards)
            self._cards.append(card)
            self._cards = self._cards[-4:]
            shapes = list(self._shapes)
            cards = list(self._cards)
            cursor = dict(self._last_cursor)
        if self.window.visible:
            self.window.render_frame(cursor, shapes, cards)

    def clear(self) -> None:
        with self._lock:
            self._shapes.clear()
            self._cards.clear()
            cursor = dict(self._last_cursor)
        if self.window.visible:
            self.window.render_frame(cursor, [], [])

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            self._shapes = prune_expired(self._shapes)
            self._cards = prune_expired(self._cards)
            return {
                "available": self.window.is_available(),
                "visible": self.window.visible,
                "backend": self.window.backend,
                "click_through": self.window.click_through,
                "cursor": dict(self._last_cursor),
                "shapes": list(self._shapes),
                "cards": list(self._cards),
            }
