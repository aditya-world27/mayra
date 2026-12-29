# MAYRA AI — Database Documentation

MAYRA AI uses **PostgreSQL** with **Drizzle ORM** (`src/db/schema.ts`), plus an automatic salted SHA-256 browser-local authentication fallback (`src/lib/localAuthStore.ts`) when a PostgreSQL server is unavailable.

## Connection & Startup Bootstrap

- `src/db/index.ts`: Loads `.env` and `.env.local` before creating the `pg.Pool`; reads `DATABASE_URL` or `SQL_HOST` / `SQL_PORT` / `SQL_USER` / `SQL_PASSWORD` / `SQL_DB_NAME`.
- `src/db/bootstrap.ts`: Runs `ensureDatabaseSchema()` with read-only table probes first so restricted managed Cloud SQL runtime roles skip DDL safely, and creates missing tables on fresh local PostgreSQL databases.

## Schema Overview (22 Tables in `src/db/schema.ts`)

| Table | Purpose |
| --- | --- |
| `users` | Account identity, hashed password, role (`admin`/`user`), verification & onboarding state. |
| `auth_sessions` | Active authenticated user sessions. |
| `user_secrets` | AES-256-GCM encrypted BYOK provider API keys. |
| `user_settings` | Per-user preferences, provider vault config, voice/personality settings. |
| `user_extended_data` | Tasks, routines, goals, notifications, and workspace state blobs. |
| `user_profiles` | Display profile and assistant personalization metadata. |
| `memories` | Long-term assistant memories tied to a user. |
| `projects` | Project workspaces grouping related conversations. |
| `contacts` | Saved contacts for confirmation-gated messaging/calling tools. |
| `conversation_folders` | Hierarchical folders for ChatGPT-style chat organization. |
| `chat_sessions` | Conversations with title, pin, archive, soft-delete (`deletedAt`), folder, and project links. |
| `conversation_messages` | Individual messages, attachments, citations, and client actions per session. |
| `knowledge_collections` | Knowledge base collections. |
| `knowledge_documents` | Uploaded/indexed reference documents for Q&A. |
| `background_jobs` | Scheduled/queued background automation tasks. |
| `usage_logs` | Token/request usage analytics per user and provider. |
| `support_tickets` | Help & feedback submissions. |
| `audit_logs` | Security and admin action audit trail. |
| `feature_flags` | Runtime feature toggles (e.g., `public_registration`). |
| `system_announcements` | Broadcast notices surfaced inside the app. |
| `agent_pairings` | Paired desktop companion tokens/status. |
| `user_vrm_models` | Legacy/optional avatar model metadata table preserved for schema compatibility. |

## Local Fallback Mode

When PostgreSQL is unreachable or returns a connection error:
- `src/lib/authContext.tsx` and `src/components/AuthModal.tsx` offer automatic/1-click **Local Mode**.
- `src/lib/localAuthStore.ts` stores accounts using **salted SHA-256 hashes** (`mayra_local_accounts_v1`) with optional 4–6 digit Quick PIN hashes — plaintext passwords and PINs are never written to `localStorage`.

## Migrations, Backup & Restore

- Push schema changes: `npx drizzle-kit push --config=src/db/drizzle.config.ts`
- Local PostgreSQL backup:
  ```bash
  pg_dump -U mayra mayra_ai > mayra_backup.sql
  ```
- Restore:
  ```bash
  psql -U mayra mayra_ai < mayra_backup.sql
  ```
- Preserve `.env` and `data/` when upgrading — `install.sh` keeps both automatically.
