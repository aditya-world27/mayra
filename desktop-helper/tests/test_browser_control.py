"""Unit and HTTP integration tests for MAYRA desktop-helper browser control."""

from __future__ import annotations

import json
import sys
import tempfile
import threading
import unittest
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional
from unittest.mock import patch

HELPER_DIR = Path(__file__).resolve().parents[1]
if str(HELPER_DIR) not in sys.path:
    sys.path.insert(0, str(HELPER_DIR))

import mayra_desktop  # noqa: E402


class _ThreadChecked:
    def __init__(self, owner_tid: int, tracker: Dict[str, Any]) -> None:
        self._owner_tid = owner_tid
        self._tracker = tracker

    def _assert_same_thread(self, op_name: str) -> None:
        cur_tid = threading.get_ident()
        self._tracker["call_threads"].add(cur_tid)
        if cur_tid != self._owner_tid:
            raise RuntimeError(f"cannot switch to a different thread ({op_name}: owner={self._owner_tid}, caller={cur_tid})")


class _FakeLocator(_ThreadChecked):
    def __init__(self, page: "_FakePage", selector: str) -> None:
        super().__init__(page._owner_tid, page._tracker)
        self._page = page
        self._selector = selector

    @property
    def first(self) -> "_FakeLocator":
        return self

    def count(self) -> int:
        self._assert_same_thread("locator.count")
        return 0 if self._page._fail_actions else 1

    def scroll_into_view_if_needed(self, timeout: int = 4000) -> None:
        self._assert_same_thread("locator.scroll_into_view_if_needed")

    def focus(self, timeout: int = 8000) -> None:
        self._assert_same_thread("locator.focus")
        if self._page._fail_actions:
            raise RuntimeError("Element not focusable")
        self._page._actions.append(("focus", self._selector))

    def click(self, timeout: int = 8000) -> None:
        self._assert_same_thread("locator.click")
        if self._page._fail_actions:
            raise RuntimeError("Click timed out: target detached")
        self._page._actions.append(("click", self._selector))
        if self._page._navigate_on_click:
            self._page.url = self._page._navigate_on_click
            self._page._title = "Product Detail"
            self._page._body_text = "Noise Headphones Price ₹1,999 Rating 4.5 ★"

    def fill(self, value: str, timeout: int = 8000) -> None:
        self._assert_same_thread("locator.fill")
        if self._page._fail_actions:
            raise RuntimeError("Input is disabled")
        self._page._actions.append(("fill", self._selector, value))
        self._page._last_filled = value

    def select_option(self, value: str, timeout: int = 8000) -> None:
        self._assert_same_thread("locator.select_option")
        if self._page._fail_actions:
            raise RuntimeError("Option not found")
        self._page._actions.append(("select_option", self._selector, value))

    def press(self, key: str, timeout: int = 4000) -> None:
        self._assert_same_thread("locator.press")
        if self._page._fail_actions:
            raise RuntimeError("Key press failed")
        self._page._actions.append(("locator_press", self._selector, key))
        if key == "Enter" and self._page._last_filled:
            encoded = urllib.parse.quote_plus(self._page._last_filled)
            host = urllib.parse.urlparse(self._page.url).netloc or "example.com"
            self._page.url = f"https://{host}/search?q={encoded}"
            self._page._title = f"Results for {self._page._last_filled}"
            self._page._body_text = f"Search results for {self._page._last_filled}"


class _FakeMouse(_ThreadChecked):
    def __init__(self, page: "_FakePage") -> None:
        super().__init__(page._owner_tid, page._tracker)
        self._page = page

    def wheel(self, delta_x: int, delta_y: int) -> None:
        self._assert_same_thread("mouse.wheel")
        self._page._scroll_y = max(0, self._page._scroll_y + int(delta_y))
        self._page._actions.append(("wheel", int(delta_x), int(delta_y)))


class _FakeKeyboard(_ThreadChecked):
    def __init__(self, page: "_FakePage") -> None:
        super().__init__(page._owner_tid, page._tracker)
        self._page = page

    def press(self, key: str) -> None:
        self._assert_same_thread("keyboard.press")
        self._page._actions.append(("press", key))
        if key == "Enter" and self._page._last_filled:
            self._page.url = f"https://example.com/search?q={self._page._last_filled}"
            self._page._title = f"Results for {self._page._last_filled}"
            self._page._body_text = f"Search results for {self._page._last_filled}"


class _FakePage(_ThreadChecked):
    def __init__(self, owner_tid: int, tracker: Dict[str, Any], state_file: Path) -> None:
        super().__init__(owner_tid, tracker)
        self._state_file = state_file
        self.url = "about:blank"
        self._title = "Example Shop"
        self._body_text = "Welcome to Example Shop"
        self._scroll_y = 0
        self._scroll_height = 2400
        self._actions: List[Any] = []
        self._last_filled = ""
        self._fail_actions = False
        self._navigate_on_click: Optional[str] = None
        self.mouse = _FakeMouse(self)
        self.keyboard = _FakeKeyboard(self)
        self._elements: List[Dict[str, Any]] = [
            {"role": "searchbox", "name": "Search products", "tag": "input", "type": "search", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "button", "name": "Search", "tag": "button", "type": "submit", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "link", "name": "Noise Headphones", "tag": "a", "type": "a", "href": "https://example.com/product/1", "is_sensitive": False, "value_preview": ""},
            {"role": "combobox", "name": "Sort by", "tag": "select", "type": "select", "href": "", "is_sensitive": False, "value_preview": "relevance"},
            {"role": "textbox", "name": "Password", "tag": "input", "type": "password", "href": "", "is_sensitive": True, "value_preview": "[REDACTED]"},
            {"role": "button", "name": "Add to Cart", "tag": "button", "type": "button", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "button", "name": "Send message", "tag": "button", "type": "button", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "button", "name": "Delete item", "tag": "button", "type": "button", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "button", "name": "Login", "tag": "button", "type": "button", "href": "", "is_sensitive": False, "value_preview": ""},
            {"role": "button", "name": "Proceed to Payment", "tag": "button", "type": "button", "href": "", "is_sensitive": False, "value_preview": ""},
        ]
        if self._state_file.exists():
            try:
                saved = json.loads(self._state_file.read_text(encoding="utf-8"))
                self._tracker["restored_cookies"] = saved.get("cookies", {})
            except Exception:
                pass

    def _save_cookie(self, key: str, value: str) -> None:
        data: Dict[str, Any] = {"cookies": {}}
        if self._state_file.exists():
            data = json.loads(self._state_file.read_text(encoding="utf-8"))
        data.setdefault("cookies", {})[key] = value
        self._state_file.write_text(json.dumps(data), encoding="utf-8")

    def goto(self, url: str, wait_until: str = "domcontentloaded", timeout: int = 15000) -> None:
        self._assert_same_thread("page.goto")
        self.url = url
        self._title = f"Page: {url}"
        self._actions.append(("goto", url))

    def title(self) -> str:
        self._assert_same_thread("page.title")
        return self._title

    def inner_text(self, selector: str) -> str:
        self._assert_same_thread("page.inner_text")
        return self._body_text

    def eval_on_selector_all(self, selector: str, script: str) -> Any:
        self._assert_same_thread("page.eval_on_selector_all")
        if "h1" in selector:
            return [self._title]
        return []

    def evaluate(self, script: str, arg: Any = None) -> Any:
        self._assert_same_thread("page.evaluate")
        if "obsId" in str(arg) or (isinstance(arg, dict) and "obsId" in arg):
            obs_id = arg["obsId"]
            limit = arg.get("limit", 150)
            items = []
            for idx, item in enumerate(self._elements[:limit], start=1):
                entry = dict(item)
                entry["index"] = idx
                entry["selector"] = f'[data-mayra-id="{obs_id}:{idx}"]'
                items.append(entry)
            return {"items": items, "scrollY": self._scroll_y, "scrollHeight": self._scroll_height}
        if "document.querySelectorAll(sel)" in script and isinstance(arg, list):
            if getattr(self, "_no_searchbox", False):
                return {"found": False}
            return {"found": True, "selector": "[name=\"q\"]", "matchedBy": arg[0], "name": "Search products"}
        if "wantText" in script:
            return {
                "url": self.url,
                "title": self._title,
                "scrollY": self._scroll_y,
                "ready": "complete",
                "text": self._body_text if arg else "",
                "sig": len(self._title) + len(self.url),
            }
        if "location.href" in script and "innerText" in script:
            return {
                "url": self.url,
                "title": self._title,
                "ready": "complete",
                "text": self._body_text[:1200],
            }
        if "forms_count" in script and "ready_state" in script:
            return {
                "url": self.url,
                "title": self._title,
                "ready_state": "complete",
                "scroll_y": self._scroll_y,
                "scroll_height": self._scroll_height,
                "viewport_width": 1280,
                "viewport_height": 800,
                "forms_count": 0,
                "inputs_count": sum(1 for e in self._elements if e.get("tag") in ("input", "select", "textarea")),
                "buttons_count": sum(1 for e in self._elements if e.get("role") == "button"),
                "links_count": sum(1 for e in self._elements if e.get("role") == "link"),
            }
        if "aria-label" in script and "querySelectorAll" in script:
            return [
                {
                    "index": idx,
                    "role": e.get("role", "button"),
                    "tag": e.get("tag", "button"),
                    "name": e.get("name", ""),
                    "disabled": False,
                }
                for idx, e in enumerate(self._elements, start=1)
            ]
        if "window.scrollY" in script:
            return self._scroll_y
        if "window.scrollTo(0, 0)" in script:
            self._scroll_y = 0
            return None
        if "document.body.scrollHeight" in script:
            self._scroll_y = self._scroll_height
            return None
        return None

    def wait_for_function(self, script: str, arg: Any = None, timeout: int = 5000) -> None:
        self._assert_same_thread("page.wait_for_function")
        self._actions.append(("wait_for_function", timeout))

    def wait_for_timeout(self, ms: int) -> None:
        self._assert_same_thread("page.wait_for_timeout")
        self._actions.append(("wait_for_timeout", ms))

    def locator(self, selector: str) -> _FakeLocator:
        self._assert_same_thread("page.locator")
        return _FakeLocator(self, selector)

    def screenshot(self, path: Optional[str] = None, full_page: bool = False, timeout: int = 15000) -> bytes:
        self._assert_same_thread("page.screenshot")
        data = b"\x89PNG\r\n\x1a\n"
        if path:
            Path(path).write_bytes(data)
        return data

    def bring_to_front(self) -> None:
        self._assert_same_thread("page.bring_to_front")

    def close(self) -> None:
        self._assert_same_thread("page.close")


class _FakeContext(_ThreadChecked):
    def __init__(self, owner_tid: int, tracker: Dict[str, Any], user_data_dir: str) -> None:
        super().__init__(owner_tid, tracker)
        self._closed = False
        self._state_file = Path(user_data_dir) / "fake_profile_state.json"
        self._pages: List[_FakePage] = [_FakePage(owner_tid, tracker, self._state_file)]

    @property
    def pages(self) -> List[_FakePage]:
        self._assert_same_thread("context.pages")
        if self._closed:
            raise RuntimeError("Context is closed")
        return self._pages

    def new_page(self) -> _FakePage:
        self._assert_same_thread("context.new_page")
        page = _FakePage(self._owner_tid, self._tracker, self._state_file)
        self._pages.append(page)
        return page

    def close(self) -> None:
        self._assert_same_thread("context.close")
        self._closed = True


class _FakeChromium(_ThreadChecked):
    def __init__(self, owner_tid: int, tracker: Dict[str, Any]) -> None:
        super().__init__(owner_tid, tracker)

    def launch_persistent_context(self, **kwargs: Any) -> _FakeContext:
        self._assert_same_thread("chromium.launch_persistent_context")
        self._tracker["launch_persistent_calls"].append(dict(kwargs))
        return _FakeContext(self._owner_tid, self._tracker, kwargs["user_data_dir"])

    def launch(self, **kwargs: Any) -> None:
        raise AssertionError("Ephemeral chromium.launch() must NOT be used; use launch_persistent_context().")

    def new_context(self, **kwargs: Any) -> None:
        raise AssertionError("Ephemeral new_context() must NOT be used; use launch_persistent_context().")


class _FakePlaywrightInstance(_ThreadChecked):
    def __init__(self, owner_tid: int, tracker: Dict[str, Any]) -> None:
        super().__init__(owner_tid, tracker)
        self.chromium = _FakeChromium(owner_tid, tracker)

    def stop(self) -> None:
        self._assert_same_thread("playwright.stop")
        self._tracker["stops"] += 1


def _make_fake_playwright_factory(tracker: Dict[str, Any]):
    def _factory():
        class _Starter:
            def start(self) -> _FakePlaywrightInstance:
                tid = threading.get_ident()
                tracker["start_threads"].append(tid)
                tracker["owner_tid"] = tid
                return _FakePlaywrightInstance(tid, tracker)

        return _Starter()

    return _factory


def _new_tracker() -> Dict[str, Any]:
    return {
        "owner_tid": None,
        "start_threads": [],
        "call_threads": set(),
        "launch_persistent_calls": [],
        "stops": 0,
        "restored_cookies": {},
    }


class TestBrowserControl(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.profile_dir = Path(self.tmpdir.name) / "browser-profile"
        self.tracker = _new_tracker()
        self.session = mayra_desktop._PlaywrightBrowserSession(
            profile_dir=self.profile_dir,
            playwright_factory=_make_fake_playwright_factory(self.tracker),
        )

    def tearDown(self) -> None:
        self.session.close()
        self.tmpdir.cleanup()

    def test_five_sequential_requests_across_threads_without_restart(self) -> None:
        caller_tids: List[int] = []
        results: List[Dict[str, Any]] = []

        def _worker_req(idx: int) -> Dict[str, Any]:
            caller_tids.append(threading.get_ident())
            with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
                return mayra_desktop.action_browser_task(
                    {"action": "open_url", "url": f"https://example.com/page-{idx}"}
                )

        with ThreadPoolExecutor(max_workers=5) as pool:
            for i in range(5):
                results.append(pool.submit(_worker_req, i).result(timeout=10))

        self.assertEqual(len(results), 5)
        for res in results:
            self.assertTrue(res.get("ok"), res)
        self.assertEqual(len(self.tracker["start_threads"]), 1)
        self.assertEqual(len(self.tracker["call_threads"]), 1)
        self.assertEqual(next(iter(self.tracker["call_threads"])), self.tracker["owner_tid"])
        self.assertEqual(len(self.tracker["launch_persistent_calls"]), 1)
        # Verify caller threads were distinct from worker thread
        self.assertNotIn(self.tracker["owner_tid"], caller_tids)

    def test_direct_cross_thread_ensure_open_raises_affinity_error(self) -> None:
        # Start worker thread and open session on worker thread first
        self.session.run(lambda s: s._ensure_open(headless=False))
        with self.assertRaises(RuntimeError) as ctx:
            self.session._ensure_open(headless=False)
        self.assertIn("cannot switch to a different thread", str(ctx.exception))

    def test_http_server_five_sequential_browser_tasks_without_restart(self) -> None:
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
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        try:
            with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
                for i in range(5):
                    payload = json.dumps({"action": "observe", "url": f"https://example.com/item-{i}"}).encode("utf-8")
                    req = urllib.request.Request(
                        f"http://127.0.0.1:{port}/browser_task",
                        data=payload,
                        headers={"Content-Type": "application/json", "X-Mayra-Token": "test-token"},
                        method="POST",
                    )
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        data = json.loads(resp.read().decode("utf-8"))
                    self.assertTrue(data.get("ok"), data)
                    self.assertEqual(data.get("action"), "observe")
                    self.assertGreater(data.get("count", 0), 0)
        finally:
            server.shutdown()
            server.server_close()

        self.assertEqual(len(self.tracker["start_threads"]), 1)
        self.assertEqual(len(self.tracker["call_threads"]), 1)

    def test_persistent_profile_reused_across_restart(self) -> None:
        def _set_cookie(s: mayra_desktop._PlaywrightBrowserSession) -> None:
            page, _ = s._ensure_open(headless=False)
            page._save_cookie("session_id", "mayra-logged-in-42")

        self.session.run(_set_cookie)
        self.assertEqual(self.tracker["launch_persistent_calls"][0]["user_data_dir"], str(self.profile_dir))
        self.session.close()
        self.assertEqual(self.tracker["stops"], 1)

        tracker2 = _new_tracker()
        session2 = mayra_desktop._PlaywrightBrowserSession(
            profile_dir=self.profile_dir,
            playwright_factory=_make_fake_playwright_factory(tracker2),
        )
        try:
            session2.run(lambda s: s._ensure_open(headless=False))
            self.assertEqual(tracker2["launch_persistent_calls"][0]["user_data_dir"], str(self.profile_dir))
            self.assertEqual(tracker2["restored_cookies"].get("session_id"), "mayra-logged-in-42")
        finally:
            session2.close()

    def test_visible_window_by_default_including_read_page(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            for payload in (
                {"action": "read_page", "url": "https://example.com"},
                {"action": "observe"},
                {"action": "act", "op": "scroll", "direction": "down"},
                {"action": "open_url", "url": "https://example.com/2"},
                {"action": "list_tabs"},
                {"action": "screenshot"},
            ):
                res = mayra_desktop.action_browser_task(payload)
                self.assertTrue(res.get("ok"), (payload, res))

        self.assertTrue(len(self.tracker["launch_persistent_calls"]) >= 1)
        for call in self.tracker["launch_persistent_calls"]:
            self.assertFalse(call["headless"], "Browser must launch visible (headless=False) by default")

    def test_no_silent_xdg_open_fallback_when_playwright_unavailable_or_fails(self) -> None:
        missing_session = mayra_desktop._PlaywrightBrowserSession(profile_dir=self.profile_dir)
        actions = [
            {"action": "open_url", "url": "https://example.com"},
            {"action": "search", "query": "laptop"},
            {"action": "read_page", "url": "https://example.com"},
            {"action": "navigate", "url": "https://example.com"},
            {"action": "new_tab", "url": "https://example.com"},
            {"action": "scroll", "direction": "down"},
            {"action": "list_tabs"},
            {"action": "click_element", "selector": "#btn"},
            {"action": "fill", "selector": "#q", "text": "phone"},
            {"action": "screenshot"},
        ]

        with (
            patch.object(mayra_desktop, "BROWSER_SESSION", missing_session),
            patch.object(missing_session, "is_available", return_value=False),
            patch.object(mayra_desktop, "action_open_url", side_effect=AssertionError("Silent xdg-open fallback!")),
            patch.object(mayra_desktop.subprocess, "Popen", side_effect=AssertionError("Silent subprocess fallback!")),
        ):
            for payload in actions:
                res = mayra_desktop.action_browser_task(payload)
                self.assertFalse(res.get("ok"), f"Expected ok=False for {payload}, got {res}")
                self.assertTrue(res.get("error"), f"Expected real error text for {payload}, got {res}")

        # Also verify action_web_search for YouTube autoplay does not silently fall back to xdg-open
        with (
            patch.object(mayra_desktop, "resolve_youtube_watch_url", return_value="https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
            patch.object(
                mayra_desktop,
                "_play_youtube_in_playwright_tab",
                return_value={"ok": False, "engine": "playwright", "error": "Playwright unavailable"},
            ),
            patch.object(mayra_desktop, "launch_detached", side_effect=AssertionError("Silent xdg-open fallback!")),
            patch.object(mayra_desktop.webbrowser, "open", side_effect=AssertionError("Silent webbrowser fallback!")),
        ):
            yt_res = mayra_desktop.action_web_search({"engine": "youtube", "query": "lofi", "autoplay": True})
            self.assertFalse(yt_res.get("ok"))
            self.assertIn("Playwright unavailable", yt_res.get("error", ""))

    def test_observe_elements_redaction_confirmation_and_untrusted_wrapper(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            obs = mayra_desktop.action_browser_task({"action": "observe", "url": "https://example.com"})
        self.assertTrue(obs.get("ok"), obs)
        self.assertTrue(obs.get("untrusted_content"))
        self.assertIn("UNTRUSTED", str(obs.get("security_notice", "")).upper())
        elements = obs.get("elements", [])
        self.assertEqual([e["index"] for e in elements], list(range(1, len(elements) + 1)))
        for el in elements:
            self.assertIn("name", el)
            self.assertIn("role", el)

        by_name = {e["name"]: e for e in elements}
        self.assertTrue(by_name["Password"]["is_sensitive"])
        self.assertEqual(by_name["Password"]["value_preview"], "[REDACTED]")
        for sensitive_btn in ("Add to Cart", "Send message", "Delete item", "Login", "Proceed to Payment"):
            self.assertTrue(by_name[sensitive_btn]["requires_confirmation"], f"{sensitive_btn} should require confirmation")

    def test_act_requires_observe_blocks_duplicate_and_stops_after_three_failures(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            # Must observe before act
            no_obs = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": 1})
            self.assertFalse(no_obs.get("ok"))
            self.assertIn("observe", no_obs.get("error", "").lower())

            obs = mayra_desktop.action_browser_task({"action": "observe", "url": "https://example.com"})
            obs_id = obs["observe_id"]

            # Type, press Enter, select, scroll, click work by index
            typed = mayra_desktop.action_browser_task({"action": "act", "op": "type", "index": 1, "text": "headphones", "observe_id": obs_id})
            self.assertTrue(typed.get("ok"), typed)

            # Repeating the exact same action without new observe is blocked
            dup = mayra_desktop.action_browser_task({"action": "act", "op": "type", "index": 1, "text": "headphones", "observe_id": obs_id})
            self.assertFalse(dup.get("ok"))
            self.assertTrue(dup.get("duplicate_blocked"))

            # Stale observe_id is rejected
            obs2 = mayra_desktop.action_browser_task({"action": "observe"})
            stale = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": 2, "observe_id": obs_id})
            self.assertFalse(stale.get("ok"))
            self.assertTrue(stale.get("stale_observe"))

            # Select, scroll, press_enter
            self.assertTrue(mayra_desktop.action_browser_task({"action": "act", "op": "select", "index": 4, "text": "price_asc", "observe_id": obs2["observe_id"]}).get("ok"))
            obs3 = mayra_desktop.action_browser_task({"action": "observe"})
            self.assertTrue(mayra_desktop.action_browser_task({"action": "act", "op": "scroll", "direction": "down", "observe_id": obs3["observe_id"]}).get("ok"))
            obs4 = mayra_desktop.action_browser_task({"action": "observe"})
            self.assertTrue(mayra_desktop.action_browser_task({"action": "act", "op": "press_enter", "observe_id": obs4["observe_id"]}).get("ok"))

            # Force 3 consecutive failures and verify stop
            self.session.run(lambda s: setattr(s._ensure_open(False)[0], "_fail_actions", True))
            f1 = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": 2})
            self.assertFalse(f1.get("ok"))
            self.assertEqual(f1.get("failed_tries"), 1)
            obs_f2 = mayra_desktop.action_browser_task({"action": "observe"})
            f2 = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": 2, "observe_id": obs_f2["observe_id"]})
            self.assertEqual(f2.get("failed_tries"), 2)
            obs_f3 = mayra_desktop.action_browser_task({"action": "observe"})
            f3 = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": 2, "observe_id": obs_f3["observe_id"]})
            self.assertFalse(f3.get("ok"))
            self.assertTrue(f3.get("stopped"))
            self.assertEqual(f3.get("failed_tries"), 3)
            self.assertIn("Stopped after 3 failed tries", f3.get("error", ""))

    def test_safety_gates_confirmation_sensitive_fields_and_captcha_otp(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            obs = mayra_desktop.action_browser_task({"action": "observe", "url": "https://example.com"})
            by_name = {e["name"]: e["index"] for e in obs["elements"]}

            # Password field blocked
            pw_res = mayra_desktop.action_browser_task({"action": "act", "op": "type", "index": by_name["Password"], "text": "secret123"})
            self.assertFalse(pw_res.get("ok"))
            self.assertTrue(pw_res.get("security_blocked"))

            # Unconfirmed add to cart / send / delete / login / payment require confirmation
            for label in ("Add to Cart", "Send message", "Delete item", "Login", "Proceed to Payment"):
                res = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": by_name[label]})
                self.assertFalse(res.get("ok"), label)
                self.assertTrue(res.get("needs_confirmation"), label)

            # Confirmed non-challenge action is allowed
            ok_res = mayra_desktop.action_browser_task({"action": "act", "op": "click", "index": by_name["Add to Cart"], "confirmed": True})
            self.assertTrue(ok_res.get("ok"), ok_res)

            # CAPTCHA/OTP challenge stops run_loop
            def _inject_captcha(s: mayra_desktop._PlaywrightBrowserSession) -> None:
                page, _ = s._ensure_open(False)
                page._body_text = "Please verify you are human - reCAPTCHA challenge"

            self.session.run(_inject_captcha)
            loop_res = mayra_desktop.action_browser_task(
                {"action": "run_loop", "actions": [{"op": "click", "index": 2}]}
            )
            self.assertFalse(loop_res.get("ok"))
            self.assertTrue(loop_res.get("security_blocked"))
            self.assertTrue(loop_res.get("captcha_detected"))

    def test_run_loop_observe_act_observe_verify(self) -> None:
        self.session.run(lambda s: setattr(s._ensure_open(False)[0], "_navigate_on_click", "https://example.com/product/1"))
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            res = mayra_desktop.action_browser_task(
                {
                    "action": "run_loop",
                    "actions": [
                        {"url": "https://example.com", "op": "type", "index": 1, "text": "headphones"},
                        {"op": "click", "index": 3},
                        {"op": "scroll", "direction": "down"},
                    ],
                }
            )
        self.assertTrue(res.get("ok"), res)
        self.assertEqual(res.get("completed_steps"), 3)
        for step in res["history"]:
            self.assertIn("observe_before_id", step)
            self.assertIn("observe_after_id", step)
            self.assertNotEqual(step["observe_before_id"], step["observe_after_id"])
            self.assertTrue(step["verified"], step)

    def test_requirements_and_installer_enable_playwright_and_chromium_in_venv(self) -> None:
        req_text = (HELPER_DIR / "requirements-visual.txt").read_text(encoding="utf-8")
        active_lines = [line.strip() for line in req_text.splitlines() if line.strip() and not line.strip().startswith("#")]
        self.assertTrue(any(line.startswith("playwright") for line in active_lines), active_lines)

        installer_text = (HELPER_DIR / "install.sh").read_text(encoding="utf-8")
        self.assertIn("requirements-visual.txt", installer_text)
        self.assertIn("playwright", installer_text)
        self.assertIn("install chromium", installer_text)

    def test_search_site_dom_first_reuses_page_without_screenshot(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            first = mayra_desktop.action_browser_task({
                "action": "search_site",
                "url": "https://www.flipkart.com",
                "query": "gaming laptop",
                "fast_mode": True,
                "headless": False,
            })
            self.assertTrue(first.get("ok"), first)
            self.assertFalse(first.get("reused_page"))
            self.assertFalse(first.get("screenshot_used"))
            self.assertTrue(first.get("verified"))
            self.assertTrue(first.get("page_changed"))
            self.assertIn("gaming+laptop", first.get("url", ""))
            self.assertEqual(first.get("selector"), '[name="q"]')

            second = mayra_desktop.action_browser_task({
                "action": "search_site",
                "url": "https://www.flipkart.com",
                "query": "wireless mouse",
                "fast_mode": True,
                "headless": False,
            })
            self.assertTrue(second.get("ok"), second)
            self.assertTrue(second.get("reused_page"))
            self.assertFalse(second.get("screenshot_used"))
            self.assertTrue(second.get("verified"))
            self.assertEqual(len(self.tracker["launch_persistent_calls"]), 1)

    def test_search_site_requests_visual_fallback_when_no_searchbox(self) -> None:
        self.session.run(lambda s: setattr(s._ensure_open(False)[0], "_no_searchbox", True))
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            res = mayra_desktop.action_browser_task({
                "action": "search_site",
                "url": "https://example.com",
                "query": "laptop",
                "fast_mode": True,
            })
        self.assertFalse(res.get("ok"))
        self.assertTrue(res.get("needs_visual_fallback"))
        self.assertFalse(res.get("screenshot_used"))

    def test_fast_mode_act_skips_blind_timeout_sleeps(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            obs = mayra_desktop.action_browser_task({"action": "observe", "url": "https://example.com"})
            self.session.run(lambda s: s._ensure_open(False)[0]._actions.clear())
            res = mayra_desktop.action_browser_task({
                "action": "act",
                "op": "scroll",
                "direction": "down",
                "observe_id": obs["observe_id"],
                "fast_mode": True,
            })
            self.assertTrue(res.get("ok"), res)
            self.assertTrue(res.get("scroll_changed"))
            actions = self.session.run(lambda s: list(s._ensure_open(False)[0]._actions))
            self.assertFalse(any(a[0] == "wait_for_timeout" for a in actions), actions)

    def test_domain_allowlist_and_origin_permissions_security(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            perm_file = Path(tmpdir) / "browser_permissions.json"
            sess = self.session
            old_perm_file = sess._permissions_file
            sess._permissions_file = perm_file
            try:
                with patch.object(mayra_desktop, "BROWSER_SESSION", sess):
                    # Reject wildcard origin globally
                    wc = mayra_desktop.action_browser_task({
                        "action": "grant_origin_permission",
                        "origin": "*",
                        "permissions": ["notifications"],
                    })
                    self.assertFalse(wc.get("ok"))
                    self.assertTrue(wc.get("security_blocked"))

                    # Require explicit user_approved=true for sensitive permissions
                    sens = mayra_desktop.action_browser_task({
                        "action": "grant_origin_permission",
                        "origin": "https://www.youtube.com",
                        "permissions": ["microphone", "camera"],
                    })
                    self.assertFalse(sens.get("ok"))
                    self.assertTrue(sens.get("needs_confirmation"))

                    # Approve explicitly
                    ok_grant = mayra_desktop.action_browser_task({
                        "action": "grant_origin_permission",
                        "origin": "https://www.youtube.com",
                        "permissions": ["notifications"],
                        "user_approved": True,
                    })
                    self.assertTrue(ok_grant.get("ok"), ok_grant)

                    # Configure allowlist-only mode
                    pol = mayra_desktop.action_browser_task({
                        "action": "set_policy",
                        "allowlist_mode": "allowlist_only",
                        "allowed_domains": ["youtube.com", "google.com"],
                        "blocked_domains": ["evil.example.com"],
                    })
                    self.assertTrue(pol.get("ok"), pol)

                    blocked = mayra_desktop.action_browser_task({"action": "open_url", "url": "https://evil.example.com"})
                    self.assertFalse(blocked.get("ok"))
                    self.assertTrue(blocked.get("security_blocked"))

                    not_listed = mayra_desktop.action_browser_task({"action": "open_url", "url": "https://unlisted.example.org"})
                    self.assertFalse(not_listed.get("ok"))
                    self.assertTrue(not_listed.get("security_blocked"))

                    allowed = mayra_desktop.action_browser_task({"action": "open_url", "url": "https://www.youtube.com"})
                    self.assertTrue(allowed.get("ok"), allowed)

                    # Clear permissions
                    cleared = mayra_desktop.action_browser_task({"action": "clear_origin_permissions"})
                    self.assertTrue(cleared.get("ok"))
                    self.assertEqual(cleared["policy"]["origin_permissions"], {})
            finally:
                sess._permissions_file = old_perm_file

    def test_new_dom_actions_aliases_mode_switch_reconnect_and_metrics(self) -> None:
        with patch.object(mayra_desktop, "BROWSER_SESSION", self.session):
            opened = mayra_desktop.action_browser_task({"action": "open_url", "url": "https://www.google.com", "headless": True})
            self.assertTrue(opened.get("ok"), opened)
            self.assertTrue(opened.get("headless"))

            # Switch to headed mode while preserving profile
            sw = mayra_desktop.action_browser_task({"action": "set_mode", "headless": False})
            self.assertTrue(sw.get("ok"), sw)
            self.assertFalse(sw.get("headless"))

            # Reconnect persistent session
            rec = mayra_desktop.action_browser_task({"action": "reconnect"})
            self.assertTrue(rec.get("ok"), rec)
            self.assertTrue(rec.get("reconnected"))

            # page info, extract_text, accessibility_tree, press, scroll amount alias
            info = mayra_desktop.action_browser_task({"action": "get_page_info"})
            self.assertTrue(info.get("ok"), info)
            self.assertIn("forms_count", info)
            self.assertNotIn("cookies", info)

            ext = mayra_desktop.action_browser_task({"action": "extract_text"})
            self.assertTrue(ext.get("ok"), ext)
            self.assertTrue(ext.get("untrusted_content"))

            ax = mayra_desktop.action_browser_task({"action": "accessibility_tree"})
            self.assertTrue(ax.get("ok"), ax)
            self.assertIn("tree", ax)

            pr = mayra_desktop.action_browser_task({"action": "press", "key": "Enter"})
            self.assertTrue(pr.get("ok"), pr)

            sc = mayra_desktop.action_browser_task({"action": "scroll", "direction": "down", "amount": 400})
            self.assertTrue(sc.get("ok"), sc)
            self.assertEqual(sc.get("delta_y"), 400)

            # Tabs using tab_id alias
            nt = mayra_desktop.action_browser_task({"action": "new_tab", "url": "https://www.wikipedia.org"})
            self.assertTrue(nt.get("ok"), nt)
            st = mayra_desktop.action_browser_task({"action": "switch_tab", "tab_id": 0})
            self.assertTrue(st.get("ok"), st)
            ct = mayra_desktop.action_browser_task({"action": "close_tab", "tab_id": 1})
            self.assertTrue(ct.get("ok"), ct)

            # Status reports DOM action count, 0 screenshots, and readable Myra logs
            stat = mayra_desktop.action_browser_task({"action": "status"})
            self.assertTrue(stat.get("ok"))
            self.assertGreaterEqual(stat.get("total_dom_actions", 0), 5)
            self.assertEqual(stat.get("total_screenshots"), 0)
            self.assertTrue(any(str(e.get("message", "")).startswith("Myra:") for e in stat.get("recent_activity", [])))

    def test_7_layer_locator_priority_and_visual_fallback(self) -> None:
        class _PriorityPage:
            def __init__(self, fail_all: bool = False) -> None:
                self.calls: List[str] = []
                self._fail_all = fail_all

            def _mk(self, label: str) -> Any:
                self.calls.append(label)
                page_ref = self

                class _L:
                    first = property(lambda s: s)

                    def count(self) -> int:
                        if page_ref._fail_all:
                            return 0
                        return 1 if label == "role:button" else 0

                    def is_visible(self) -> bool:
                        return True

                    def is_enabled(self) -> bool:
                        return True

                return _L()

            def get_by_role(self, role: str, name: str = "") -> Any:
                return self._mk(f"role:{role}")

            def get_by_label(self, text: str, exact: bool = False) -> Any:
                return self._mk("label")

            def get_by_placeholder(self, text: str, exact: bool = False) -> Any:
                return self._mk("placeholder")

            def get_by_text(self, text: str, exact: bool = False) -> Any:
                return self._mk("text")

            def locator(self, sel: str) -> Any:
                return self._mk(f"locator:{sel}")

        p_hit = _PriorityPage(fail_all=False)
        loc, strat = mayra_desktop._playwright_resolve_locator(p_hit, "Search", role="button")
        self.assertIsNotNone(loc)
        self.assertEqual(strat, "role:button[name=Search]")
        self.assertEqual(p_hit.calls[0], "role:button")

        p_miss = _PriorityPage(fail_all=True)
        loc_none, strat_none = mayra_desktop._playwright_resolve_locator(p_miss, "GhostButton")
        self.assertIsNone(loc_none)
        self.assertEqual(strat_none, "visual_fallback")
        # Confirm fallback order checks role -> label -> placeholder -> text -> id -> css
        idx_role = p_miss.calls.index("role:button")
        idx_label = p_miss.calls.index("label")
        idx_ph = p_miss.calls.index("placeholder")
        idx_text = p_miss.calls.index("text")
        idx_id = p_miss.calls.index("locator:#GhostButton")
        self.assertTrue(idx_role < idx_label < idx_ph < idx_text < idx_id)


if __name__ == "__main__":
    unittest.main()
