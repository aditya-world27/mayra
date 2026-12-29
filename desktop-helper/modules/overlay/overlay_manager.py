"""Coordinates screen overlay lifecycle, highlights, annotations, and multi-monitor safety."""

from __future__ import annotations

import threading
from typing import Any, Dict, List

from .highlight_renderer import prune_expired
from .screen_overlay import ScreenOverlayWindow


class OverlayManager:
    """Thread-safe coordinator managing overlay visibility, click-through mode, shapes & cards."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.window = ScreenOverlayWindow()
        self._shapes: List[Dict[str, Any]] = []
        self._cards: List[Dict[str, Any]] = []

    def enable(self, click_through: bool = True) -> Dict[str, Any]:
        return self.window.start(click_through=click_through)

    def disable(self) -> Dict[str, Any]:
        with self._lock:
            self._shapes.clear()
            self._cards.clear()
        self.window.stop()
        return {"ok": True, "visible": False}

    def add_shape(self, shape: Dict[str, Any]) -> None:
        with self._lock:
            self._shapes = prune_expired(self._shapes)
            self._shapes.append(shape)
            self._shapes = self._shapes[-40:]

    def add_card(self, card: Dict[str, Any]) -> None:
        with self._lock:
            self._cards = prune_expired(self._cards)
            self._cards.append(card)
            self._cards = self._cards[-4:]

    def clear(self) -> None:
        with self._lock:
            self._shapes.clear()
            self._cards.clear()

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            self._shapes = prune_expired(self._shapes)
            self._cards = prune_expired(self._cards)
            return {
                "available": self.window.is_available(),
                "visible": self.window.visible,
                "click_through": self.window.click_through,
                "shapes": list(self._shapes),
                "cards": list(self._cards),
            }
