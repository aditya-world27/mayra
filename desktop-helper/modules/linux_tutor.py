"""
MAYRA AI — Linux Command Learning Tutor (Local SQLite + Hinglish Feedback)

Evaluates user command attempts by syntax/flag analysis (never silently executes
dangerous commands), distinguishes syntax-check vs. real safe execution, and
tracks multi-session mastery (>= 3 correct across >= 2 distinct sessions).
"""

from __future__ import annotations

import re
import shlex
import shutil
import subprocess
from typing import Any, Dict, List, Optional

from .storage_sqlite import MayraSQLiteStore, get_store, redact_secrets

# Strictly read-only safe commands permitted for optional real execution check
SAFE_SANDBOX_BINARIES = {"pwd", "ls", "whoami", "id", "uname", "date", "echo", "cal", "hostname", "arch", "uptime", "df", "free"}

DANGEROUS_PATTERNS = [
    r"\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\b",
    r"\bdd\s+if=",
    r"\bmkfs(\.[a-z0-9]+)?\b",
    r":\(\)\s*\{\s*:\|:\s*&\s*\};:",
    r"\bchmod\s+-R\s+777\s+/",
    r"\b(shutdown|reboot|poweroff|init\s+0)\b",
    r"\bcurl\b.*\|\s*(sh|bash)",
    r"\bwget\b.*\|\s*(sh|bash)",
]


def _is_dangerous_command(cmd: str) -> Optional[str]:
    for pat in DANGEROUS_PATTERNS:
        if re.search(pat, cmd, re.IGNORECASE):
            return "Blocked dangerous pattern! Never run destructive system commands without understanding backups and scope."
    return None


def _normalize_tokens(cmd: str) -> List[str]:
    try:
        return shlex.split(cmd.strip())
    except ValueError:
        return cmd.strip().split()


def analyze_attempt(
    user_command: str,
    expected_command: str,
    command_id: str,
    safety_tier: str = "safe",
    session_id: str = "",
    run_safe_check: bool = False,
    store: Optional[MayraSQLiteStore] = None,
) -> Dict[str, Any]:
    """Grade a learner's command attempt with Hinglish feedback and persist progress."""
    raw_user = str(user_command or "").strip()
    raw_expected = str(expected_command or "").strip()
    if not raw_user:
        return {"ok": False, "error": "Command input is required."}

    danger_msg = _is_dangerous_command(raw_user)
    if danger_msg:
        return {
            "ok": True,
            "correct": False,
            "verification_mode": "safety_block",
            "score": 0,
            "feedback_en": danger_msg,
            "feedback_hinglish": f"Ruko! {danger_msg} Pehle safe dry-run seekho.",
            "missing_flags": [],
            "extra_tokens": [],
        }

    u_toks = _normalize_tokens(raw_user)
    e_toks = _normalize_tokens(raw_expected) if raw_expected else []
    u_base = u_toks[0] if u_toks else ""
    e_base = e_toks[0] if e_toks else ""

    u_flags = {t for t in u_toks[1:] if t.startswith("-")}
    e_flags = {t for t in e_toks[1:] if t.startswith("-")}
    missing_flags = sorted(e_flags - u_flags)
    extra_tokens = [t for t in u_toks[1:] if e_toks and t not in e_toks[1:] and t not in missing_flags]

    # Score calculation
    if not e_toks:
        score = 50
        correct = False
        fb_en = "No reference solution provided; syntax tokenized."
        fb_hi = "Reference answer nahi tha, syntax tokenize kar liya hai."
    elif u_base != e_base:
        score = 15
        correct = False
        fb_en = f"Wrong command base: you typed '{u_base}', expected '{e_base}'."
        fb_hi = f"Galat command start kiya: tumne '{u_base}' likha, sahi command '{e_base}' se shuru hoti hai."
    elif raw_user == raw_expected or (u_toks == e_toks):
        score = 100
        correct = True
        fb_en = f"Exact match! '{raw_user}' uses the right command and flags."
        fb_hi = f"Shabaash! Bilkul sahi — '{raw_user}' exact syntax aur flags ke saath match ho gaya."
    elif not missing_flags and u_base == e_base:
        score = 85
        correct = True
        fb_en = f"Good! Base command '{u_base}' and required flags match."
        fb_hi = f"Badhiya! Base command '{u_base}' aur zaroori flags sahi hain."
    else:
        matched_ratio = 1.0 - (len(missing_flags) / max(1, len(e_flags)))
        score = int(round(40 + 40 * matched_ratio))
        correct = False
        miss_str = ", ".join(missing_flags)
        fb_en = f"Almost there! You used '{u_base}', but missed flag(s): {miss_str}."
        fb_hi = f"Kareeb pahunch gaye! '{u_base}' sahi hai, bas ye flag(s) miss ho gaye: {miss_str}."

    verification_mode = "syntax_check"
    execution_output: Optional[str] = None
    if (
        run_safe_check
        and safety_tier == "safe"
        and u_base in SAFE_SANDBOX_BINARIES
        and shutil.which(u_base)
    ):
        try:
            proc = subprocess.run(
                u_toks,
                capture_output=True,
                text=True,
                timeout=3.0,
                check=False,
            )
            verification_mode = "real_execution_verified"
            out = (proc.stdout or proc.stderr or "").strip()[:600]
            execution_output = str(redact_secrets(out))
            if proc.returncode != 0:
                correct = False
                score = min(score, 55)
                fb_hi += f" (Real run ne exit code {proc.returncode} diya.)"
        except Exception as exc:
            verification_mode = "syntax_check"
            execution_output = f"Could not execute safely: {exc}"

    db = store or get_store()
    progress = db.record_command_attempt(
        command_id=command_id or e_base or "unknown",
        session_id=session_id,
        correct=correct,
        feedback=fb_hi,
    )
    return {
        "ok": True,
        "command_id": command_id or e_base,
        "correct": correct,
        "score": score,
        "verification_mode": verification_mode,
        "execution_output": execution_output,
        "feedback_en": fb_en,
        "feedback_hinglish": fb_hi,
        "missing_flags": missing_flags,
        "extra_tokens": extra_tokens[:8],
        "progress": progress,
    }


def get_tutor_progress(store: Optional[MayraSQLiteStore] = None) -> Dict[str, Any]:
    db = store or get_store()
    return {"ok": True, **db.get_learning_summary()}
