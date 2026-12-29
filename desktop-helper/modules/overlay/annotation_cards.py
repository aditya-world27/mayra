"""Floating visual explanation card payloads synced with existing TTS speech."""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional


def build_annotation_card(
    title: str,
    summary: str,
    *,
    facts: Optional[List[str]] = None,
    specs: Optional[List[Dict[str, str]]] = None,
    comparison: Optional[List[Dict[str, str]]] = None,
    sources: Optional[List[Dict[str, str]]] = None,
    anchor_x: Optional[int] = None,
    anchor_y: Optional[int] = None,
    ttl_sec: float = 18.0,
) -> Dict[str, Any]:
    return {
        "id": f"card_{int(time.time() * 1000)}",
        "title": title.strip()[:120],
        "summary": summary.strip()[:600],
        "facts": [f.strip()[:200] for f in (facts or [])[:8]],
        "specs": (specs or [])[:12],
        "comparison": (comparison or [])[:10],
        "sources": (sources or [])[:6],
        "anchor": {"x": anchor_x, "y": anchor_y} if anchor_x is not None and anchor_y is not None else None,
        "expires_at": time.time() + max(2.0, ttl_sec),
    }
