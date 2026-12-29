# MAYRA AI — Testing Guide

## Automated Verification Checks

Run these checks from the project root after code edits:

```bash
# TypeScript & production build
npm run lint
npm run build

# Python syntax check
python3 -m py_compile desktop-helper/mayra_desktop.py

# Electron syntax checks
node --check electron/main.cjs
node --check electron/preload.cjs

# Shell script syntax checks
bash -n install.sh start-mayra.sh scripts/launch-companion.sh desktop-helper/install.sh

# Existing test scripts
python3 scripts/test_desktop_helper.py
```

Additional TypeScript test scripts present in `scripts/`:
- `scripts/test-mayra-upgrades.ts`
- `scripts/test-phase4-features.ts`
- `scripts/verify-system.ts`

## Manual Desktop Verification Checklist (Kali Linux Hardware)

These require a live Kali Linux desktop session (X11/Wayland, microphone, speakers, Playwright browser) and cannot be fully verified inside a headless container:

1. Single Electron main window launches cleanly with no floating Orb popup.
2. Double-launch / `--wake` focuses the existing window and starts voice mode without spawning a duplicate helper process.
3. Unmute/mute buttons cleanly toggle microphone stream ownership (`micLifecycleManager.ts`).
4. Wake word and double-clap listeners stop immediately when Live Voice starts and resume only after Live Voice closes.
5. No repeated greetings when idle or while MAYRA is speaking.
6. Long Gemini Live voice conversation survives context growth, `go_away` rotation, and brief reconnects via `sessionResumption`.
7. YouTube play opens the direct watch URL in the active Playwright tab and reports `verified_playback: true` only when `<video>` advances.
8. Active player `pause` / `resume` / `next` / `prev` commands control the open video without re-searching YouTube.
9. Window controls (`minimize`, `maximize`, `unmaximize`, `restore`, `focus`, and confirmed `close`) operate on real X11 windows.
10. Safe shell commands run without prompt; chained/mutating commands require confirmation; destructive commands are blocked.
11. WhatsApp message to an untrusted contact displays a preview + confirmation card before sending.
12. Power actions (`restart` / `poweroff`) reject requests without explicit `confirm: true`.
13. File deletes move items to `~/.local/share/mayra/trash` and remain undoable via audit log.
14. Admin password-only login works with `ADMIN_PASSWORD` or one-time setup without leaking SQL errors.
