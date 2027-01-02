"""Phase 1 reliability tests for persistent bash session (120s max) and unverified typing."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, List
from unittest.mock import patch

HELPER_DIR = Path(__file__).resolve().parents[1]
if str(HELPER_DIR) not in sys.path:
    sys.path.insert(0, str(HELPER_DIR))

import mayra_desktop  # noqa: E402


class TestPhase1Reliability(unittest.TestCase):
    def setUp(self) -> None:
        mayra_desktop.action_desktop_resume({})
        mayra_desktop._reset_persistent_bash_session()

    def tearDown(self) -> None:
        mayra_desktop._reset_persistent_bash_session()
        mayra_desktop.action_desktop_resume({})

    def test_persistent_bash_remembers_cd_and_variables(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            real_tmp = os.path.realpath(tmp)
            r1 = mayra_desktop.action_run_shell({"command": f"cd {real_tmp}", "confirmed": True})
            self.assertTrue(r1["ok"], r1)
            self.assertTrue(r1["persistent_session"])

            r2 = mayra_desktop.action_run_shell({"command": "pwd", "confirmed": True})
            self.assertTrue(r2["ok"], r2)
            self.assertEqual(os.path.realpath(r2["stdout"].strip()), real_tmp)
            self.assertEqual(os.path.realpath(r2["cwd"]), real_tmp)

            r3 = mayra_desktop.action_run_shell({"command": "MAYRA_TEST_VAR=goose_ok", "confirmed": True})
            self.assertTrue(r3["ok"], r3)

            r4 = mayra_desktop.action_run_shell({"command": "echo $MAYRA_TEST_VAR", "confirmed": True})
            self.assertTrue(r4["ok"], r4)
            self.assertEqual(r4["stdout"].strip(), "goose_ok")

    def test_shell_timeout_cap_is_120s(self) -> None:
        self.assertEqual(mayra_desktop.MAX_SHELL_TIMEOUT_SEC, 120)
        r_90 = mayra_desktop.action_run_shell({"command": "echo ok90", "confirmed": True, "timeout_sec": 90})
        self.assertTrue(r_90["ok"], r_90)
        self.assertEqual(r_90["timeout_sec"], 90)

        r_over = mayra_desktop.action_run_shell({"command": "echo ok120", "confirmed": True, "timeout_sec": 240})
        self.assertTrue(r_over["ok"], r_over)
        self.assertEqual(r_over["timeout_sec"], 120)

    def test_persistent_bash_recovers_after_timeout(self) -> None:
        r_to = mayra_desktop.action_run_shell({"command": "sleep 5", "confirmed": True, "timeout_sec": 2})
        self.assertFalse(r_to["ok"])
        self.assertTrue(r_to.get("timed_out"))
        self.assertTrue(r_to.get("session_reset"))

        r_next = mayra_desktop.action_run_shell({"command": "echo recovered", "confirmed": True})
        self.assertTrue(r_next["ok"], r_next)
        self.assertEqual(r_next["stdout"].strip(), "recovered")

    def test_typing_unverified_for_atspi_ocr_and_unavailable_never_retypes(self) -> None:
        for method in ("atspi", "ocr", "unavailable"):
            with self.subTest(method=method):
                calls: List[List[str]] = []

                def _record(cmd: List[str], **_kwargs: Any) -> Dict[str, Any]:
                    calls.append(list(cmd))
                    return {"ok": True, "returncode": 0, "stdout": "", "stderr": ""}

                with (
                    patch.object(mayra_desktop, "IS_WINDOWS", False),
                    patch.object(mayra_desktop.shutil, "which", side_effect=lambda b: "/usr/bin/xdotool" if b == "xdotool" else None),
                    patch.object(mayra_desktop, "get_active_window_title", return_value="Mousepad"),
                    patch.object(mayra_desktop, "_run_cancelable", side_effect=_record),
                    patch.object(
                        mayra_desktop,
                        "_verify_typed_text",
                        return_value={"verified": False, "method": method, "detail": f"{method} could not confirm"},
                    ),
                ):
                    res = mayra_desktop.action_type_text({"text": "hello world", "fast_mode": True})

                self.assertTrue(res["ok"], res)
                self.assertEqual(res["status"], "unverified")
                self.assertTrue(res["unverified"])
                self.assertFalse(res["verified_text"])
                self.assertEqual(res["verification_method"], method)
                self.assertNotIn("error", res)
                # Must type exactly once — never retype automatically
                self.assertEqual(len(calls), 1)


if __name__ == "__main__":
    unittest.main()
