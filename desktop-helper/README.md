# MAYRA Desktop Helper (`mayra-desktop`) for Kali Linux & Windows 10/11

Local Python 3 companion daemon that lets the MAYRA web app control your Kali Linux or Windows desktop safely over `http://127.0.0.1:8765`, with:
- **Offline Wake Word** (`"Hey Mayra"` / `"Mayra"`, powered by Vosk or optional openWakeWord, **disabled by default**).
- **Double-Clap Trigger** (adaptive noise-floor detector on 16 kHz / 20 ms blocks).
- **Global Push-to-Talk Hotkey** (default `Super+M` via `pynput`).
- **Floating Always-on-Top Mini-Orb Window** (`http://127.0.0.1:8765/orb`, app-mode browser window pinned above workspace windows) + **30s silence auto-sleep**.
- **Click Anywhere & Browser Automation** (`/mouse_click` pixel/percentage clicks & scroll; `/browser_task` URLs, Google/YouTube searches, page reading, and form filling).
- **Screen Context & Region Capture** (`/screen_context`, `/screen_region` via `slop` / `scrot -s` / `import` on Linux or Pillow/PowerShell on Windows + Tesseract OCR, **disabled by default**).
- **Clipboard Tools & Secret-Filtered History** (`/clipboard/read`, `/clipboard/write`, `/clipboard/history`, max 50 local entries, blocks passwords/API keys/JWTs/cards, **disabled by default**).
- **Phase 3 Agent Mode File & Audit Endpoints** (`/find_files`, `/organize_dir`, `/move_path`, `/delete_path` trash-only, `/write_file`, `/agent/audit`, `/agent/undo`, **disabled by default**).

## 1. Installation (Kali Linux & Windows 10/11)

### Kali Linux / XFCE
```bash
cd desktop-helper
chmod +x install.sh uninstall.sh
./install.sh
```

### Windows 10 / 11
Double-click `desktop-helper\install.bat` (or run from Command Prompt):
```cmd
cd desktop-helper
install.bat
```
It creates `%USERPROFILE%\.local\share\mayra\venv`, installs Python dependencies, registers `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\MAYRA-Desktop-Helper.vbs` for PC boot autostart, starts the helper silently, and prints your token (`%USERPROFILE%\.config\mayra\token`).

What `install.sh` (Linux) does:
1. Installs required apt packages (`python3-venv`, `libportaudio2`, `xdotool`, `wmctrl`, `scrot`, `tesseract-ocr`, `xdg-utils`, `playerctl`, `pulseaudio-utils`, `libnotify-bin`, `imagemagick`, `unzip`, `curl`, `espeak-ng`, `xclip`, `xsel`, `slop`).
2. Creates a Python venv in `~/.local/share/mayra/venv` with `sounddevice`, `numpy`, `vosk`, and `pynput`.
3. Downloads the offline Vosk small English model (`vosk-model-small-en-us-0.15`, ~40 MB) to `~/.local/share/mayra/models/`.
4. Copies `mayra_desktop.py` to `~/.local/share/mayra/`.
5. Creates `~/.config/mayra/config.json` (with `allow_shell: false`, `wake_word_enabled: false`, `screen_context_enabled: false`, and `clipboard_enabled: false` by default).
6. Installs XDG autostart (`~/.config/autostart/mayra.desktop`) so it starts 5 seconds after graphical XFCE login with `DISPLAY`/`XAUTHORITY` ready, logging to `~/.config/mayra/mayra.log`.
7. Starts the daemon right away and prints your API token.

To uninstall (Linux):
```bash
./uninstall.sh          # keeps ~/.config/mayra/
./uninstall.sh --purge  # removes token, config.json, and logs too
```

## 2. Finding Your Token

Your random token is generated on first run with `chmod 600` permissions:

```bash
cat ~/.config/mayra/token          # Kali Linux
type %USERPROFILE%\.config\mayra\token   # Windows
```

Paste this token into **MAYRA AI -> Settings -> Desktop Automation -> Desktop Helper token**.

## 3. Configuration (`~/.config/mayra/config.json`)

```json
{
  "port": 8765,
  "allow_shell": false,
  "allow_outside_home": false,
  "open_url": "https://ais-dev-rkxwe64htapgkofvt5qpte-1004550813922.asia-southeast1.run.app",
  "display": ":0",
  "clap_enabled": true,
  "clap_threshold": 0.25,
  "clap_ratio": 6.0,
  "clap_refractory_sec": 0.12,
  "clap_window_min_sec": 0.15,
  "clap_window_max_sec": 0.80,
  "clap_cooldown_sec": 3.0,
  "wake_word_enabled": false,
  "wake_engine": "vosk",
  "wake_phrases": ["hey mayra", "mayra"],
  "wake_model_path": "",
  "wake_cooldown_sec": 3.0,
  "hotkey_enabled": true,
  "hotkey_combo": "<super>+m",
  "mini_orb_enabled": true,
  "auto_sleep_sec": 30,
  "screen_context_enabled": false,
  "clipboard_enabled": false,
  "agent_mode_enabled": false,
  "agent_max_steps": 12,
  "agent_task_timeout_sec": 180
}
```

- `wake_word_enabled`: `false` by default (continuous mic listening). Turn `true` in `config.json` or MAYRA **Settings -> Desktop Automation** once your Vosk model is installed.
- `clap_enabled`: toggle double-clap detection independently (`true` / `false`).
- `hotkey_enabled` & `hotkey_combo`: global X11 push-to-talk shortcut (default `<super>+m`).
- `mini_orb_enabled`: opens `http://127.0.0.1:8765/orb` in standalone app mode and pins it always-on-top via `wmctrl`.
- `auto_sleep_sec`: automatically sleeps listening state after N seconds of silence (default `30`).
- `screen_context_enabled`: `false` by default. Required for `/screen_context` and `/screen_region`; MAYRA displays a `"SCREEN BEING SHARED"` banner whenever active.
- `clipboard_enabled`: `false` by default. Required for `/clipboard/read`, `/clipboard/write`, and 50-item local history in `~/.config/mayra/clipboard_history.json` (secrets/tokens/passwords/cards are always excluded).
- `agent_mode_enabled`: `false` by default. Required for Tier 2 file mutations (`/move_path`, `/delete_path` trash-only, `/write_file`, `/organize_dir`, `/agent/undo`). Deletes ALWAYS move files to `~/.local/share/mayra/trash/` and every step writes to `~/.config/mayra/audit_log.json`.
- `agent_max_steps` & `agent_task_timeout_sec`: safety bounds (`12` steps, `180` seconds) preventing runaway loops.
- `allow_shell` / `allow_outside_home`: must be edited manually on disk (`false` by default; cannot be toggled via HTTP).

## 4. Tuning Double-Clap Sensitivity

Run live tuning mode from the installed venv:

```bash
~/.local/share/mayra/venv/bin/python ~/.local/share/mayra/mayra_desktop.py --test-clap
```

Watch `peak`, `floor`, and `ratio`:
- If normal speech/room noise triggers false claps, raise `clap_threshold` (e.g. `0.35`) or `clap_ratio` (e.g. `8.0`).
- If real claps miss, lower `clap_threshold` (e.g. `0.15`) or `clap_ratio` (e.g. `4.5`).

## 5. Testing Every Endpoint with `curl`

First export your token:
```bash
export TOKEN="$(cat ~/.config/mayra/token)"
```

```bash
# 1. Health & Voice Presence (no token required for read-only /health & /voice/status)
curl -s http://127.0.0.1:8765/health
curl -s http://127.0.0.1:8765/voice/status

# 2. Update Phase 1 Voice Presence Settings (e.g. enable offline wake word, toggle clap)
curl -s -X POST http://127.0.0.1:8765/config \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"wake_word_enabled":true,"clap_enabled":true,"hotkey_enabled":true,"auto_sleep_sec":30}'

# 3. Trigger Activation / Floating Mini-Orb / Sleep
curl -s -X POST http://127.0.0.1:8765/voice/activate \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"source":"manual","open_orb":true}'

curl -s -X POST http://127.0.0.1:8765/voice/state \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"phase":"speaking","status_text":"Replying..."}'

curl -s -X POST http://127.0.0.1:8765/voice/sleep \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"reason":"User slept MAYRA"}'

curl -s -X POST http://127.0.0.1:8765/orb/open -H "X-Mayra-Token: $TOKEN" -d '{}'
curl -s -X POST http://127.0.0.1:8765/orb/close -H "X-Mayra-Token: $TOKEN" -d '{}'

# 4. Open app & path
curl -s -X POST http://127.0.0.1:8765/open_app \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"firefox"}'

curl -s -X POST http://127.0.0.1:8765/open_path \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/Downloads"}'

# 5. List directory & Read file
curl -s -X POST http://127.0.0.1:8765/list_dir \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/Downloads"}'

curl -s -X POST http://127.0.0.1:8765/read_file \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/.config/mayra/config.json"}'

# 6. Web search & open URL
curl -s -X POST http://127.0.0.1:8765/web_search \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"youtube lo-fi hip hop"}'

curl -s -X POST http://127.0.0.1:8765/open_url \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"url":"https://www.kali.org"}'

# 7. Screen capture + Tesseract OCR
curl -s -X POST http://127.0.0.1:8765/screen_read \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"include_image":false}'

# 8. Type text & press key
curl -s -X POST http://127.0.0.1:8765/type_text \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"text":"Hello from MAYRA"}'

curl -s -X POST http://127.0.0.1:8765/press_key \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"key":"Return"}'

# 9. List & focus windows
curl -s -X POST http://127.0.0.1:8765/list_windows \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" -d '{}'

curl -s -X POST http://127.0.0.1:8765/focus_window \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Firefox"}'

# 10. Volume & Media & Notify
curl -s -X POST http://127.0.0.1:8765/volume \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"down","value":10}'

curl -s -X POST http://127.0.0.1:8765/media \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"play_pause"}'

curl -s -X POST http://127.0.0.1:8765/notify \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"message":"MAYRA desktop helper test"}'

# 11. Shell command (disabled unless allow_shell: true in config.json)
curl -s -X POST http://127.0.0.1:8765/run_shell \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"command":"uname -a"}'

# 12. Phase 2: Screen Context, Region Select, and Secret-Filtered Clipboard
# Enable Screen Context & Clipboard in runtime config (both default false)
curl -s -X POST http://127.0.0.1:8765/config \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"screen_context_enabled":true,"clipboard_enabled":true}'

# Capture active screen + active window title + OCR
curl -s -X POST http://127.0.0.1:8765/screen_context \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"include_image":false}'

# Interactive box region select on X11 (drag rectangle via slop / scrot -s)
curl -s -X POST http://127.0.0.1:8765/screen_region \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"include_image":false}'

# Read & write Kali clipboard (read refuses secrets/API keys/tokens/passwords/cards)
curl -s -X POST http://127.0.0.1:8765/clipboard/read \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" -d '{}'

curl -s -X POST http://127.0.0.1:8765/clipboard/write \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"text":"Cleaned text from MAYRA"}'

# List or clear local-only clipboard history (last 50 non-secret entries)
curl -s -X GET http://127.0.0.1:8765/clipboard/history -H "X-Mayra-Token: $TOKEN"
curl -s -X POST http://127.0.0.1:8765/clipboard/history \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"clear"}'

# 13. Phase 3: Agent Mode File Tools, Trash Delete & Audit Log with Undo
# Enable Agent Mode (default false)
curl -s -X POST http://127.0.0.1:8765/config \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"agent_mode_enabled":true,"agent_max_steps":12,"agent_task_timeout_sec":180}'

# Tier 0: Search PDFs or files inside home directory
curl -s -X POST http://127.0.0.1:8765/find_files \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"root":"~","extensions":[".pdf"],"query":"report"}'

# Tier 0 preview -> Tier 2 organize folder by file type
curl -s -X POST http://127.0.0.1:8765/organize_dir \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/Downloads","dry_run":true}'

# Tier 2: Move/rename, save notes, or safe trash delete (moves to ~/.local/share/mayra/trash)
curl -s -X POST http://127.0.0.1:8765/write_file \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/Documents/mayra-notes.md","content":"# Research Notes\n"}'

curl -s -X POST http://127.0.0.1:8765/move_path \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"src":"~/Downloads/old.txt","dst":"~/Documents/old.txt"}'

curl -s -X POST http://127.0.0.1:8765/delete_path \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"path":"~/Downloads/sample.tmp"}'

# Inspect local audit log and undo any reversible action (move/rename/trash/organize)
curl -s -X GET http://127.0.0.1:8765/agent/audit -H "X-Mayra-Token: $TOKEN"
curl -s -X POST http://127.0.0.1:8765/agent/undo \
  -H "X-Mayra-Token: $TOKEN" -H "Content-Type: application/json" \
  -d '{"audit_id":"aud-..."}'
```
