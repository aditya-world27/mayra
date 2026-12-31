"""
MAYRA AI — Local SQLite Storage Core (Free-First, Zero External Dependencies)

Stores Learning Progress, Categorized Memories, Linux Command Catalog, Routines,
Focus Mode Sessions, and Audit Logs inside ~/.local/share/mayra/mayra_learning.db.

Security guarantees:
- WAL mode for safe concurrent reads/writes
- 100% parameterized SQL statements (zero string interpolation for values)
- Automatic secret redaction before persistence and backup export
- Schema-validated transactional JSON backup & restore
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

SCHEMA_VERSION = 1
DEFAULT_DB_PATH = Path.home() / ".local" / "share" / "mayra" / "mayra_learning.db"
MAX_BACKUP_ROWS_PER_TABLE = 10000

_SECRET_PATTERNS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bAIza[0-9A-Za-z_\-]{20,}\b"), "[REDACTED_API_KEY]"),
    (re.compile(r"\bgsk_[0-9A-Za-z_\-]{16,}\b"), "[REDACTED_GROQ_KEY]"),
    (re.compile(r"\bsk-[0-9A-Za-z_\-]{16,}\b"), "[REDACTED_SECRET_KEY]"),
    (re.compile(r"\bxai-[0-9A-Za-z_\-]{16,}\b"), "[REDACTED_KEY]"),
    (re.compile(r"\bgh[pousr]_[0-9A-Za-z]{20,}\b"), "[REDACTED_TOKEN]"),
    (re.compile(r"\bya29\.[0-9A-Za-z_\-\.]{20,}\b"), "[REDACTED_OAUTH_TOKEN]"),
    (re.compile(r"(?i)\bBearer\s+[0-9A-Za-z_\-\.=]{16,}"), "Bearer [REDACTED]"),
    (
        re.compile(
            r"(?i)(password|passwd|api[_\-]?key|access[_\-]?token|refresh[_\-]?token|secret)\s*([:=])\s*['\"]?[^\s'\",;]{6,}['\"]?"
        ),
        r"\1\2[REDACTED]",
    ),
]

ALLOWED_MEMORY_CATEGORIES = {
    "preference",
    "goal",
    "skill",
    "project",
    "fact",
    "routine",
    "contact",
    "note",
    "security",
}

ALLOWED_TABLES = (
    "memories",
    "linux_commands",
    "learning_progress",
    "routines",
    "focus_sessions",
    "audit_log",
)

_STOP_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "to", "of", "in",
    "for", "on", "with", "at", "by", "from", "as", "and", "or", "but", "if",
    "then", "this", "that", "it", "my", "me", "i", "you", "your", "hai", "ka",
    "ki", "ke", "ko", "mein", "aur", "par",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def redact_secrets(value: Any) -> Any:
    """Recursively redact API keys, tokens, and credentials from strings/dicts/lists."""
    if isinstance(value, str):
        text = value
        for pattern, replacement in _SECRET_PATTERNS:
            text = pattern.sub(replacement, text)
        return text
    if isinstance(value, list):
        return [redact_secrets(v) for v in value]
    if isinstance(value, dict):
        return {str(k): redact_secrets(v) for k, v in value.items()}
    return value


def _fingerprint(category: str, title: str, content: str) -> str:
    norm = re.sub(r"\s+", " ", f"{category.lower().strip()}|{title.lower().strip()}|{content.lower().strip()}")
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:32]


def _tokenize(text: str) -> List[str]:
    return [
        tok for tok in re.findall(r"[a-zA-Z0-9_\-]{2,}", (text or "").lower())
        if tok not in _STOP_WORDS
    ]


class MayraSQLiteStore:
    """Thread-safe local SQLite store with WAL mode and validated JSON backup/restore."""

    def __init__(self, db_path: Optional[Path | str] = None) -> None:
        self.db_path = Path(db_path) if db_path else DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False, timeout=15.0)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL;")
            cur.execute("PRAGMA synchronous=NORMAL;")
            cur.execute("PRAGMA foreign_keys=ON;")
            cur.executescript(
                """
                CREATE TABLE IF NOT EXISTS schema_meta (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS memories (
                    id TEXT PRIMARY KEY,
                    category TEXT NOT NULL DEFAULT 'fact',
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    source TEXT NOT NULL DEFAULT 'user',
                    confidence REAL NOT NULL DEFAULT 0.9,
                    sensitive INTEGER NOT NULL DEFAULT 0,
                    approved INTEGER NOT NULL DEFAULT 1,
                    tags_json TEXT NOT NULL DEFAULT '[]',
                    fingerprint TEXT NOT NULL UNIQUE,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    last_used_at TEXT
                );

                CREATE TABLE IF NOT EXISTS linux_commands (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL UNIQUE,
                    category TEXT NOT NULL,
                    difficulty TEXT NOT NULL DEFAULT 'beginner',
                    safety_tier TEXT NOT NULL DEFAULT 'safe',
                    syntax TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    hinglish_hint TEXT NOT NULL DEFAULT '',
                    flags_json TEXT NOT NULL DEFAULT '[]',
                    examples_json TEXT NOT NULL DEFAULT '[]',
                    expected_output TEXT NOT NULL DEFAULT '',
                    exercise_prompt TEXT NOT NULL DEFAULT '',
                    exercise_answer TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS learning_progress (
                    id TEXT PRIMARY KEY,
                    command_id TEXT NOT NULL UNIQUE,
                    session_id TEXT NOT NULL DEFAULT '',
                    attempts INTEGER NOT NULL DEFAULT 0,
                    correct_count INTEGER NOT NULL DEFAULT 0,
                    wrong_count INTEGER NOT NULL DEFAULT 0,
                    distinct_sessions INTEGER NOT NULL DEFAULT 0,
                    last_session_id TEXT NOT NULL DEFAULT '',
                    mastered INTEGER NOT NULL DEFAULT 0,
                    next_review_at TEXT,
                    last_practiced_at TEXT,
                    last_feedback TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS routines (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL DEFAULT 'daily',
                    schedule TEXT NOT NULL DEFAULT 'daily',
                    duration_min INTEGER NOT NULL DEFAULT 25,
                    completion_dates_json TEXT NOT NULL DEFAULT '[]',
                    active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS focus_sessions (
                    id TEXT PRIMARY KEY,
                    mode_name TEXT NOT NULL,
                    allowlist_json TEXT NOT NULL DEFAULT '[]',
                    minimized_count INTEGER NOT NULL DEFAULT 0,
                    overrides_json TEXT NOT NULL DEFAULT '[]',
                    started_at TEXT NOT NULL,
                    ended_at TEXT,
                    status TEXT NOT NULL DEFAULT 'active',
                    exit_reason TEXT NOT NULL DEFAULT '',
                    notes TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS audit_log (
                    id TEXT PRIMARY KEY,
                    event_type TEXT NOT NULL,
                    actor TEXT NOT NULL DEFAULT 'system',
                    target TEXT NOT NULL DEFAULT '',
                    detail TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                """
            )
            cur.execute(
                """
                INSERT INTO schema_meta (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                """,
                ("schema_version", str(SCHEMA_VERSION), utc_now_iso()),
            )
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def integrity_check(self) -> Dict[str, Any]:
        with self._lock:
            row = self._conn.execute("PRAGMA integrity_check;").fetchone()
            status = str(row[0]) if row else "unknown"
            counts = {}
            for table in ALLOWED_TABLES:
                c = self._conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()
                counts[table] = int(c[0]) if c else 0
            return {
                "ok": status.lower() == "ok",
                "integrity": status,
                "schema_version": SCHEMA_VERSION,
                "db_path": str(self.db_path),
                "size_bytes": self.db_path.stat().st_size if self.db_path.exists() else 0,
                "counts": counts,
            }

    def log_audit(self, event_type: str, target: str = "", detail: str = "", actor: str = "mayra") -> Dict[str, Any]:
        entry_id = f"aud_{uuid.uuid4().hex[:12]}"
        now = utc_now_iso()
        clean_detail = str(redact_secrets(detail))[:1000]
        clean_target = str(redact_secrets(target))[:240]
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO audit_log (id, event_type, actor, target, detail, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (entry_id, str(event_type)[:64], str(actor)[:64], clean_target, clean_detail, now),
            )
            # Cap audit table to latest 2000 rows for lean disk footprint
            self._conn.execute(
                """
                DELETE FROM audit_log
                WHERE id NOT IN (SELECT id FROM audit_log ORDER BY created_at DESC LIMIT 2000)
                """
            )
            self._conn.commit()
        return {"id": entry_id, "event_type": event_type, "target": clean_target, "detail": clean_detail, "created_at": now}

    # ---------- Memories ----------
    def upsert_memory(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        category = str(payload.get("category") or "fact").strip().lower()
        if category not in ALLOWED_MEMORY_CATEGORIES:
            category = "fact"
        title = str(redact_secrets(str(payload.get("title") or "").strip()))[:160]
        content = str(redact_secrets(str(payload.get("content") or "").strip()))[:4000]
        if not content:
            raise ValueError("Memory content is required.")
        if not title:
            title = content[:60]
        source = str(redact_secrets(str(payload.get("source") or "user").strip()))[:120]
        confidence = max(0.0, min(1.0, float(payload.get("confidence", 0.9))))
        sensitive = 1 if bool(payload.get("sensitive", False)) else 0
        # Sensitive memories require explicit approval before marking approved=1
        approved = 1 if (bool(payload.get("approved", not sensitive))) else 0
        tags = payload.get("tags") or []
        if not isinstance(tags, list):
            tags = []
        tags_clean = [str(redact_secrets(str(t).strip()))[:40] for t in tags if str(t).strip()][:12]
        fp = _fingerprint(category, title, content)
        now = utc_now_iso()

        with self._lock:
            existing = self._conn.execute(
                "SELECT id, created_at FROM memories WHERE fingerprint = ?",
                (fp,),
            ).fetchone()
            if existing:
                mem_id = str(existing["id"])
                self._conn.execute(
                    """
                    UPDATE memories
                    SET confidence = MAX(confidence, ?), source = ?, tags_json = ?,
                        sensitive = ?, approved = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (confidence, source, json.dumps(tags_clean), sensitive, approved, now, mem_id),
                )
                self._conn.commit()
                deduped = True
            else:
                mem_id = str(payload.get("id") or f"mem_{uuid.uuid4().hex[:12]}")[:64]
                self._conn.execute(
                    """
                    INSERT INTO memories (
                        id, category, title, content, source, confidence,
                        sensitive, approved, tags_json, fingerprint, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        mem_id, category, title, content, source, confidence,
                        sensitive, approved, json.dumps(tags_clean), fp, now, now,
                    ),
                )
                self._conn.commit()
                deduped = False
            row = self._conn.execute("SELECT * FROM memories WHERE id = ?", (mem_id,)).fetchone()
        return {**self._row_to_memory(row), "deduplicated": deduped}

    def _row_to_memory(self, row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": row["id"],
            "category": row["category"],
            "title": row["title"],
            "content": row["content"],
            "source": row["source"],
            "confidence": float(row["confidence"]),
            "sensitive": bool(row["sensitive"]),
            "approved": bool(row["approved"]),
            "tags": json.loads(row["tags_json"] or "[]"),
            "fingerprint": row["fingerprint"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "last_used_at": row["last_used_at"],
        }

    def list_memories(self, category: Optional[str] = None, include_pending: bool = True, limit: int = 200) -> List[Dict[str, Any]]:
        safe_limit = max(1, min(1000, int(limit)))
        clauses: List[str] = []
        params: List[Any] = []
        if category and category in ALLOWED_MEMORY_CATEGORIES:
            clauses.append("category = ?")
            params.append(category)
        if not include_pending:
            clauses.append("approved = 1")
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        params.append(safe_limit)
        with self._lock:
            rows = self._conn.execute(
                f"SELECT * FROM memories {where} ORDER BY updated_at DESC LIMIT ?",
                tuple(params),
            ).fetchall()
        return [self._row_to_memory(r) for r in rows]

    def delete_memory(self, mem_id: str) -> bool:
        with self._lock:
            cur = self._conn.execute("DELETE FROM memories WHERE id = ?", (str(mem_id),))
            self._conn.commit()
            return cur.rowcount > 0

    def approve_memory(self, mem_id: str, approved: bool = True) -> Optional[Dict[str, Any]]:
        with self._lock:
            self._conn.execute(
                "UPDATE memories SET approved = ?, updated_at = ? WHERE id = ?",
                (1 if approved else 0, utc_now_iso(), str(mem_id)),
            )
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM memories WHERE id = ?", (str(mem_id),)).fetchone()
        return self._row_to_memory(row) if row else None

    def search_memories(self, query: str, limit: int = 8) -> List[Dict[str, Any]]:
        q_tokens = _tokenize(query)
        memories = self.list_memories(include_pending=False, limit=500)
        if not q_tokens or not memories:
            return []
        doc_tokens = [_tokenize(f"{m['title']} {m['category']} {' '.join(m['tags'])} {m['content']}") for m in memories]
        n_docs = len(memories)
        df: Dict[str, int] = {}
        for toks in doc_tokens:
            for t in set(toks):
                df[t] = df.get(t, 0) + 1
        scored: List[Tuple[float, Dict[str, Any]]] = []
        for mem, toks in zip(memories, doc_tokens):
            if not toks:
                continue
            tf: Dict[str, int] = {}
            for t in toks:
                tf[t] = tf.get(t, 0) + 1
            score = 0.0
            for qt in q_tokens:
                if qt in tf:
                    idf = math.log((n_docs + 1) / (df.get(qt, 0) + 1)) + 1.0
                    score += (1.0 + math.log(tf[qt])) * idf
            if score > 0:
                score *= 0.7 + 0.3 * float(mem["confidence"])
                scored.append((round(score, 4), mem))
        scored.sort(key=lambda item: item[0], reverse=True)
        now = utc_now_iso()
        results: List[Dict[str, Any]] = []
        with self._lock:
            for s, mem in scored[: max(1, min(30, int(limit)))]:
                self._conn.execute("UPDATE memories SET last_used_at = ? WHERE id = ?", (now, mem["id"]))
                results.append({**mem, "score": s})
            self._conn.commit()
        return results

    # ---------- Routines ----------
    def upsert_routine(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        rid = str(payload.get("id") or f"rtn_{uuid.uuid4().hex[:10]}")[:64]
        title = str(redact_secrets(str(payload.get("title") or "").strip()))[:160]
        if not title:
            raise ValueError("Routine title is required.")
        category = str(payload.get("category") or "daily")[:48]
        schedule = str(payload.get("schedule") or "daily")[:64]
        duration_min = max(1, min(480, int(payload.get("duration_min", 25))))
        dates = payload.get("completion_dates") or []
        if not isinstance(dates, list):
            dates = []
        dates_clean = [str(d)[:16] for d in dates if str(d).strip()][-365:]
        active = 1 if bool(payload.get("active", True)) else 0
        now = utc_now_iso()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO routines (id, title, category, schedule, duration_min, completion_dates_json, active, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    title=excluded.title, category=excluded.category, schedule=excluded.schedule,
                    duration_min=excluded.duration_min, completion_dates_json=excluded.completion_dates_json,
                    active=excluded.active, updated_at=excluded.updated_at
                """,
                (rid, title, category, schedule, duration_min, json.dumps(dates_clean), active, now, now),
            )
            self._conn.commit()
            row = self._conn.execute("SELECT * FROM routines WHERE id = ?", (rid,)).fetchone()
        return {
            "id": row["id"],
            "title": row["title"],
            "category": row["category"],
            "schedule": row["schedule"],
            "duration_min": int(row["duration_min"]),
            "completion_dates": json.loads(row["completion_dates_json"] or "[]"),
            "active": bool(row["active"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def list_routines(self) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute("SELECT * FROM routines ORDER BY updated_at DESC").fetchall()
        return [
            {
                "id": r["id"],
                "title": r["title"],
                "category": r["category"],
                "schedule": r["schedule"],
                "duration_min": int(r["duration_min"]),
                "completion_dates": json.loads(r["completion_dates_json"] or "[]"),
                "active": bool(r["active"]),
                "created_at": r["created_at"],
                "updated_at": r["updated_at"],
            }
            for r in rows
        ]

    # ---------- Focus Sessions ----------
    def start_focus_session(self, mode_name: str, allowlist: List[str], minimized_count: int = 0) -> Dict[str, Any]:
        sid = f"foc_{uuid.uuid4().hex[:10]}"
        now = utc_now_iso()
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO focus_sessions (id, mode_name, allowlist_json, minimized_count, overrides_json, started_at, status)
                VALUES (?, ?, ?, ?, '[]', ?, 'active')
                """,
                (sid, str(mode_name)[:80], json.dumps([str(a)[:64] for a in allowlist[:64]]), int(minimized_count), now),
            )
            self._conn.commit()
        return {"id": sid, "mode_name": mode_name, "allowlist": allowlist, "minimized_count": minimized_count, "started_at": now, "status": "active"}

    def update_focus_session(
        self,
        session_id: str,
        minimized_count: Optional[int] = None,
        override_entry: Optional[Dict[str, Any]] = None,
        status: Optional[str] = None,
        exit_reason: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            row = self._conn.execute("SELECT * FROM focus_sessions WHERE id = ?", (str(session_id),)).fetchone()
            if not row:
                return None
            overrides = json.loads(row["overrides_json"] or "[]")
            if override_entry:
                overrides.append(redact_secrets(override_entry))
            new_min = int(minimized_count) if minimized_count is not None else int(row["minimized_count"])
            new_status = str(status)[:32] if status else str(row["status"])
            new_exit = str(redact_secrets(exit_reason))[:240] if exit_reason is not None else str(row["exit_reason"])
            ended_at = utc_now_iso() if new_status in ("completed", "emergency_exit", "cancelled") else row["ended_at"]
            self._conn.execute(
                """
                UPDATE focus_sessions
                SET minimized_count = ?, overrides_json = ?, status = ?, exit_reason = ?, ended_at = ?
                WHERE id = ?
                """,
                (new_min, json.dumps(overrides), new_status, new_exit, ended_at, str(session_id)),
            )
            self._conn.commit()
            updated = self._conn.execute("SELECT * FROM focus_sessions WHERE id = ?", (str(session_id),)).fetchone()
        return self._row_to_focus(updated)

    def _row_to_focus(self, r: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": r["id"],
            "mode_name": r["mode_name"],
            "allowlist": json.loads(r["allowlist_json"] or "[]"),
            "minimized_count": int(r["minimized_count"]),
            "overrides": json.loads(r["overrides_json"] or "[]"),
            "started_at": r["started_at"],
            "ended_at": r["ended_at"],
            "status": r["status"],
            "exit_reason": r["exit_reason"],
            "notes": r["notes"],
        }

    def list_focus_sessions(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT * FROM focus_sessions ORDER BY started_at DESC LIMIT ?",
                (max(1, min(200, int(limit))),),
            ).fetchall()
        return [self._row_to_focus(r) for r in rows]

    # ---------- Learning Progress ----------
    def record_command_attempt(
        self,
        command_id: str,
        session_id: str,
        correct: bool,
        feedback: str = "",
    ) -> Dict[str, Any]:
        cid = str(command_id).strip()[:80]
        sid = str(session_id or f"sess_{datetime.now(timezone.utc).strftime('%Y-%m-%d')}").strip()[:80]
        now_dt = datetime.now(timezone.utc)
        now = now_dt.isoformat()
        clean_fb = str(redact_secrets(feedback))[:500]
        with self._lock:
            row = self._conn.execute("SELECT * FROM learning_progress WHERE command_id = ?", (cid,)).fetchone()
            if row:
                attempts = int(row["attempts"]) + 1
                correct_count = int(row["correct_count"]) + (1 if correct else 0)
                wrong_count = int(row["wrong_count"]) + (0 if correct else 1)
                last_sid = str(row["last_session_id"] or "")
                distinct_sessions = int(row["distinct_sessions"]) + (1 if correct and sid != last_sid else 0)
                # Honest mastery rule: >=3 correct across >=2 distinct sessions
                mastered = 1 if (correct_count >= 3 and distinct_sessions >= 2) else 0
                interval_days = 1 if not correct else (1 if correct_count == 1 else (3 if correct_count == 2 else 7))
                next_review = (now_dt + timedelta(days=interval_days)).isoformat()
                self._conn.execute(
                    """
                    UPDATE learning_progress
                    SET attempts=?, correct_count=?, wrong_count=?, distinct_sessions=?,
                        last_session_id=?, session_id=?, mastered=?, next_review_at=?,
                        last_practiced_at=?, last_feedback=?
                    WHERE command_id=?
                    """,
                    (attempts, correct_count, wrong_count, distinct_sessions, sid if correct else last_sid, sid, mastered, next_review, now, clean_fb, cid),
                )
            else:
                pid = f"prg_{uuid.uuid4().hex[:10]}"
                attempts = 1
                correct_count = 1 if correct else 0
                wrong_count = 0 if correct else 1
                distinct_sessions = 1 if correct else 0
                mastered = 0
                next_review = (now_dt + timedelta(days=1)).isoformat()
                self._conn.execute(
                    """
                    INSERT INTO learning_progress (
                        id, command_id, session_id, attempts, correct_count, wrong_count,
                        distinct_sessions, last_session_id, mastered, next_review_at,
                        last_practiced_at, last_feedback
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (pid, cid, sid, attempts, correct_count, wrong_count, distinct_sessions, sid if correct else "", mastered, next_review, now, clean_fb),
                )
            self._conn.commit()
            out = self._conn.execute("SELECT * FROM learning_progress WHERE command_id = ?", (cid,)).fetchone()
        return self._row_to_progress(out)

    def _row_to_progress(self, r: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": r["id"],
            "command_id": r["command_id"],
            "session_id": r["session_id"],
            "attempts": int(r["attempts"]),
            "correct_count": int(r["correct_count"]),
            "wrong_count": int(r["wrong_count"]),
            "distinct_sessions": int(r["distinct_sessions"]),
            "last_session_id": r["last_session_id"],
            "mastered": bool(r["mastered"]),
            "next_review_at": r["next_review_at"],
            "last_practiced_at": r["last_practiced_at"],
            "last_feedback": r["last_feedback"],
        }

    def get_learning_summary(self) -> Dict[str, Any]:
        today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        now_iso = utc_now_iso()
        with self._lock:
            rows = self._conn.execute("SELECT * FROM learning_progress ORDER BY last_practiced_at DESC").fetchall()
        items = [self._row_to_progress(r) for r in rows]
        mastered = [i for i in items if i["mastered"]]
        due_revision = [i for i in items if not i["mastered"] or (i["next_review_at"] and i["next_review_at"] <= now_iso)]
        practiced_today = [i for i in items if (i["last_practiced_at"] or "").startswith(today_prefix)]
        return {
            "total_practiced": len(items),
            "mastered_count": len(mastered),
            "practiced_today": len(practiced_today),
            "due_revision_count": len(due_revision),
            "items": items,
            "revision_queue": [i["command_id"] for i in due_revision[:25]],
        }

    # ---------- Validated JSON Backup & Restore ----------
    def export_backup(self) -> Dict[str, Any]:
        tables: Dict[str, List[Dict[str, Any]]] = {}
        with self._lock:
            for table in ALLOWED_TABLES:
                rows = self._conn.execute(f"SELECT * FROM {table}").fetchall()
                tables[table] = [redact_secrets(dict(r)) for r in rows]
        return {
            "app": "mayra-ai",
            "schema_version": SCHEMA_VERSION,
            "exported_at": utc_now_iso(),
            "tables": tables,
        }

    def import_backup(self, payload: Dict[str, Any], merge: bool = True) -> Dict[str, Any]:
        if not isinstance(payload, dict) or payload.get("app") != "mayra-ai":
            raise ValueError("Invalid backup file: expected 'app': 'mayra-ai'.")
        version = int(payload.get("schema_version") or 0)
        if version < 1 or version > SCHEMA_VERSION:
            raise ValueError(f"Unsupported backup schema_version: {version}.")
        tables = payload.get("tables")
        if not isinstance(tables, dict):
            raise ValueError("Invalid backup file: missing 'tables' object.")

        restored_counts: Dict[str, int] = {}
        with self._lock:
            try:
                self._conn.execute("BEGIN")
                for table in ALLOWED_TABLES:
                    rows = tables.get(table)
                    if rows is None:
                        continue
                    if not isinstance(rows, list):
                        raise ValueError(f"Backup table '{table}' must be a list.")
                    if len(rows) > MAX_BACKUP_ROWS_PER_TABLE:
                        raise ValueError(f"Backup table '{table}' exceeds maximum row limit.")
                    # Fetch valid columns from SQLite schema
                    col_info = self._conn.execute(f"PRAGMA table_info({table})").fetchall()
                    valid_cols = [str(c[1]) for c in col_info]
                    if not merge:
                        self._conn.execute(f"DELETE FROM {table}")
                    count = 0
                    for raw_row in rows:
                        if not isinstance(raw_row, dict):
                            raise ValueError(f"Invalid row object in backup table '{table}'.")
                        clean_row = redact_secrets(raw_row)
                        cols = [c for c in valid_cols if c in clean_row]
                        if not cols:
                            continue
                        placeholders = ", ".join(["?"] * len(cols))
                        col_sql = ", ".join(cols)
                        values = [
                            json.dumps(clean_row[c]) if isinstance(clean_row[c], (dict, list)) else clean_row[c]
                            for c in cols
                        ]
                        self._conn.execute(
                            f"INSERT OR REPLACE INTO {table} ({col_sql}) VALUES ({placeholders})",
                            tuple(values),
                        )
                        count += 1
                    restored_counts[table] = count
                self._conn.commit()
            except Exception:
                self._conn.rollback()
                raise
        self.log_audit("db_restore", target=str(self.db_path.name), detail=f"merge={merge} restored={restored_counts}")
        return {"ok": True, "merge": merge, "restored": restored_counts}


_GLOBAL_STORE: Optional[MayraSQLiteStore] = None
_GLOBAL_LOCK = threading.Lock()


def get_store(db_path: Optional[Path | str] = None) -> MayraSQLiteStore:
    global _GLOBAL_STORE
    if db_path is not None:
        return MayraSQLiteStore(db_path)
    with _GLOBAL_LOCK:
        if _GLOBAL_STORE is None:
            _GLOBAL_STORE = MayraSQLiteStore()
        return _GLOBAL_STORE
