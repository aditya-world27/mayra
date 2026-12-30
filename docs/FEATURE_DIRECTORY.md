# MAYRA AI — Feature Directory

Single source of truth for the live feature inventory is **`src/lib/featureRegistry.ts`** (viewable inside Mission Control -> **Feature Registry**).

## Architecture Overview
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 (Vite)
- **Backend**: Express + WebSocket (`server.ts`)
- **Database**: PostgreSQL / Drizzle (optional) + encrypted local fallback vault
- **Desktop Helper**: Python (`desktop-helper/mayra_desktop.py`, Kali Linux & Windows aware)

## Core Feature Groups
1. **Core Preserved Systems** (`core_*`): Custom AI Cursor, Virtual Keyboard, 15+ Multi-Language Voice Engine, Live Voice WS, Always-Allow Permission Prefs, Smart Web Showcase, Desktop Helper Bridge, Memory & History.
2. **Computer Use Engine** (`cu_*`): 30-item Perception → Reasoning → Action → Verification loop with live screen share, AI cursor highlights, duplicate-action guard, 2/3 retry limit, Emergency Stop (`Ctrl+Shift+Esc`), pause/resume, manual takeover, saved visual workflows, **Checkpoints (B)**, **Recovery Strategy Hints (F)**, **Workflow Permission Preview (I)**, and **Smart Task Reports (J)**.
3. **A. Desktop Automation**: App launcher, window control, smart folder organize (dry-run + undo), Hinglish/fuzzy file search, secret-filtered clipboard intelligence, **Smart Task Rollback (A)**, and **Smart File Change Monitor (E)**.
4. **B. AI Vision**: Screen context, UI element location, OCR extraction, error dialog diagnosis, pixel-diff verification, phone webcam bridge, Wikimedia visual explainers, and **Webcam Hand Gesture Control (MediaPipe CPU)**.
5. **C. Voice & Interaction**: Strict language lock, voice previews, barge-in, speed/pitch/volume controls, honest TTS fallback banner, anti-freeze watchdog, **Hunter Mode safety controls** (warning modal, volume cap, reduce flashing, instant `Esc` exit), wake-word + push-to-talk (browser implemented; offline local Vosk/openWakeWord optional).
6. **D. Productivity**: CSV/Spreadsheet analyzer, daily briefing, relevance-ranked smart memory, grounded web research, multi-agent DAG, 1,000+ Power Deck tools, Google Workspace OAuth, **Offline TF-IDF Local Knowledge Search (D)**, and simulated floating virtual workspace panels.
7. **E. System Intelligence & Providers**: Diagnostics scan with **real CPU, RAM & disk (`fs.statfsSync`) metrics (G)**, self-healing engine, self-doctor auto-fixer, **MAYRA Issues secret-redacted report page**, **AI Usage & Estimated Cost Tracker with paid→free fallback (H)**, OS capability detection, and hardened auth/security.

## New / Upgraded API Routes
- `GET /api/providers/usage-costs` — secret-free usage/cost summary (Free & Local = `$0.00`)
- `POST /api/providers/usage-costs/reset` — clears estimated cost ledger (auth/loopback gated)
- `GET /api/diagnostics/scan` — includes `cpuLoadPct`, `memUsedPct`, `diskFreeGb`, `diskTotalGb`, `diskUsedPct`, `recommendations`
- `POST /files/watch_snapshot` (Desktop Helper, Tier 0 read-only) — home-scoped folder snapshot for change monitoring

## Running Verification Tests
```bash
npx tsx scripts/test-audit-upgrades.ts
npx tsx scripts/test-mayra-upgrades.ts
npx tsx scripts/verify-system.ts
npx tsx scripts/test-phase4-features.ts
python3 scripts/test_desktop_helper.py
python3 -m py_compile desktop-helper/mayra_desktop.py
npx tsc --noEmit
npm run build
```
