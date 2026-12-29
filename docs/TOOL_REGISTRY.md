# MAYRA AI — Tool Registry

Source of truth:
- Tool declarations: `src/lib/desktopTools.ts` (`DESKTOP_TOOL_NAMES`, `DESKTOP_TOOL_DECLARATIONS`)
- Structured contracts: `src/lib/toolRegistry.ts` (`TOOL_REGISTRY`, `getToolContract`, `isConfirmationRequired`)
- Bridge routing & tiers: `src/lib/desktopBridge.ts` (`AGENT_TOOL_TIERS`, `getAgentToolTier`, `TOOL_TO_ENDPOINT`)
- Python execution & audit: `desktop-helper/mayra_desktop.py` (`ENDPOINT_TIERS`, `ACTION_HANDLERS`)

## Permission Tiers

- **Tier 0 (Read-Only)**: Executes automatically (`list_dir`, `read_file`, `find_files`, `list_windows`, `search_apps`, `check_app`, `screen_read`, `screen_context`, `screen_region`, `clipboard/read`, `clipboard/history`).
- **Tier 1 (Standard Action)**: Reversible desktop/browser/media actions (`open_app`, `open_path`, `open_url`, `web_search`, `focus_window`, `window/control` except `close`, `volume`, `media`, `notify`, `lock_screen`).
- **Tier 2 (Elevated / Confirmation Required)**: File writes/moves/trash-deletes, keyboard/mouse injection, `window/control` with `action="close"`, clipboard writes, shell commands outside safe allowlist, routines, WhatsApp to untrusted contacts, and `system_power`.

## Registered Desktop & Server Tools

| Tool Name | Helper Endpoint | Default Tier | Confirmation Rule |
|---|---|---|---|
| `desktop_open_app` | `/open_app` | 1 | None |
| `desktop_search_apps` | `/search_apps` | 0 | None |
| `desktop_check_app` | `/check_app` | 0 | None |
| `desktop_open_path` | `/open_path` | 1 | None (home-confined) |
| `desktop_list_dir` | `/list_dir` | 0 | None (home-confined) |
| `desktop_read_file` | `/read_file` | 0 | None (home-confined) |
| `desktop_find_files` | `/find_files` | 0 | None (home-confined) |
| `desktop_move_path` | `/move_path` | 2 | Required (undoable) |
| `desktop_delete_path` | `/delete_path` | 2 | Required (moves to MAYRA trash, undoable) |
| `desktop_write_file` | `/write_file` | 2 | Required (backs up overwritten file) |
| `desktop_organize_dir` | `/organize_dir` | 2 (0 if `dry_run: true`) | Required for live moves |
| `desktop_web_search` | `/web_search` | 1 | None (reports `verified_playback` truthfully) |
| `desktop_open_url` | `/open_url` | 1 | None (`http://` / `https://` only) |
| `desktop_screen_read` | `/screen_read` | 0 | None |
| `desktop_screen_context` | `/screen_context` | 0 | Requires Screen Context Mode enabled |
| `desktop_screen_region` | `/screen_region` | 0 | User drag-selects region |
| `desktop_clipboard_read` | `/clipboard/read` | 0 | Secret redaction applied |
| `desktop_clipboard_write` | `/clipboard/write` | 2 | Required |
| `desktop_clipboard_history` | `/clipboard/history` | 0 | Secrets never stored |
| `desktop_type_text` | `/type_text` | 2 | Required |
| `desktop_press_key` | `/press_key` | 2 | Required |
| `desktop_click` | `/mouse_click` | 2 | Required |
| `desktop_browser_task` | `/browser_task` | 1 (0 read/inspect/list, 2 click/fill/submit/multi_step) | Required for form submit / mutations |
| `desktop_automation_routines` | `/automation/routines` | 2 (0 for `list`) | Required for Tier 2 steps |
| `desktop_list_windows` | `/list_windows` | 0 | None |
| `desktop_focus_window` | `/focus_window` | 1 | None |
| `desktop_window_control` | `/window/control` | 1 (2 for `close`) | `confirmed: true` required for `close` |
| `desktop_volume` | `/volume` | 1 | None |
| `desktop_media` | `/media` | 1 | None |
| `desktop_notify` | `/notify` | 1 | None |
| `desktop_run_shell` | `/run_shell` | 2 | Safe allowlist runs directly; chained/mutating requires `confirmed: true`; dangerous blocked |
| `desktop_system_power` | `/system_power` | 2 | Strictly requires `confirm: true` |
| `send_whatsapp_message` | Server tool (`server/integrations.ts`) | 2 | Preview + `confirm_whatsapp` card unless recipient is trusted with phone |
