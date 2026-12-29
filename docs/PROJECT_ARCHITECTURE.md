# MAYRA AI — Project Architecture

## Locked Technology Stack

| Layer | Technology | Primary Files |
|---|---|---|
| Frontend UI | React + TypeScript + Tailwind CSS | `src/App.tsx`, `src/components/*` |
| Desktop Shell | Electron (single main window, IPC wake) | `electron/main.cjs`, `electron/preload.cjs` |
| Backend Server | Node.js + Express + WebSocket (`ws`) | `server.ts`, `server/*.ts` |
| AI Orchestration | TypeScript DAG router & specialist catalog | `src/agents/orchestrator.ts`, `src/agents/catalog.ts` |
| Live Voice | Gemini Live API (`@google/genai`, `v1beta`) | `server.ts`, `src/lib/liveVoiceClient.ts`, `src/lib/micLifecycleManager.ts` |
| Desktop Helper | Python 3 HTTP service (`127.0.0.1:8765`) | `desktop-helper/mayra_desktop.py` |
| Browser Automation | Playwright (with honest DOM/playback verification) | `desktop-helper/mayra_desktop.py`, `server/browserAgent.ts` |
| Persistence | PostgreSQL + Drizzle ORM | `src/db/schema.ts`, `src/db/index.ts` |
| Linux Lifecycle | Bash install, launcher, single-instance scripts | `install.sh`, `start-mayra.sh`, `scripts/launch-companion.sh`, `desktop-helper/install.sh` |

## Runtime Flow

1. `start-mayra.sh` ensures only one `mayra_desktop.py` helper (tracked by `~/.config/mayra/helper.pid`) and one Node server (`:3000`) run, then focuses or launches the single Electron window (`electron/main.cjs`).
2. When invoked with `--wake`, `start-mayra.sh` passes `--wake` to the existing Electron instance via `second-instance`, focusing the main window and emitting `mayra:companion-sync` (`request_voice_start`) instead of opening a floating Orb window.
3. The React frontend communicates with `server.ts` over HTTP (`/api/*`) and WebSocket (Live Voice relay), and communicates directly with the local Python Desktop Helper (`http://127.0.0.1:8765`) using `X-Mayra-Token` via `src/lib/desktopBridge.ts`.
4. All privileged operations pass through structured permission checks (`server/permissions.ts`, `src/lib/toolRegistry.ts`, `ENDPOINT_TIERS` in `desktop-helper/mayra_desktop.py`).

## Single-Window Policy

- No standalone floating Orb window is spawned.
- `mini_orb_enabled` defaults to `false` and `auto_sleep_sec` defaults to `0` in `desktop-helper/mayra_desktop.py`.
- `scripts/launch-companion.sh` delegates directly to `start-mayra.sh --open`.
