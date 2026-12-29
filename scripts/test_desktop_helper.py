#!/usr/bin/env python3
"""Real loopback HTTP integration test for MAYRA desktop helper endpoints."""

import http.server
import json
import os
import pathlib
import socketserver
import sys
import tempfile
import threading
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "desktop-helper"))


class _FixtureSiteHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        html = (
            "<!doctype html><html><head><title>MAYRA Test Fixture</title></head>"
            "<body><h1>Dashboard Fixture</h1>"
            "<form action='/submit'><input id='email' name='email' placeholder='Enter email' />"
            "<button id='btn-go' type='submit'>Continue</button></form>"
            "<a href='https://example.com/docs'>Read Docs</a>"
            "</body></html>"
        ).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        self.wfile.write(html)

    def log_message(self, format, *args):  # noqa: A002
        return


def http_json(url: str, method: str = "GET", body=None, token: str = ""):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["X-Mayra-Token"] = token
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode("utf-8"))


def main():
    with tempfile.TemporaryDirectory(prefix="mayra-helper-test-") as tmpdir:
        tmp_path = pathlib.Path(tmpdir)
        import mayra_desktop as md

        # Redirect helper config files into temporary directory so real ~/.config/mayra is untouched
        md.CONFIG_DIR = tmp_path
        md.CONFIG_FILE = tmp_path / "config.json"
        md.TOKEN_FILE = tmp_path / "token"
        md.AUDIT_FILE = tmp_path / "audit_log.json"
        md.CLIPBOARD_FILE = tmp_path / "clipboard_history.json"
        md.ROUTINES_FILE = tmp_path / "routines.json"

        test_token = "test-mayra-token-123456"
        md.TOKEN_FILE.write_text(test_token, encoding="utf-8")
        md.ensure_config()

        # Spin up ephemeral fixture HTML server & helper HTTP server on 127.0.0.1:0
        fixture_srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), _FixtureSiteHandler)
        fixture_port = fixture_srv.server_address[1]
        fixture_thread = threading.Thread(target=fixture_srv.serve_forever, daemon=True)
        fixture_thread.start()

        class _StubAudioHub:
            mic_available = False
            clap_running = False
            wake_running = False
            wake_model_ready = False
            wake_error = None

        class _StubHotkey:
            running = False
            error = None

        presence = md.PresenceCoordinator()
        handler_cls = md.make_handler(
            expected_token=test_token,
            audio_hub=_StubAudioHub(),  # type: ignore[arg-type]
            hotkey_service=_StubHotkey(),  # type: ignore[arg-type]
            presence=presence,
            clipboard_service=None,
        )
        helper_srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
        helper_port = helper_srv.server_address[1]
        helper_thread = threading.Thread(target=helper_srv.serve_forever, daemon=True)
        helper_thread.start()

        base = f"http://127.0.0.1:{helper_port}"
        try:
            # 1. Auth rejection check
            st, unauth = http_json(f"{base}/search_apps", "POST", {"query": "python"})
            assert st == 401 and unauth.get("ok") is False, f"Expected 401, got {st} {unauth}"
            print("[PASS] Unauthorized POST rejected with 401")

            # 2. Health check
            st, health = http_json(f"{base}/health", "GET", token=test_token)
            assert st == 200 and health.get("ok") is True and health.get("token_valid") is True
            print(f"[PASS] /health ok (platform={health.get('platform')}, version={health.get('version')})")

            # 3. Search installed apps
            st, apps_res = http_json(f"{base}/search_apps", "POST", {"query": "python3", "limit": 10}, token=test_token)
            assert st == 200 and apps_res.get("ok") is True and apps_res.get("count", 0) >= 1
            print(f"[PASS] /search_apps found {apps_res.get('count')} matching app(s) for 'python3'")

            # 4. Check installed vs missing app
            st, chk_ok = http_json(f"{base}/check_app", "POST", {"name": "python3"}, token=test_token)
            assert st == 200 and chk_ok.get("installed") is True and chk_ok.get("command")
            st, chk_miss = http_json(f"{base}/check_app", "POST", {"name": "nonexistent_app_xyz_999"}, token=test_token)
            assert st == 200 and chk_miss.get("installed") is False and "apt install" in chk_miss.get("install_hint", "")
            print("[PASS] /check_app accurately distinguishes installed vs missing apps with apt hint")

            # 5. Open missing app cleanly fails with installed=False
            st, open_miss = http_json(f"{base}/open_app", "POST", {"name": "nonexistent_app_xyz_999"}, token=test_token)
            assert open_miss.get("ok") is False and open_miss.get("installed") is False
            print("[PASS] /open_app reports missing app honestly")

            # 6. Browser task: read_page & inspect_dom against real local fixture HTTP server
            fixture_url = f"http://127.0.0.1:{fixture_port}/"
            st, read_res = http_json(
                f"{base}/browser_task",
                "POST",
                {"action": "read_page", "url": fixture_url},
                token=test_token,
            )
            assert st == 200 and read_res.get("ok") is True and "MAYRA Test Fixture" in read_res.get("title", "")
            assert "Dashboard Fixture" in read_res.get("text", "")
            print(f"[PASS] /browser_task read_page extracted title='{read_res.get('title')}' via {read_res.get('engine')}")

            st, dom_res = http_json(
                f"{base}/browser_task",
                "POST",
                {"action": "inspect_dom", "url": fixture_url},
                token=test_token,
            )
            assert st == 200 and dom_res.get("ok") is True
            assert len(dom_res.get("buttons", [])) >= 1 and len(dom_res.get("inputs", [])) >= 1
            print(f"[PASS] /browser_task inspect_dom extracted {len(dom_res.get('buttons', []))} button(s), {len(dom_res.get('inputs', []))} input(s), {len(dom_res.get('links', []))} link(s)")

            # 7. Security guard blocks CAPTCHA/2FA bypass and unconfirmed submit_form
            st, sec_res = http_json(
                f"{base}/browser_task",
                "POST",
                {"action": "click_text", "selector_or_text": "bypass captcha now", "url": fixture_url},
                token=test_token,
            )
            assert sec_res.get("ok") is False and sec_res.get("security_blocked") is True
            st, sub_res = http_json(
                f"{base}/browser_task",
                "POST",
                {"action": "submit_form", "url": fixture_url},
                token=test_token,
            )
            assert sub_res.get("ok") is False and sub_res.get("needs_confirmation") is True
            print("[PASS] /browser_task security guard blocks CAPTCHA/2FA bypass and unconfirmed form submits")

            # 8. Automation routines save -> list -> run -> delete
            st, rt_save = http_json(
                f"{base}/automation/routines",
                "POST",
                {
                    "action": "save",
                    "id": "rt-test-1",
                    "name": "Check Python",
                    "steps": [{"endpoint": "/check_app", "payload": {"name": "python3"}}],
                },
                token=test_token,
            )
            assert st == 200 and rt_save.get("ok") is True
            st, rt_run = http_json(
                f"{base}/automation/routines",
                "POST",
                {"action": "run", "id": "rt-test-1"},
                token=test_token,
            )
            assert st == 200 and rt_run.get("ok") is True and len(rt_run.get("step_results", [])) == 1
            st, rt_del = http_json(
                f"{base}/automation/routines",
                "POST",
                {"action": "delete", "id": "rt-test-1"},
                token=test_token,
            )
            assert st == 200 and rt_del.get("deleted") == 1
            print("[PASS] /automation/routines save, run, and delete cycle verified")
            print("ALL PYTHON HELPER LOOPBACK TESTS PASSED.")
        finally:
            helper_srv.shutdown()
            helper_srv.server_close()
            fixture_srv.shutdown()
            fixture_srv.server_close()


if __name__ == "__main__":
    main()
