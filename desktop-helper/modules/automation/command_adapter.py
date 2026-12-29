"""Thin adapter forwarding safe voice automation intents to the existing mayra_desktop.py HTTP API."""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path
from typing import Any, Dict

DEFAULT_BASE_URL = "http://127.0.0.1:8765"
TOKEN_FILE = Path.home() / ".config" / "mayra" / "token"


def _read_token() -> str:
    try:
        return TOKEN_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def call_existing_helper(endpoint: str, payload: Dict[str, Any], base_url: str = DEFAULT_BASE_URL) -> Dict[str, Any]:
    """Calls existing local MAYRA desktop endpoints without duplicating their logic."""
    token = _read_token()
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url.rstrip('/')}{endpoint}",
        data=data,
        headers={
            "Content-Type": "application/json",
            **({"X-Mayra-Token": token} if token else {}),
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        return {"ok": False, "status": "helper_unreachable", "detail": str(exc)}
