# MAYRA AI — Kali Linux XFCE Integration Documentation

## Overview

MAYRA AI integrates with Kali Linux XFCE desktops through two complementary layers:
1. **Backend Safe Desktop Layer (`server/desktopControl.ts`, `server/permissions.ts`)**: Exposes capability detection, safe app launching/search, directory-confined file ops, media controls, and the read-only **Linux Desktop Tool Registry** (`GET /api/desktop/tools/registry`).
2. **Local Python Desktop Helper (`desktop-helper/mayra_desktop.py`)**: Runs on `127.0.0.1:8765` with bearer-token auth (`~/.config/mayra/token`) for real GUI automation, OCR, clipboard, global hotkey, wake word, and OS-level clap listening.

## Linux Desktop Tool Registry

Open **Linux Desktop** in the sidebar to view live availability of:
- **Desktop & Window Control**: `xdg-open`, `wmctrl`, `xdotool`, `xclip`, `notify-send`, `xfce4-terminal`, `thunar`
- **Screen Vision & OCR**: `scrot`, `tesseract`
- **Audio & Media**: `pactl`, `playerctl`
- **Browsers**: `firefox`, `chromium`
- **Runtime & Learning**: `python3`, `node`, `nmap`

Missing tools display exact `sudo apt install <pkg>` suggestions instead of failing silently.

## Security Guardrails

- **No silent root execution**: Arbitrary shell commands are never blindly executed as `root`.
- **Directory confinement**: Sensitive credential paths (`.ssh`, `.gnupg`, `.aws`, `.kube`, `.env`) and OS roots (`/`, `/etc`, `/usr`, `/bin`, `/sbin`, `/var`, `/proc`, `/sys`, `/dev`, `/boot`, `/root`) cannot be allowlisted.
- **Permission checks**: Destructive/privileged actions require explicit user confirmation.
- **SSRF protection**: `server/browserAgent.ts` validates all URLs via `validatePublicHttpUrl()` and blocks loopback/private network ranges.

## Installation & Helper Pairing

```bash
bash install.sh
```
Or install only the web app without Python helper/PostgreSQL:
```bash
bash install.sh --skip-helper --skip-db
```
Find your local helper token:
```bash
cat ~/.config/mayra/token
```
Paste it into **Settings → Desktop Helper** (or click **Auto-Pair** on localhost).

## Troubleshooting

- **Helper offline**: Check `~/.config/mayra/mayra.log` and confirm `mayra-ai --status`.
- **No GUI display / headless server**: Screen Vision (`scrot`), `xdotool`, and `wmctrl` require an active X11 `DISPLAY` (default `:0`).
- **Wayland vs X11**: Kali XFCE defaults to X11 where `xdotool` and `wmctrl` work natively.
