"""Automated unit tests for MAYRA AI desktop-helper modules (no live X11/Kali required)."""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

HELPER_DIR = Path(__file__).resolve().parents[1]
if str(HELPER_DIR) not in sys.path:
    sys.path.insert(0, str(HELPER_DIR))

from modules.focus_mode import HARD_ALLOWLIST_KEYWORDS, FocusModeController, parse_wmctrl_windows
from modules.linux_tutor import analyze_attempt, get_tutor_progress
from modules.monitoring import gpu_monitor
from modules.self_repair import ALLOWED_REPAIRS, run_safe_repair, scan_kali_tools
from modules.storage_sqlite import MayraSQLiteStore, redact_secrets
from modules.xfce_settings import get_xfce_setting, set_wallpaper, set_xfce_setting


def _fake_proc(cmd, returncode=0, stdout="", stderr=""):
    return subprocess.CompletedProcess(args=cmd, returncode=returncode, stdout=stdout, stderr=stderr)


class TestMayraSQLiteStore(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_mayra.db"
        self.store = MayraSQLiteStore(self.db_path)

    def tearDown(self):
        self.store.close()
        self.tmpdir.cleanup()

    def test_memory_crud_dedup_and_secret_redaction(self):
        raw_secret = "AIzaSyD1234567890abcdefghijklmnopqrs"
        saved = self.store.upsert_memory({
            "category": "fact",
            "title": "Kali Note",
            "content": f"Remember key {raw_secret} for lab",
            "sensitive": True,
            "approved": False,
        })
        self.assertFalse(saved["approved"])
        self.assertNotIn(raw_secret, saved["content"])
        self.assertIn("[REDACTED", saved["content"])

        # Duplicate upsert should deduplicate
        dup = self.store.upsert_memory({
            "category": "fact",
            "title": "Kali Note",
            "content": f"Remember key {raw_secret} for lab",
        })
        self.assertTrue(dup.get("deduplicated"))
        self.assertEqual(len(self.store.list_memories()), 1)

        approved = self.store.approve_memory(saved["id"], True)
        self.assertIsNotNone(approved)
        self.assertTrue(approved["approved"])

        self.assertTrue(self.store.delete_memory(saved["id"]))
        self.assertEqual(len(self.store.list_memories()), 0)

    def test_tfidf_search_and_backup_restore_validation(self):
        self.store.upsert_memory({"category": "skill", "title": "Nmap Scanning", "content": "nmap -sV discovers service versions"})
        self.store.upsert_memory({"category": "goal", "title": "Japan Trip", "content": "Learn JLPT N5 kanji and hiragana"})

        hits = self.store.search_memories("nmap service versions")
        self.assertGreaterEqual(len(hits), 1)
        self.assertEqual(hits[0]["title"], "Nmap Scanning")

        backup = self.store.export_backup()
        self.assertEqual(backup["app"], "mayra-ai")
        self.assertIn("memories", backup["tables"])

        # Reject malformed backup
        with self.assertRaises(ValueError):
            self.store.import_backup({"app": "wrong-app", "tables": {}})

        # Clear and restore into fresh DB
        other_db = MayraSQLiteStore(Path(self.tmpdir.name) / "restored.db")
        try:
            res = other_db.import_backup(backup, merge=True)
            self.assertGreaterEqual(res["restored"].get("memories", 0), 2)
            self.assertEqual(len(other_db.list_memories()), 2)
        finally:
            other_db.close()

    def test_redact_secrets_helper(self):
        self.assertIn("[REDACTED", str(redact_secrets("password=supersecretvalue123")))
        self.assertIn("[REDACTED", str(redact_secrets("Bearer abcdefghijklmnopqrstuvwxyz123456")))


class TestXfceSettings(unittest.TestCase):
    def test_wallpaper_validation_and_mocked_xfconf(self):
        # Reject unsupported extension
        bad_ext = set_wallpaper("/tmp/not_an_image.txt", check_binary=lambda _: "/usr/bin/xfconf-query")
        self.assertFalse(bad_ext["ok"])

        with tempfile.TemporaryDirectory(dir=Path.home()) as td:
            img = Path(td) / "wall.png"
            img.write_bytes(b"\x89PNG\r\n\x1a\n")
            calls = []

            def runner(cmd, timeout=5.0):
                calls.append(cmd)
                if "-l" in cmd:
                    return _fake_proc(cmd, stdout="/backdrop/screen0/monitor0/workspace0/last-image\n")
                return _fake_proc(cmd, stdout="")

            with patch("modules.xfce_settings.shutil.which", return_value="/usr/bin/xfconf-query"):
                res = set_wallpaper(str(img), runner=runner, check_binary=lambda _: "/usr/bin/xfconf-query")
            self.assertTrue(res["ok"])
            self.assertTrue(any("-s" in c and str(img) in c for c in calls))

    def test_setting_allowlist_and_range_validation(self):
        denied = set_xfce_setting("arbitrary_key", "val", check_binary=lambda _: "/usr/bin/xfconf-query")
        self.assertFalse(denied["ok"])
        bad_size = set_xfce_setting("panel_size", "500", check_binary=lambda _: "/usr/bin/xfconf-query")
        self.assertFalse(bad_size["ok"])

        ok_res = set_xfce_setting(
            "compositor_enabled",
            "true",
            runner=lambda cmd, timeout=4.0: _fake_proc(cmd, stdout=""),
            check_binary=lambda _: "/usr/bin/xfconf-query",
        )
        self.assertTrue(ok_res["ok"])

        get_res = get_xfce_setting(
            "compositor_enabled",
            runner=lambda cmd, timeout=4.0: _fake_proc(cmd, stdout="true\n"),
            check_binary=lambda _: "/usr/bin/xfconf-query",
        )
        self.assertTrue(get_res["ok"])
        self.assertEqual(get_res["value"], "true")


class TestLinuxTutor(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.store = MayraSQLiteStore(Path(self.tmpdir.name) / "tutor.db")

    def tearDown(self):
        self.store.close()
        self.tmpdir.cleanup()

    def test_dangerous_command_blocked_and_hinglish_feedback(self):
        blocked = analyze_attempt(
            user_command="rm -rf /important",
            expected_command="ls -la",
            command_id="ls",
            store=self.store,
        )
        self.assertEqual(blocked["verification_mode"], "safety_block")
        self.assertFalse(blocked["correct"])

        almost = analyze_attempt(
            user_command="ls",
            expected_command="ls -la",
            command_id="ls",
            session_id="s1",
            store=self.store,
        )
        self.assertFalse(almost["correct"])
        self.assertIn("-la", almost["missing_flags"])
        self.assertTrue(almost["feedback_hinglish"])

    def test_multi_session_mastery_rule(self):
        # 2 correct in same session -> not mastered yet
        analyze_attempt("ss -tuln", "ss -tuln", "ss", session_id="day1", store=self.store)
        r2 = analyze_attempt("ss -tuln", "ss -tuln", "ss", session_id="day1", store=self.store)
        self.assertFalse(r2["progress"]["mastered"])

        # 3rd correct in a SECOND distinct session -> mastered!
        r3 = analyze_attempt("ss -tuln", "ss -tuln", "ss", session_id="day2", store=self.store)
        self.assertTrue(r3["progress"]["mastered"])
        summary = get_tutor_progress(store=self.store)
        self.assertEqual(summary["mastered_count"], 1)


class TestFocusModeController(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.store = MayraSQLiteStore(Path(self.tmpdir.name) / "focus.db")

    def tearDown(self):
        self.store.close()
        self.tmpdir.cleanup()

    def test_hard_allowlist_minimize_override_and_emergency_exit(self):
        wmctrl_out = "\n".join([
            "0x01 0 kali MAYRA AI - Personal Assistant",
            "0x02 -1 kali xfce4-panel",
            "0x03 0 kali Visual Studio Code",
            "0x04 0 kali YouTube Music - Browser",
        ])
        self.assertEqual(len(parse_wmctrl_windows(wmctrl_out)), 4)

        calls = []

        def runner(cmd, timeout=4.0):
            calls.append(cmd)
            if cmd == ["wmctrl", "-l"]:
                return _fake_proc(cmd, stdout=wmctrl_out)
            return _fake_proc(cmd, stdout="")

        ctrl = FocusModeController(
            runner=runner,
            check_binary=lambda name: "/usr/bin/wmctrl" if name == "wmctrl" else None,
            store=self.store,
        )
        start_res = ctrl.start(mode_name="Deep Study", allowlist=["code"], enable_thread=False)
        self.assertTrue(start_res["ok"])
        minimized_ids = [c[3] for c in calls if "add,hidden" in c]
        # Hard allowlist (MAYRA, panel) and user allowlist (code) MUST NOT be minimized
        self.assertEqual(minimized_ids, ["0x04"])
        for kw in ("mayra", "xfce4-panel", "xfce4-terminal"):
            self.assertIn(kw, HARD_ALLOWLIST_KEYWORDS)

        ov = ctrl.add_override("youtube", minutes=10, reason="Lecture video")
        self.assertTrue(ov["ok"])
        calls.clear()
        ctrl.enforce_once()
        self.assertEqual([c for c in calls if "add,hidden" in c], [])

        stop_res = ctrl.stop(exit_reason="emergency", emergency=True)
        self.assertTrue(stop_res["ok"])
        self.assertEqual(stop_res["restored_windows"], 1)
        self.assertTrue(any("remove,hidden" in c and "0x04" in c for c in calls))


class TestSelfRepairAndGpuMonitor(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "repair.db"
        self.backup_dir = Path(self.tmpdir.name) / "backups"
        self.cache_dir = Path(self.tmpdir.name) / "cache"
        self.store = MayraSQLiteStore(self.db_path)

    def tearDown(self):
        self.store.close()
        self.tmpdir.cleanup()

    def test_allowlisted_repairs_and_rollback_on_verify_fail(self):
        self.assertIn("verify_sqlite", ALLOWED_REPAIRS)
        denied = run_safe_repair("delete_everything", store=self.store, backup_dir=self.backup_dir)
        self.assertFalse(denied["ok"])

        ok_res = run_safe_repair("verify_sqlite", store=self.store, backup_dir=self.backup_dir)
        self.assertTrue(ok_res["ok"])
        self.assertTrue(ok_res["verified"])
        self.assertTrue(Path(ok_res["backup_file"]).exists())

        fail_res = run_safe_repair(
            "vacuum_sqlite",
            store=self.store,
            backup_dir=self.backup_dir,
            force_verify_fail=True,
        )
        self.assertFalse(fail_res["ok"])
        self.assertTrue(fail_res["rolled_back"])

        tools = scan_kali_tools(check_binary=lambda b: "/usr/bin/python3" if b == "python3" else None)
        self.assertIn("python3", tools["installed"])
        self.assertGreater(len(tools["missing"]), 0)

    def test_gpu_monitor_one_shot_dormancy(self):
        gpu_monitor.reset_gpu_probe_cache()
        first = gpu_monitor.get_gpu_metrics()
        self.assertFalse(first["available"])
        self.assertTrue(first["dormant"])
        self.assertTrue(gpu_monitor._GPU_CHECKED)
        second = gpu_monitor.get_gpu_metrics()
        self.assertFalse(second["available"])
        self.assertTrue(second["dormant"])


class TestVisibleCursorAndOverlay(unittest.TestCase):
    def test_cursor_controller_animation_and_overlay_sync(self):
        from modules.cursor.cursor_animation import build_smooth_path
        from modules.cursor.cursor_controller import (
            animate_cursor_to,
            get_cursor_state,
            hide_ai_cursor,
            move_ai_cursor,
            set_cursor_listener,
            show_ai_cursor,
        )
        from modules.overlay.overlay_manager import OverlayManager

        path = build_smooth_path((0.0, 0.0), (400.0, 300.0), steps=10)
        self.assertEqual(len(path), 10)
        self.assertEqual(path[-1], (400.0, 300.0))

        mgr = OverlayManager()
        received = []
        set_cursor_listener(lambda st: (received.append(st), mgr.sync_cursor(st)))
        try:
            show_ai_cursor()
            st1 = move_ai_cursor(120.0, 140.0, label="Left Click")
            self.assertTrue(st1["visible"])
            self.assertEqual(st1["x"], 120.0)
            self.assertEqual(st1["label"], "Left Click")

            st2 = animate_cursor_to(320.0, 260.0, label="Scroll Down")
            self.assertEqual(st2["x"], 320.0)
            self.assertEqual(st2["y"], 260.0)
            self.assertGreaterEqual(len(received), 3)

            snap = mgr.snapshot()
            self.assertEqual(snap["cursor"]["label"], "Scroll Down")
            hide_ai_cursor()
            self.assertFalse(get_cursor_state()["visible"])
        finally:
            set_cursor_listener(None)


class TestKeyboardAndSecurityHelpers(unittest.TestCase):
    def test_x11_key_normalization_and_safety(self):
        import mayra_desktop as md

        self.assertEqual(md._normalize_x11_key("enter"), ("Return", None))
        self.assertEqual(md._normalize_x11_key("ctrl+enter"), ("ctrl+Return", None))
        self.assertEqual(md._normalize_x11_key("esc"), ("Escape", None))
        self.assertEqual(md._normalize_x11_key("pagedown"), ("Page_Down", None))
        self.assertEqual(md._normalize_x11_key("ctrl+shift+v"), ("ctrl+shift+v", None))
        self.assertEqual(md._normalize_x11_key("F5"), ("F5", None))

        bad_key, err = md._normalize_x11_key("Return; rm -rf /")
        self.assertIsNone(bad_key)
        self.assertIsNotNone(err)

    def test_terminal_detection_for_clipboard_paste(self):
        import mayra_desktop as md

        self.assertTrue(md._is_terminal_window_title("aditya@kali: ~ — xfce4-terminal"))
        self.assertTrue(md._is_terminal_window_title("QTerminal"))
        self.assertFalse(md._is_terminal_window_title("Flipkart - Google Chrome"))


if __name__ == "__main__":
    unittest.main()
