"""Structured overlay primitive builders (glow rects, circles, arrows, trails, focus rings, lines)."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Tuple


def make_rect_highlight(x: int, y: int, width: int, height: int, label: str = "", color: str = "#38bdf8", ttl_sec: float = 5.0) -> Dict[str, Any]:
    return {
        "kind": "rect",
        "x": int(x),
        "y": int(y),
        "width": int(width),
        "height": int(height),
        "label": label,
        "color": color,
        "expires_at": time.time() + max(0.5, ttl_sec),
    }


def make_circle_highlight(cx: int, cy: int, radius: int = 36, label: str = "", color: str = "#a78bfa", ttl_sec: float = 5.0) -> Dict[str, Any]:
    return {
        "kind": "circle",
        "cx": int(cx),
        "cy": int(cy),
        "radius": max(8, int(radius)),
        "label": label,
        "color": color,
        "expires_at": time.time() + max(0.5, ttl_sec),
    }


def make_arrow(from_pt: Tuple[int, int], to_pt: Tuple[int, int], label: str = "", color: str = "#34d399", ttl_sec: float = 5.0) -> Dict[str, Any]:
    return {
        "kind": "arrow",
        "x1": int(from_pt[0]),
        "y1": int(from_pt[1]),
        "x2": int(to_pt[0]),
        "y2": int(to_pt[1]),
        "label": label,
        "color": color,
        "expires_at": time.time() + max(0.5, ttl_sec),
    }


def make_connector_line(points: List[Tuple[int, int]], color: str = "#38bdf8", ttl_sec: float = 5.0) -> Dict[str, Any]:
    return {
        "kind": "line",
        "points": [[int(px), int(py)] for px, py in points],
        "color": color,
        "expires_at": time.time() + max(0.5, ttl_sec),
    }


def prune_expired(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    now = time.time()
    return [it for it in items if float(it.get("expires_at", now + 1)) > now]
