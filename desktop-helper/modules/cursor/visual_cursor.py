"""Independent MAYRA visual cursor state (never modifies the physical OS mouse pointer)."""

from __future__ import annotations

import threading
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

from .cursor_animation import build_smooth_path


class VisualCursor:
    """Maintains AI pointer coordinates, glow style, size, trails, and animation settings."""

    def __init__(self, on_update: Optional[Callable[[Dict[str, Any]], None]] = None) -> None:
        self._lock = threading.Lock()
        self.visible: bool = False
        self.x: float = 240.0
        self.y: float = 200.0
        self.size_px: int = 22
        self.color: str = "#38bdf8"
        self.glow: bool = True
        self.animate: bool = True
        self.speed: float = 1.0
        self.label: str = ""
        self.trail: List[Tuple[float, float]] = []
        self._on_update = on_update

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "visible": self.visible,
                "x": self.x,
                "y": self.y,
                "size_px": self.size_px,
                "color": self.color,
                "glow": self.glow,
                "animate": self.animate,
                "speed": self.speed,
                "label": self.label,
                "trail": list(self.trail[-12:]),
            }

    def _emit(self) -> None:
        if self._on_update:
            try:
                self._on_update(self.snapshot())
            except Exception:
                pass

    def set_visible(self, flag: bool) -> Dict[str, Any]:
        with self._lock:
            self.visible = bool(flag)
            if not flag:
                self.trail.clear()
                self.label = ""
        self._emit()
        return self.snapshot()

    def move_instant(self, x: float, y: float, label: str = "") -> Dict[str, Any]:
        with self._lock:
            self.x = float(x)
            self.y = float(y)
            self.label = label
            self.trail.append((self.x, self.y))
            self.trail = self.trail[-16:]
        self._emit()
        return self.snapshot()

    def animate_to(self, x: float, y: float, label: str = "") -> Dict[str, Any]:
        with self._lock:
            if not self.animate:
                self.x, self.y, self.label = float(x), float(y), label
                self._emit()
                return self.snapshot()
            start = (self.x, self.y)
            steps = max(8, int(24 / max(0.35, min(3.0, self.speed))))
            step_sleep = max(0.008, 0.016 / max(0.5, self.speed))
            path = build_smooth_path(start, (float(x), float(y)), steps=steps)

        for px, py in path:
            with self._lock:
                self.x = px
                self.y = py
                self.label = label
                self.trail.append((px, py))
                self.trail = self.trail[-16:]
            self._emit()
            time.sleep(step_sleep)
        return self.snapshot()
