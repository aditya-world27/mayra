# MAYRA AI — Linux Automation

Source of truth:
- Python Desktop Helper: `desktop-helper/mayra_desktop.py` (version `1.4.0`)
- Node Desktop Control: `server/desktopControl.ts`
- Permissions: `server/permissions.ts`

## Process & Startup Controls

- `start-mayra.sh` tracks the Python helper PID via `~/.config/mayra/helper.pid` to prevent duplicate `mayra_desktop.py` processes on rapid restarts.
- `desktop-helper/install.sh` avoids creating conflicting `~/.config/autostart/mayra.desktop` entries when the unified `mayra-ai.desktop` entry exists.
- `electron/main.cjs` enforces single-instance lock and forwards `--wake` via IPC (`mayra:companion-sync`) to focus the main window and start voice mode.

## Window Management

- `action_list_windows` (`/list_windows`) enumerates X11 windows via `wmctrl`.
- `action_focus_window` (`/focus_window`) activates a window by ID or title substring via `wmctrl`.
- `action_window_control` (`/window/control`) supports `minimize`, `maximize`, `unmaximize`, `restore`, `focus`, and `close` using structured `wmctrl` / `xdotool` argv calls (no shell strings). Closing a window requires `confirmed: true`.

## Terminal Execution Safety

- Both `classify_shell_command()` (`desktop-helper/mayra_desktop.py`) and `classifyTerminalCommand()` (`server/desktopControl.ts`) classify commands into `safe`, `confirm`, or `blocked`.
- `safe` read-only commands execute via `subprocess.run(..., shell=False)` / `execFileAsync` with structured argv.
- Chained, piped, redirected, or mutating commands require explicit `confirmed: true`.
- Destructive and privilege-escalation patterns (e.g., `sudo`, root deletions) are blocked.
- Responses include real `returncode`, `stdout`, `stderr`, and `truncated` flags.

## Screen, Clipboard, Volume & Power

- Screen read/context/region capture uses `scrot`/`slop` + Tesseract OCR when available (`action_screen_read`, `action_screen_context`, `action_screen_region`).
- Clipboard read/history redacts secrets, API keys, JWTs, and private keys (`ClipboardService`).
- Volume/media use PipeWire (`wpctl`) / PulseAudio (`pactl`) / `playerctl` where available.
- `action_system_power` (`/system_power`) strictly requires `confirm: true` before invoking `systemctl reboot`/`poweroff` or `shutdown`.
