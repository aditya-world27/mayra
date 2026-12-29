# MAYRA AI — Database Schema

Source of truth: `src/db/schema.ts` (PostgreSQL + Drizzle ORM).

## Core Tables

| Table | Purpose |
|---|---|
| `users` | Accounts, roles, verification/reset hashes, quota limits, onboarding status |
| `auth_sessions` | Active session token hashes, user agent, IP, expiry |
| `user_secrets` | AES-256-GCM encrypted per-user BYOK Gemini/Groq keys and display masks |
| `user_settings` | Per-user `settings_json` and `permissions_json` |
| `user_extended_data` | `my_life_json`, `productivity_json`, `learning_json`, `workflows_json`, `run_logs_json`, `shortcuts_json`, `activities_json`, `vault_json` |
| `user_profiles` | Profile and studio configuration JSON |
| `memories` | Persistent user memory facts |
| `projects` | Projects with instructions, memory notes, and file metadata |
| `contacts` | Saved contacts with `trusted` flag for WhatsApp confirmation gating |
| `conversation_folders` | Folders organizing chat sessions |
| `chat_sessions` | Conversation sessions, messages JSON, pin/archive/branch state |
| `conversation_messages` | Indexed individual messages with token counts, latency, feedback |
| `knowledge_collections` | Knowledge base collections |
| `knowledge_documents` | Indexed documents, summaries, key points, Q&A |
| `background_jobs` | Async task status, progress, retries, confirmation flag |
| `usage_logs` | Provider/model usage, token counts, latency, errors |
| `support_tickets` | User support tickets and admin replies |
| `audit_logs` | Server-side audit events |
| `feature_flags` | Feature toggle flags (e.g. `public_registration`) |
| `system_announcements` | Broadcast banners |
| `agent_pairings` | Paired desktop agent token hashes and status |
| `user_vrm_models` | Uploaded VRM avatar metadata, storage key, SHA-256 |

## Auth Route Resilience

- `server/authRoutes.ts` wraps queries in `withSchemaRetry()` to handle missing-table/column bootstrap cases (`42P01`/`42703`) and maps DB failures to non-leaking HTTP `503` messages.
- Supports password-only Admin login via `GET /api/auth/admin-status`, one-time `POST /api/auth/admin-setup`, and `POST /api/auth/admin-login` (checks `ADMIN_PASSWORD` with `crypto.timingSafeEqual` or DB `scrypt` hash).
