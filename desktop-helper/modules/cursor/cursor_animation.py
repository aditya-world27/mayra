"""Smooth easing & cubic Bézier trajectory math for MAYRA's independent AI cursor."""

from __future__ import annotations

import math
from typing import List, Tuple


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - pow(-2 * t + 2, 3) / 2


def build_smooth_path(
    start: Tuple[float, float],
    end: Tuple[float, float],
    steps: int = 28,
    arc_px: float = 34.0,
) -> List[Tuple[float, float]]:
    """Returns gently curved coordinates so cursor glides naturally instead of teleporting."""
    sx, sy = start
    ex, ey = end
    dx, dy = ex - sx, ey - sy
    dist = math.hypot(dx, dy)
    if dist < 2.0 or steps <= 1:
        return [(ex, ey)]

    # Perpendicular subtle control-point offset
    nx, ny = -dy / dist, dx / dist
    curve = min(arc_px, dist * 0.16)
    cx = (sx + ex) * 0.5 + nx * curve
    cy = (sy + ey) * 0.5 + ny * curve

    points: List[Tuple[float, float]] = []
    for i in range(1, steps + 1):
        u = ease_in_out_cubic(i / float(steps))
        inv = 1.0 - u
        x = inv * inv * sx + 2 * inv * u * cx + u * u * ex
        y = inv * inv * sy + 2 * inv * u * cy + u * u * ey
        points.append((round(x, 1), round(y, 1)))
    return points
