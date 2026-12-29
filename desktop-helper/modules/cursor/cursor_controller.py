"""High-level public API for controlling MAYRA's independent animated AI cursor."""

from __future__ import annotations

from typing import Any, Callable, Dict, Optional

from .visual_cursor import VisualCursor

_DEFAULT_CURSOR = VisualCursor()


def set_cursor_listener(fn: Optional[Callable[[Dict[str, Any]], None]]) -> None:
    _DEFAULT_CURSOR._on_update = fn


def show_ai_cursor() -> Dict[str, Any]:
    return _DEFAULT_CURSOR.set_visible(True)


def hide_ai_cursor() -> Dict[str, Any]:
    return _DEFAULT_CURSOR.set_visible(False)


def move_ai_cursor(x: float, y: float, label: str = "") -> Dict[str, Any]:
    if not _DEFAULT_CURSOR.visible:
        _DEFAULT_CURSOR.set_visible(True)
    return _DEFAULT_CURSOR.move_instant(x, y, label=label)


def animate_cursor_to(x: float, y: float, label: str = "") -> Dict[str, Any]:
    if not _DEFAULT_CURSOR.visible:
        _DEFAULT_CURSOR.set_visible(True)
    return _DEFAULT_CURSOR.animate_to(x, y, label=label)


def point_to_element(element: Dict[str, Any]) -> Dict[str, Any]:
    x = float(element.get("x", 0)) + float(element.get("width", 0)) * 0.5
    y = float(element.get("y", 0)) + float(element.get("height", 0)) * 0.5
    label = str(element.get("label") or element.get("kind") or "Target")
    return animate_cursor_to(x, y, label=label)


def get_cursor_state() -> Dict[str, Any]:
    return _DEFAULT_CURSOR.snapshot()
