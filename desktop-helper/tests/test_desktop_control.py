"""Unit and HTTP integration tests for MAYRA Linux desktop control (Kali, XFCE, X11)."""

from __future__ import annotations

import json
import sys
import tempfile
import threading
import time
import types
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List
from unittest.mock import patch

HELPER_DIR = Path(__file__).resolve().parents[1]
if str(HELPER_DIR) not in sys.path:
    sys.path.insert(0, str(HELPER_DIR))

import mayra_desktop  # noqa: E402


class _FakeExtents:
    def __init__(self, x: int, y: int, width: int, height: int) -> None:
        self.x = x
        self.y = y
        self.width = width
        self.height = height


class _FakeComponent:
    def __init__(self, ext: _FakeExtents) -> None:
        self._ext = ext

    def getExtents(self, _coord: Any) -> _FakeExtents:
        return self._ext


class _FakeTextIface:
    def __init__(self, text: str) -> None:
        self._text = text

    @property
    def characterCount(self) -> int:
        return len(self._text)

    def getText(self, start: int, end: int) -> str:
        return self._text[start:end]


class _FakeAtspiNode:
    def __init__(
        self,
        name: str,
        role: str,
        ext: _FakeExtents,
        children: List["_FakeAtspiNode"] | None = None,
        text: str = "",
        pid: int = 0,
    ) -> None:
        self.name = name
        self._role = role
        self._ext = ext
        self._children = list(children or [])
        self._text = text
        self._pid = pid

    @property
    def childCount(self) -> int:
        return len(self._children)

    def getChildAtIndex(self, idx: int) -> "_FakeAtspiNode":
        return self._children[idx]

    def getRoleName(self) -> str:
        return self._role

    def queryComponent(self) -> _FakeComponent:
        return _FakeComponent(self._ext)

    def queryText(self) -> _FakeTextIface:
        if self._text == "":
            raise NotImplementedError("No text")
        return _FakeTextIface(self._text)

    def get_process_id(self) -> int:
        return self._pid


def _make_fake_pyatspi(apps: List[_FakeAtspiNode]) -> types.ModuleType:
    mod = types.ModuleType("pyatspi")
    mod.DESKTOP_COORDS = 0

    class _Registry:
        @staticmethod
        def getDesktop(_idx: int) -> List[_FakeAtspiNode]:
            return apps

    mod.Registry = _Registry
    return mod


class TestLinuxDesktopControl(unittest.TestCase):
    def setUp(self) -> None:
        mayra_desktop.action_desktop_resume({})
        with mayra_desktop._DESKTOP_OBSERVE_LOCK:
            mayra_desktop._DESKTOP_OBSERVE_SEQ = 0
            mayra_desktop._DESKTOP_OBSERVED_ELEMENTS = {}
            mayra_desktop._DESKTOP_LAST_WINDOW = {}

    def tearDown(self) -> None:
        mayra_desktop.action_desktop_resume({})

    def test_installer_enables_pyatspi_gir_tesseract_and_system_site_packages(self) -> None:
        installer = (HELPER_DIR / "install.sh").read_text(encoding="utf-8")
        self.assertIn("python3-pyatspi", installer)
        self.assertIn("gir1.2-atspi-2.0", installer)
        self.assertIn("tesseract-ocr", installer)
        self.assertIn("--system-site-packages", installer)
        self.assertIn("include-system-site-packages = true", installer)
        self.assertIn('import pyatspi', installer)
        # Browser control installation must remain intact
        self.assertIn("playwright", installer)
        self.assertIn("install chromium", installer)

    def test_observe_prefers_atspi_returns_active_window_and_numbered_elements(self) -> None:
        editor_app = _FakeAtspiNode(
            "mousepad",
            "application",
            _FakeExtents(0, 0, 1000, 700),
            pid=4321,
            children=[
                _FakeAtspiNode("Save", "push button", _FakeExtents(20, 40, 80, 32)),
                _FakeAtspiNode("Document", "text", _FakeExtents(10, 80, 900, 500), text="Hello Kali"),
                _FakeAtspiNode("Password", "password text", _FakeExtents(20, 600, 200, 30), text="supersecret"),
                _FakeAtspiNode("Delete file", "push button", _FakeExtents(120, 40, 100, 32)),
                _FakeAtspiNode("Install package", "push button", _FakeExtents(230, 40, 120, 32)),
                _FakeAtspiNode("Send email", "push button", _FakeExtents(360, 40, 100, 32)),
                _FakeAtspiNode("Shutdown", "push button", _FakeExtents(470, 40, 100, 32)),
            ],
        )
        fake_pyatspi = _make_fake_pyatspi([editor_app])
        with (
            patch.dict(sys.modules, {"pyatspi": fake_pyatspi}),
            patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x1", "title": "Untitled - Mousepad", "app": "Mousepad", "pid": 4321}),
        ):
            res = mayra_desktop.action_desktop_observe({})

        self.assertTrue(res["ok"])
        self.assertEqual(res["source"], "atspi")
        self.assertEqual(res["active_window"]["title"], "Untitled - Mousepad")
        self.assertFalse(res["ai_vision_fallback_required"])
        elems = res["elements"]
        self.assertEqual([e["index"] for e in elems], list(range(1, len(elems) + 1)))
        by_name = {e["name"]: e for e in elems}
        self.assertTrue(by_name["Password"]["is_sensitive"])
        self.assertEqual(by_name["Password"]["text"], "[REDACTED]")
        for danger in ("Delete file", "Install package", "Send email", "Shutdown"):
            self.assertTrue(by_name[danger]["requires_confirmation"], danger)

    def test_observe_falls_back_to_ocr_then_ai_vision_only_as_last_option(self) -> None:
        tsv = "\n".join([
            "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext",
            "5\t1\t1\t1\t1\t1\t100\t200\t60\t22\t95\tDocuments",
            "5\t1\t1\t1\t2\t1\t100\t240\t70\t22\t91\tDownloads",
        ])
        with (
            patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x2", "title": "Thunar", "app": "Thunar", "pid": 11}),
            patch.object(mayra_desktop, "_desktop_observe_atspi", return_value=([], "pyatspi not installed")),
            patch.object(mayra_desktop.shutil, "which", return_value="/usr/bin/tesseract"),
            patch.object(mayra_desktop, "_capture_full_screen", side_effect=lambda p, _e: (p.write_bytes(b"\x89PNG"), "")[1] or ("scrot", "")),
            patch.object(mayra_desktop, "_run_cancelable", return_value={"ok": True, "returncode": 0, "stdout": tsv, "stderr": ""}),
        ):
            ocr_res = mayra_desktop.action_desktop_observe({})
        self.assertTrue(ocr_res["ok"])
        self.assertEqual(ocr_res["source"], "ocr")
        self.assertFalse(ocr_res["ai_vision_fallback_required"])
        self.assertEqual([e["name"] for e in ocr_res["elements"]], ["Documents", "Downloads"])

        # Now both AT-SPI and OCR find nothing -> AI vision flagged as last option
        with (
            patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x2", "title": "Blank", "app": "Blank", "pid": 11}),
            patch.object(mayra_desktop, "_desktop_observe_atspi", return_value=([], None)),
            patch.object(mayra_desktop.shutil, "which", return_value="/usr/bin/tesseract"),
            patch.object(mayra_desktop, "_capture_full_screen", side_effect=lambda p, _e: (p.write_bytes(b"\x89PNG"), "")[1] or ("scrot", "")),
            patch.object(mayra_desktop, "_run_cancelable", return_value={"ok": True, "returncode": 0, "stdout": "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n", "stderr": ""}),
        ):
            last_res = mayra_desktop.action_desktop_observe({"allow_ai_vision_fallback": True})
        self.assertTrue(last_res["ok"])
        self.assertEqual(last_res["source"], "ai_vision_needed")
        self.assertTrue(last_res["ai_vision_fallback_required"])
        self.assertTrue(last_res.get("image_base64"))

    def test_fast_mode_skips_cursor_glide_and_extra_sleeps(self) -> None:
        cmds: List[List[str]] = []

        def _fake_run(cmd: List[str], **_kwargs: Any) -> Dict[str, Any]:
            cmds.append(list(cmd))
            return {"ok": True, "returncode": 0, "stdout": "", "stderr": ""}

        with (
            patch.object(mayra_desktop, "IS_WINDOWS", False),
            patch.object(mayra_desktop.shutil, "which", return_value="/usr/bin/xdotool"),
            patch.object(mayra_desktop, "_smooth_move_mouse", side_effect=AssertionError("fast_mode must NOT glide cursor!")),
            patch.object(mayra_desktop, "_run_cancelable", side_effect=_fake_run),
            patch.object(mayra_desktop, "get_screen_size", return_value=(1920, 1080)),
            patch.object(mayra_desktop, "_notify_visual_cursor") as mock_notify,
            patch.object(mayra_desktop.time, "sleep", side_effect=AssertionError("fast_mode must NOT sleep!")),
        ):
            res = mayra_desktop.action_mouse_click({"x": 400, "y": 300, "clicks": 2, "fast_mode": True})

        self.assertTrue(res["ok"], res)
        self.assertTrue(res["fast_mode"])
        self.assertEqual(cmds[0], ["xdotool", "mousemove", "--sync", "400", "300"])
        self.assertEqual(cmds[1], ["xdotool", "click", "--repeat", "2", "--delay", "0", "1"])
        self.assertFalse(mock_notify.call_args.kwargs.get("animate", True))

    def test_typing_verifies_window_focus_before_and_text_appeared_after(self) -> None:
        # Wrong active window must abort BEFORE typing
        with (
            patch.object(mayra_desktop, "IS_WINDOWS", False),
            patch.object(mayra_desktop.shutil, "which", return_value="/usr/bin/xdotool"),
            patch.object(mayra_desktop, "action_focus_window", return_value={"ok": True, "verified_focus": True}),
            patch.object(mayra_desktop, "_verify_window_focus", return_value=(False, "Terminal - zsh")),
            patch.object(mayra_desktop, "_run_cancelable", side_effect=AssertionError("Must NOT type into wrong window!")),
        ):
            bad = mayra_desktop.action_type_text({"text": "hello", "window_title": "Mousepad", "fast_mode": True})
        self.assertFalse(bad["ok"])
        self.assertFalse(bad["focus_verified"])
        self.assertIn("Terminal - zsh", bad["error"])

        # Right window focused, but AT-SPI cannot confirm text -> return "unverified" (NOT "failed") and never retype
        run_calls: List[List[str]] = []

        def _count_run(cmd: List[str], **_kwargs: Any) -> Dict[str, Any]:
            run_calls.append(list(cmd))
            return {"ok": True, "returncode": 0, "stdout": "", "stderr": ""}

        with (
            patch.object(mayra_desktop, "IS_WINDOWS", False),
            patch.object(mayra_desktop.shutil, "which", side_effect=lambda b: "/usr/bin/xdotool" if b == "xdotool" else None),
            patch.object(mayra_desktop, "action_focus_window", return_value={"ok": True, "verified_focus": True}),
            patch.object(mayra_desktop, "_verify_window_focus", return_value=(True, "Untitled - Mousepad")),
            patch.object(mayra_desktop, "get_active_window_title", return_value="Untitled - Mousepad"),
            patch.object(mayra_desktop, "_run_cancelable", side_effect=_count_run),
            patch.object(mayra_desktop, "_verify_typed_text", return_value={"verified": False, "method": "atspi", "detail": "missing"}),
        ):
            miss = mayra_desktop.action_type_text({"text": "Line 1", "window_title": "Mousepad", "fast_mode": True})
        self.assertTrue(miss["ok"])
        self.assertEqual(miss["status"], "unverified")
        self.assertTrue(miss["unverified"])
        self.assertFalse(miss["verified_text"])
        self.assertEqual(miss["verification_method"], "atspi")
        self.assertNotIn("error", miss)
        self.assertEqual(len(run_calls), 1)

    def test_simulated_editor_three_lines_save_test_txt(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_file = Path(tmp) / "test.txt"
            typed_lines = "Line 1 from MAYRA\nLine 2 Kali XFCE\nLine 3 verified"
            editor_buffer = {"content": ""}

            def _fake_exec(cmd: List[str], **_kwargs: Any) -> Dict[str, Any]:
                if cmd[:2] == ["xdotool", "type"]:
                    editor_buffer["content"] += cmd[-1]
                elif cmd[:2] == ["xdotool", "key"] and cmd[-1] == "ctrl+s":
                    out_file.write_text(editor_buffer["content"], encoding="utf-8")
                return {"ok": True, "returncode": 0, "stdout": "", "stderr": ""}

            with (
                patch.object(mayra_desktop, "IS_WINDOWS", False),
                patch.object(mayra_desktop.shutil, "which", side_effect=lambda b: f"/usr/bin/{b}" if b in ("xdotool", "wmctrl") else None),
                patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x9", "title": "Untitled - Mousepad", "app": "Mousepad", "pid": 99}),
                patch.object(mayra_desktop, "get_active_window_title", return_value="Untitled - Mousepad"),
                patch.object(mayra_desktop, "_run_cancelable", side_effect=_fake_exec),
                patch.object(mayra_desktop, "_read_atspi_active_text", side_effect=lambda _t: editor_buffer["content"]),
            ):
                t_res = mayra_desktop.action_desktop_act({
                    "op": "type",
                    "window_title": "Mousepad",
                    "text": typed_lines,
                    "fast_mode": True,
                })
                s_res = mayra_desktop.action_desktop_act({
                    "op": "hotkey",
                    "key": "ctrl+s",
                    "fast_mode": True,
                })

            self.assertTrue(t_res["ok"], t_res)
            self.assertTrue(t_res["focus_verified"])
            self.assertTrue(t_res["verified_text"])
            self.assertEqual(t_res["verification_method"], "atspi")
            self.assertTrue(s_res["ok"], s_res)
            self.assertTrue(out_file.exists())
            self.assertEqual(out_file.read_text(encoding="utf-8"), typed_lines)

    def test_simulated_file_manager_scroll_and_open_folder(self) -> None:
        folder_app = _FakeAtspiNode(
            "thunar",
            "application",
            _FakeExtents(0, 0, 1280, 720),
            pid=777,
            children=[_FakeAtspiNode("Projects", "icon", _FakeExtents(200, 180, 96, 96))],
        )
        cmds: List[List[str]] = []

        def _fake_exec(cmd: List[str], **_kwargs: Any) -> Dict[str, Any]:
            cmds.append(list(cmd))
            return {"ok": True, "returncode": 0, "stdout": "", "stderr": ""}

        with (
            patch.dict(sys.modules, {"pyatspi": _make_fake_pyatspi([folder_app])}),
            patch.object(mayra_desktop, "IS_WINDOWS", False),
            patch.object(mayra_desktop.shutil, "which", side_effect=lambda b: f"/usr/bin/{b}" if b in ("xdotool", "wmctrl") else None),
            patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x7", "title": "Home - Thunar", "app": "Thunar", "pid": 777}),
            patch.object(mayra_desktop, "_run_cancelable", side_effect=_fake_exec),
            patch.object(mayra_desktop, "get_screen_size", return_value=(1280, 720)),
            patch.object(mayra_desktop, "_notify_visual_cursor"),
        ):
            scroll_res = mayra_desktop.action_desktop_act({"op": "scroll", "direction": "down", "amount": 5, "fast_mode": True})
            obs = mayra_desktop.action_desktop_observe({})
            open_res = mayra_desktop.action_desktop_act({"op": "double_click", "index": 1, "observe_id": obs["observe_id"], "fast_mode": True})

        self.assertTrue(scroll_res["ok"], scroll_res)
        self.assertTrue(obs["ok"], obs)
        self.assertEqual(obs["elements"][0]["name"], "Projects")
        self.assertTrue(open_res["ok"], open_res)
        self.assertTrue(any(c[:4] == ["xdotool", "click", "--repeat", "5"] for c in cmds))
        self.assertTrue(any(c == ["xdotool", "click", "--repeat", "2", "--delay", "0", "1"] for c in cmds))

    def test_stop_cancels_in_flight_subprocess_and_blocks_actions_until_resume(self) -> None:
        result_box: Dict[str, Any] = {}

        def _run_long() -> None:
            result_box["res"] = mayra_desktop._run_cancelable([sys.executable, "-c", "import time; time.sleep(10)"], timeout=12)

        worker = threading.Thread(target=_run_long, daemon=True)
        worker.start()
        time.sleep(0.15)
        stop_res = mayra_desktop.action_desktop_stop({"source": "voice", "reason": "User said STOP"})
        worker.join(timeout=3.0)

        self.assertTrue(stop_res["ok"])
        self.assertTrue(stop_res["stopped"])
        self.assertFalse(worker.is_alive())
        self.assertTrue(result_box["res"].get("stopped"), result_box)

        # While stopped, desktop actions fail immediately with stopped=True
        blocked = mayra_desktop.action_desktop_act({"op": "scroll", "direction": "down"})
        self.assertFalse(blocked["ok"])
        self.assertTrue(blocked["stopped"])

        # After resume, flag is cleared
        resumed = mayra_desktop.action_desktop_resume({})
        self.assertTrue(resumed["ok"])
        self.assertFalse(resumed["stopped"])
        self.assertIsNone(mayra_desktop._check_desktop_stopped())

    def test_confirmation_gates_for_delete_shell_install_send_shutdown(self) -> None:
        self.assertTrue(mayra_desktop.action_delete_path({"path": "/tmp/a.txt"}).get("needs_confirmation"))
        self.assertTrue(mayra_desktop.action_run_shell({"command": "ls"}).get("needs_confirmation"))
        self.assertTrue(mayra_desktop.action_run_shell({"command": "apt install vim"}).get("needs_confirmation"))
        self.assertTrue(mayra_desktop.action_system_power({"action": "shutdown"}).get("needs_confirmation"))

        editor_app = _FakeAtspiNode(
            "app",
            "application",
            _FakeExtents(0, 0, 800, 600),
            pid=55,
            children=[
                _FakeAtspiNode("Delete", "push button", _FakeExtents(10, 10, 60, 24)),
                _FakeAtspiNode("Send", "push button", _FakeExtents(80, 10, 60, 24)),
                _FakeAtspiNode("Install", "push button", _FakeExtents(150, 10, 60, 24)),
                _FakeAtspiNode("Shutdown", "push button", _FakeExtents(220, 10, 80, 24)),
            ],
        )
        with (
            patch.dict(sys.modules, {"pyatspi": _make_fake_pyatspi([editor_app])}),
            patch.object(mayra_desktop, "_get_active_window_info", return_value={"id": "0x5", "title": "App", "app": "app", "pid": 55}),
        ):
            obs = mayra_desktop.action_desktop_observe({})
            for el in obs["elements"]:
                res = mayra_desktop.action_desktop_act({"op": "click", "index": el["index"], "observe_id": obs["observe_id"]})
                self.assertFalse(res["ok"], el["name"])
                self.assertTrue(res.get("needs_confirmation"), el["name"])

    def test_http_stop_and_resume_endpoints(self) -> None:
        class _Dummy:
            def snapshot(self, cfg=None):
                return {}

            def status(self):
                return {}

        handler_cls = mayra_desktop.make_handler(
            expected_token="test-token",
            audio_hub=_Dummy(),
            hotkey_service=_Dummy(),
            presence=_Dummy(),
            clipboard_service=_Dummy(),
        )
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
        port = server.server_address[1]
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            def _post(path: str, payload: Dict[str, Any]) -> Dict[str, Any]:
                req = urllib.request.Request(
                    f"http://127.0.0.1:{port}{path}",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json", "X-Mayra-Token": "test-token"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=5) as resp:
                    return json.loads(resp.read().decode("utf-8"))

            stopped = _post("/stop", {"source": "button"})
            self.assertTrue(stopped["ok"])
            self.assertTrue(stopped["stopped"])
            resumed = _post("/resume", {})
            self.assertTrue(resumed["ok"])
            self.assertFalse(resumed["stopped"])
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
