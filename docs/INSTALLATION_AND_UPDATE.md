# MAYRA AI — Installation and Update

Source of truth: `install.sh`, `start-mayra.sh`, `scripts/launch-companion.sh`, `desktop-helper/install.sh`

## Permanent One-Command Setup (Install & Update)

From inside your MAYRA project folder, run this **one command** every time (fresh install or update):

```bash
bash install.sh
```

What `bash install.sh` does automatically (without deleting your `.env`, database, chat history, API keys, or backups):

1. Stops any old running MAYRA server, Electron window, and Desktop Helper, and closes any lingering `MAYRA Orb` window.
2. Removes stale autostart entries (`~/.config/autostart/mayra.desktop`, `mayra-app.desktop`), stale PID files, and old `mayra_desktop.py` copy.
3. Keeps your existing `.env` (or creates it from `.env.example` if missing) and auto-configures local PostgreSQL when available.
4. Installs Node packages **including the Electron desktop binary** (and downloads it if previously skipped) and builds the production bundle.
5. Installs/updates the Python Desktop Helper (`1.4.0`) and enforces `mini_orb_enabled: false` and `auto_sleep_sec: 0` in `~/.config/mayra/config.json`.
6. Installs unified CLI commands (`~/.local/bin/mayra` and `~/.local/bin/mayra-ai`), desktop icon, and single autostart entry (`mayra-ai.desktop`).
7. Starts the app, prints helper `/health` status, and opens the single Electron desktop window.

## Everyday Commands

```bash
mayra            # Start or focus the single desktop window
mayra --wake     # Focus existing window and start voice mode
mayra --status   # Check server and desktop helper status
mayra --stop     # Stop server and helper cleanly
mayra --update   # Re-run bash install.sh to clean & update in place
```
