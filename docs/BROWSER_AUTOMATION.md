# MAYRA AI — Browser Automation

Source of truth:
- Python Playwright automation: `desktop-helper/mayra_desktop.py` (`_play_youtube_in_playwright_tab`, `action_web_search`, `_execute_single_browser_step`, `action_browser_task`)
- Node server browser agent: `server/browserAgent.ts`

## YouTube Playback Verification

- `resolve_youtube_watch_url()` resolves a direct watch URL when `autoplay=true`.
- `_play_youtube_in_playwright_tab()` navigates the active Playwright tab, waits for `<video>`, attempts `.play()`, waits 700ms, and measures `currentTime` / `readyState` / `!paused`.
- Responses report `verified_playback` truthfully (`true` only when `<video>` is actually playing/advancing). When `verified_playback` is `false`, a clear `note` explains why (paused, autoplay policy, ad/consent, or missing `<video>`).
- When Playwright is unavailable and `xdg-open` is used instead, `verified_playback: false` is returned honestly.

## Active Player Controls

- `youtube_pause`, `youtube_resume`, `youtube_next`, and `youtube_prev` control the **active** Playwright tab (or fall back to `playerctl` media control) without re-searching YouTube.
- `youtube_next` and `youtube_prev` wait 450ms after clicking `.ytp-next-button` / `.ytp-prev-button` (or pressing `Shift+N` / `Shift+P`) and report `previous_url` and `changed`.

## DOM Actions & Guardrails

- Supported `desktop_browser_task` actions: `open_url`, `search`, `youtube_play`, `youtube_pause`, `youtube_resume`, `youtube_next`, `youtube_prev`, `read_page`, `inspect_dom`, `click_text`, `click_element`, `fill`, `submit_form`, `scroll`, `list_tabs`, `switch_tab`, `close_tab`, `multi_step` (max 10 steps).
- `_check_browser_security_guard()` enforces explicit `confirmed=true` for form submissions, payments, and account changes, and never bypasses CAPTCHA/MFA/OTP/paywalls.
- When Playwright is unavailable for `click_text`, `click_element`, or `submit_form`, `_execute_single_browser_step()` returns `ok: false, fallback: true` instead of falsely claiming completion after opening a URL.
