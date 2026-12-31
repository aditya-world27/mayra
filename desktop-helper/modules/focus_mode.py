"""
MAYRA AI — Safe XFCE Focus Mode Controller (Auto-Minimize with Override & Emergency Exit)

Guarantees the user can NEVER be locked out of their desktop:
- Hard allowlist always keeps MAYRA UI, desktop panel, desktop shell, and emergency terminal visible.
- Non-allowlisted windows are minimized cleanly via `wmctrl` (never killed or closed).
- Timed override allows temporary access to any app with a logged reason.
- Instant Emergency Exit / Restore immediately unminimizes all previously minimized windows.
"""

from __future__ import annotations

import shutil
import subprocess
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional, Tuple

from .storage_sqlite import MayraSQLiteStore, get_store

# Hard-protected windows that Focus Mode may NEVER minimize
HARD_ALLOWLIST_KEYWORDS = (
    "mayra",
    "xfce4-panel",
    "xfdesktop",
    "xfce4-terminal",
    "emergency",
    "polkit",
    "settings-manager",
    "whisker",
)

MIN_POLL_SECONDS = 3.0


def _default_run(cmd: List[str], timeout: float = 4.0) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, check=False)


def parse_wmctrl_windows(stdout: str) -> List[Dict[str, str]]:
    windows: List[Dict[str, str]] = []
    for line in (stdout or "").splitlines():
        parts = line.split(None, 3)
        if len(parts) < 4:
            continue
        wid, desktop_id, host, title = parts
        windows.append({
            "id": wid.strip(),
            "desktop": desktop_id.strip(),
            "host": host.strip(),
            "title": title.strip(),
        })
    return windows


class FocusModeController:
    """User-controlled XFCE Focus Mode daemon with hard allowlist and instant exit."""

    def __init__(
        self,
        runner: Callable[..., subprocess.CompletedProcess[str]] = _default_run,
        check_binary: Callable[[str], Optional[str]] = shutil.which,
        store: Optional[MayraSQLiteStore] = None,
    ) -> None:
        self._runner = runner
        self._check_binary = check_binary
        self._store = store
        self._lock = threading.RLock()
        self._active = False
        self._session_id: Optional[str] = None
        self._mode_name = "Deep Study"
        self._allowlist: List[str] = []
        self._minimized_ids: Dict[str, str] = {}
        self._overrides: List[Dict[str, Any]] = []
        self._poll_interval = MIN_POLL_SECONDS
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._started_at: Optional[str] = None

    def _get_store(self) -> MayraSQLiteStore:
        return self._store or get_store()

    def _is_window_allowed(self, title: str, desktop_id: str) -> bool:
        if desktop_id == "-1":  # sticky panels / desktop background
            return True
        lower = (title or "").lower()
        for kw in HARD_ALLOWLIST_KEYWORDS:
            if kw in lower:
                return True
        for kw in self._allowlist:
            clean = kw.strip().lower()
            if clean and clean in lower:
                return True
        now_iso = datetime.now(timezone.utc).isoformat()
        for ov in self._overrides:
            if ov.get("expires_at", "") > now_iso:
                target = str(ov.get("app_keyword", "")).lower().strip()
                if target and target in lower:
                    return True
        return False

    def enforce_once(self) -> Dict[str, Any]:
        """Inspect current X11 windows via wmctrl and minimize non-allowlisted ones."""
        if not self._check_binary("wmctrl"):
            return {
                "ok": False,
                "helper_required": True,
                "error": "wmctrl not installed on this host (install with: sudo apt install wmctrl).",
                "minimized": [],
            }
        proc = self._runner(["wmctrl", "-l"], timeout=4.0)
        if proc.returncode != 0:
            return {"ok": False, "error": (proc.stderr or proc.stdout or "wmctrl -l failed").strip(), "minimized": []}

        windows = parse_wmctrl_windows(proc.stdout or "")
        minimized_now: List[Dict[str, str]] = []
        with self._lock:
            for win in windows:
                if self._is_window_allowed(win["title"], win["desktop"]):
                    continue
                res = self._runner(["wmctrl", "-i", "-r", win["id"], "-b", "add,hidden"], timeout=4.0)
                if res.returncode == 0:
                    self._minimized_ids[win["id"]] = win["title"]
                    minimized_now.append(win)
            if self._session_id and minimized_now:
                self._get_store().update_focus_session(
                    self._session_id,
                    minimized_count=len(self._minimized_ids),
                )
        return {"ok": True, "minimized": minimized_now, "total_minimized": len(self._minimized_ids)}

    def restore_all(self) -> int:
        if not self._check_binary("wmctrl"):
            return 0
        restored = 0
        with self._lock:
            wids = list(self._minimized_ids.keys())
            self._minimized_ids.clear()
        for wid in wids:
            proc = self._runner(["wmctrl", "-i", "-r", wid, "-b", "remove,hidden"], timeout=4.0)
            if proc.returncode == 0:
                restored += 1
        return restored

    def _poll_loop(self) -> None:
        while not self._stop_event.wait(self._poll_interval):
            with self._lock:
                if not self._active:
                    break
            try:
                self.enforce_once()
            except Exception:
                # Never crash background thread
                pass

    def start(
        self,
        mode_name: str = "Deep Study",
        allowlist: Optional[List[str]] = None,
        poll_seconds: float = MIN_POLL_SECONDS,
        launch_apps: Optional[List[str]] = None,
        enable_thread: bool = True,
    ) -> Dict[str, Any]:
        with self._lock:
            if self._active:
                self.stop(exit_reason="restarted_by_user", emergency=False)
            self._mode_name = str(mode_name or "Deep Study")[:80]
            self._allowlist = [str(a).strip()[:64] for a in (allowlist or []) if str(a).strip()]
            self._poll_interval = max(MIN_POLL_SECONDS, float(poll_seconds or MIN_POLL_SECONDS))
            self._overrides = []
            self._minimized_ids = {}
            self._active = True
            self._started_at = datetime.now(timezone.utc).isoformat()
            self._stop_event.clear()

            session = self._get_store().start_focus_session(self._mode_name, self._allowlist, minimized_count=0)
            self._session_id = session["id"]

        enforce_res = self.enforce_once()

        # Optional workspace launcher (strictly safe known GUI binaries)
        launched: List[str] = []
        allowed_launch = {"xfce4-terminal", "code", "firefox", "firefox-esr", "chromium", "thunar"}
        for app in (launch_apps or []):
            clean = str(app).strip().lower()
            if clean in allowed_launch and self._check_binary(clean):
                try:
                    subprocess.Popen([clean], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
                    launched.append(clean)
                except Exception:
                    pass

        if enable_thread and self._check_binary("wmctrl"):
            self._thread = threading.Thread(target=self._poll_loop, daemon=True, name="mayra-focus-mode")
            self._thread.start()

        self._get_store().log_audit("focus_start", target=self._mode_name, detail=f"allowlist={self._allowlist}")
        return {
            "ok": True,
            "active": True,
            "session_id": self._session_id,
            "mode_name": self._mode_name,
            "allowlist": self._allowlist,
            "hard_allowlist": list(HARD_ALLOWLIST_KEYWORDS),
            "launched_apps": launched,
            "initial_enforce": enforce_res,
        }

    def add_override(self, app_keyword: str, minutes: int = 10, reason: str = "") -> Dict[str, Any]:
        clean_app = str(app_keyword or "").strip()[:64]
        if not clean_app:
            return {"ok": False, "error": "app_keyword is required for override."}
        safe_minutes = max(1, min(120, int(minutes or 10)))
        clean_reason = str(reason or "Temporary user override").strip()[:200]
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=safe_minutes)).isoformat()
        entry = {
            "app_keyword": clean_app,
            "minutes": safe_minutes,
            "reason": clean_reason,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": expires_at,
        }
        with self._lock:
            self._overrides.append(entry)
            sid = self._session_id
        if sid:
            self._get_store().update_focus_session(sid, override_entry=entry)
        self._get_store().log_audit("focus_override", target=clean_app, detail=f"{safe_minutes}m: {clean_reason}")
        return {"ok": True, "override": entry}

    def stop(self, exit_reason: str = "user_stopped", emergency: bool = False) -> Dict[str, Any]:
        with self._lock:
            was_active = self._active
            sid = self._session_id
            self._active = False
            self._stop_event.set()
            self._session_id = None
        restored = self.restore_all()
        if sid:
            self._get_store().update_focus_session(
                sid,
                status="emergency_exit" if emergency else "completed",
                exit_reason=exit_reason,
            )
        self._get_store().log_audit(
            "focus_emergency_exit" if emergency else "focus_stop",
            target=sid or "none",
            detail=f"reason={exit_reason} restored={restored}",
        )
        return {
            "ok": True,
            "active": False,
            "was_active": was_active,
            "emergency": emergency,
            "restored_windows": restored,
            "exit_reason": exit_reason,
        }

    def status(self) -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock:
            active_overrides = [o for o in self._overrides if o.get("expires_at", "") > now_iso]
            return {
                "ok": True,
                "active": self._active,
                "session_id": self._session_id,
                "mode_name": self._mode_name if self._active else None,
                "started_at": self._started_at if self._active else None,
                "allowlist": list(self._allowlist),
                "hard_allowlist": list(HARD_ALLOWLIST_KEYWORDS),
                "minimized_count": len(self._minimized_ids),
                "minimized_titles": list(self._minimized_ids.values())[:20],
                "active_overrides": active_overrides,
                "wmctrl_available": bool(self._check_binary("wmctrl")),
                "recent_sessions": self._get_store().list_focus_sessions(limit=10),
            }


_GLOBAL_FOCUS: Optional[FocusModeController] = None


def get_focus_controller() -> FocusModeController:
    global _GLOBAL_FOCUS
    if _GLOBAL_FOCUS is None:
        _GLOBAL_FOCUS = FocusModeController()
    return _GLOBAL_FOCUS
