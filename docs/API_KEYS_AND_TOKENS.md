# MAYRA AI — API Keys, Environment Variables & Tokens

> **Security Notice:** Never commit real `.env` files, never put real API keys in documentation, and never expose private keys in frontend code. All values below use placeholders.

## 1. AI Provider Keys (Server-Side)

| Provider | Environment Variable | Required? | Where Read | How to Configure |
| --- | --- | --- | --- | --- |
| **Google Gemini** | `GEMINI_API_KEY` (`YOUR_GEMINI_API_KEY`) | Recommended (chat, Live voice, transcription, TTS) | `server.ts`, `server/providerManager.ts` | Set in AI Studio Secrets, `.env`, or encrypted BYOK vault in **Settings → AI Providers**. |
| **Groq** | `GROQ_API_KEY` (`YOUR_GROQ_API_KEY`) | Optional | `server.ts`, `server/providerManager.ts` | Free-tier fast Llama/Qwen/DeepSeek models via `.env` or **Settings → AI Providers**. |
| **OpenRouter** | `OPENROUTER_API_KEY` (`YOUR_OPENROUTER_API_KEY`) | Optional | `server/providerManager.ts` | Supports `:free` community models and optional paid models. |
| **xAI Grok** | `GROK_API_KEY` (`YOUR_GROK_API_KEY`) | Optional (Paid) | `server/providerManager.ts` | Blocked unless **Paid Mode** is explicitly enabled in **Settings → AI Providers**. |
| **Ollama (Local)** | `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`) | Optional (Offline) | `server/providerManager.ts` | No key needed; install Ollama locally and pull a model (e.g. `llama3.2:3b`). |
| **Custom OpenAI-Compatible** | Configured in UI vault | Optional | `server/providerManager.ts` | Stored encrypted in `user_settings` via `server/security.ts`. |

## 2. Core Server, Database & Security Variables

| Variable | Purpose | Required? |
| --- | --- | --- |
| `DATABASE_URL` | Full PostgreSQL connection string (overrides `SQL_*`). | Optional locally (falls back to browser Local Login Mode). |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_PORT` | Individual PostgreSQL connection fields read by `src/db/index.ts`. | Optional locally. |
| `MAYRA_SECRET_KEY` | 32+ char secret for AES-256-GCM BYOK encryption (`server/security.ts`) and session signing. | Recommended for production. |
| `APP_URL` | Canonical public/local app URL (default `http://localhost:3000`). | Recommended. |
| `DESKTOP_AGENT_URL` | Optional local Python desktop automation server URL. | Optional. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Real email delivery for verification & password reset (`server/mailer.ts`). | Optional (dev preview code returned when omitted). |

## 3. Desktop Helper Local Token

- Generated automatically by `desktop-helper/mayra_desktop.py` on first run.
- Stored with restricted permissions at `~/.config/mayra/token`.
- Used solely for authenticating `127.0.0.1:8765` requests from the MAYRA frontend/backend. Never share this token publicly.

## 4. Google Workspace OAuth (Separate from API Keys)

- Google Workspace integrations (Gmail, Calendar, Drive, Docs, Sheets, Slides, Tasks) use **client-side OAuth bearer tokens** passed via request headers — never server-side client secrets.
- Configure via AI Studio OAuth setup flow rather than hardcoding credentials in `.env`.

## 5. Testing Provider Connections

1. Open **Settings → AI Providers**.
2. Save or select a provider (e.g., Gemini free tier or local Ollama).
3. Use the provider health/test check or send a short message in **Chat** to verify latency and response.
