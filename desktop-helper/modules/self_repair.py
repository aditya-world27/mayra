"""
MAYRA AI — Safe Self-Repair & Backup/Rollback Engine

Strictly allowlisted repairs only — NEVER rewrites core source code.
Always creates a timestamped backup of the SQLite DB before any repair,
runs post-repair verification, and rolls back automatically if verification fails.
"""

from __future__ import annotations

import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from .storage_sqlite import MayraSQLiteStore, get_store

REQUIRED_KALI_TOOLS = {
    "wmctrl": "sudo apt install wmctrl",
    "xdotool": "sudo apt install xdotool",
    "xclip": "sudo apt install xclip",
    "scrot": "sudo apt install scrot",
    "pactl": "sudo apt install pulseaudio-utils",
    "playerctl": "sudo apt install playerctl",
    "notify-send": "sudo apt install libnotify-bin",
    "tesseract": "sudo apt install tesseract-ocr",
    "xfconf-query": "sudo apt install xfconf",
    "python3": "sudo apt install python3",
}

ALLOWED_REPAIRS = {
    "verify_sqlite": "Check SQLite DB integrity and ensure WAL mode is healthy.",
    "create_backup": "Create a timestamped JSON + SQLite file backup.",
    "check_kali_tools": "Scan host for required Kali Linux XFCE utilities and report apt commands.",
    "clear_stale_tmp": "Remove stale temporary MAYRA files older than 24 hours from ~/.cache/mayra.",
    "vacuum_sqlite": "Compact SQLite DB and verify PRAGMA integrity_check afterwards.",
}


def scan_kali_tools(check_binary=shutil.which) -> Dict[str, Any]:
    installed: List[str] = []
    missing: List[Dict[str, str]] = []
    for binary, install_cmd in REQUIRED_KALI_TOOLS.items():
        if check_binary(binary):
            installed.append(binary)
        else:
            missing.append({"binary": binary, "install": install_cmd})
    return {"installed": installed, "missing": missing, "total": len(REQUIRED_KALI_TOOLS)}


def create_db_backup(store: MayraSQLiteStore, backup_dir: Optional[Path] = None) -> Path:
    target_dir = backup_dir or (store.db_path.parent / "backups")
    target_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = target_dir / f"mayra_learning_{ts}.db.bak"
    if store.db_path.exists():
        shutil.copy2(store.db_path, backup_path)
    # Retain latest 10 backups
    backups = sorted(target_dir.glob("mayra_learning_*.db.bak"))
    for old in backups[:-10]:
        try:
            old.unlink()
        except OSError:
            pass
    return backup_path


def run_safe_repair(
    action: str,
    store: Optional[MayraSQLiteStore] = None,
    backup_dir: Optional[Path] = None,
    cache_dir: Optional[Path] = None,
    force_verify_fail: bool = False,
) -> Dict[str, Any]:
    """Execute a single allowlisted safe repair with pre-backup and post-verification rollback."""
    action_key = str(action or "").strip()
    if action_key not in ALLOWED_REPAIRS:
        return {
            "ok": False,
            "error": f"Repair action '{action_key}' is not allowlisted.",
            "allowed_actions": ALLOWED_REPAIRS,
        }

    db = store or get_store()
    backup_path = create_db_backup(db, backup_dir=backup_dir)
    detail = ""
    extra: Dict[str, Any] = {}

    try:
        if action_key == "verify_sqlite":
            check = db.integrity_check()
            extra["integrity"] = check
            detail = f"integrity={check['integrity']} size={check['size_bytes']}B"
        elif action_key == "create_backup":
            extra["json_backup_tables"] = list(db.export_backup()["tables"].keys())
            detail = f"Backup created at {backup_path.name}"
        elif action_key == "check_kali_tools":
            scan = scan_kali_tools()
            extra["tools"] = scan
            detail = f"installed={len(scan['installed'])}/{scan['total']} missing={len(scan['missing'])}"
        elif action_key == "clear_stale_tmp":
            target_cache = cache_dir or (Path.home() / ".cache" / "mayra")
            removed = 0
            if target_cache.exists():
                now_ts = datetime.now(timezone.utc).timestamp()
                for item in target_cache.glob("*.tmp"):
                    if item.is_file() and (now_ts - item.stat().st_mtime) > 86400:
                        item.unlink()
                        removed += 1
            extra["removed_tmp_files"] = removed
            detail = f"Removed {removed} stale .tmp file(s)."
        elif action_key == "vacuum_sqlite":
            with db._lock:
                db._conn.execute("VACUUM;")
                db._conn.commit()
            check = db.integrity_check()
            extra["integrity"] = check
            detail = f"VACUUM complete; integrity={check['integrity']}"

        # Post-repair verification gate with automatic rollback on failure
        post_check = db.integrity_check()
        if force_verify_fail or not post_check["ok"]:
            raise RuntimeError("Post-repair integrity verification failed.")

        db.log_audit("self_repair", target=action_key, detail=detail)
        return {
            "ok": True,
            "action": action_key,
            "backup_file": str(backup_path),
            "verified": True,
            "rolled_back": False,
            "detail": detail,
            **extra,
        }
    except Exception as exc:
        # Roll back SQLite file cleanly from pre-repair backup
        rolled_back = False
        if backup_path.exists():
            try:
                db.close()
                shutil.copy2(backup_path, db.db_path)
                db._conn = __import__("sqlite3").connect(str(db.db_path), check_same_thread=False, timeout=15.0)
                db._conn.row_factory = __import__("sqlite3").Row
                rolled_back = True
            except Exception:
                rolled_back = False
        return {
            "ok": False,
            "action": action_key,
            "backup_file": str(backup_path),
            "verified": False,
            "rolled_back": rolled_back,
            "error": str(exc),
        }
