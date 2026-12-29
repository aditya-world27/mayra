# MAYRA AI — API Keys and Configuration

Source of truth: `.env.example`, `server.ts`, `server/authRoutes.ts`

Never commit real secrets or API keys to source control. Copy `.env.example` to `.env` for local runs.

## Environment Variables

| Variable | Purpose | Required |
|---|---|---|
| `GEMINI_API_KEY` | Primary Gemini API key (chat, Gemini Live `v1beta`, transcription, TTS) | Yes (for Gemini) |
| `GROQ_API_KEY` | Optional Groq API key (secondary provider) | No |
| `OPENROUTER_API_KEY` | Optional OpenRouter key (`:free` and opt-in paid models) | No |
| `GROK_API_KEY` | Optional xAI Grok key (blocked unless Paid Mode enabled) | No |
| `OLLAMA_BASE_URL` | Local Ollama endpoint (default `http://127.0.0.1:11434`) | No |
| `APP_URL` | Base URL for this app (default `http://localhost:3000`) | Local |
| `SQL_HOST` | PostgreSQL host (default `127.0.0.1`) | Yes (local DB) |
| `SQL_USER` | PostgreSQL username | Yes (local DB) |
| `SQL_PASSWORD` | PostgreSQL password | Yes (local DB) |
| `SQL_DB_NAME` | PostgreSQL database name | Yes (local DB) |
| `MAYRA_SECRET_KEY` | 32+ char secret for AES-256-GCM BYOK encryption and session signing | Recommended |
| `ADMIN_PASSWORD` | Optional server-side password for fast Admin password-only login (`crypto.timingSafeEqual` SHA-256 check) | No |
| `DESKTOP_AGENT_URL` | Optional local Python desktop helper URL | No |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional SMTP settings for auth verification/reset emails | No |

## Local Desktop Helper Configuration

- Config file: `~/.config/mayra/config.json` (defaults include `mini_orb_enabled: false`, `auto_sleep_sec: 0`).
- Helper auth token: `~/.config/mayra/token` (sent via `X-Mayra-Token` header).
- Helper PID file: `~/.config/mayra/helper.pid`.
- Saved routines: `~/.config/mayra/routines.json`.
- Trash directory for undoable deletes: `~/.local/share/mayra/trash`.
