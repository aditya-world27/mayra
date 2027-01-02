import { pool } from "./index.ts";

const BOOTSTRAP_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS "users" (
    "id" serial PRIMARY KEY NOT NULL,
    "uid" text NOT NULL UNIQUE,
    "email" text NOT NULL UNIQUE,
    "display_name" text,
    "photo_url" text,
    "password_hash" text,
    "role" text DEFAULT 'user' NOT NULL,
    "email_verified" boolean DEFAULT false NOT NULL,
    "verification_code_hash" text,
    "verification_expires_at" timestamp,
    "reset_code_hash" text,
    "reset_expires_at" timestamp,
    "suspended" boolean DEFAULT false NOT NULL,
    "onboarding_completed" boolean DEFAULT false NOT NULL,
    "onboarding_step" integer DEFAULT 1 NOT NULL,
    "daily_quota_limit" integer,
    "monthly_quota_limit" integer,
    "deletion_requested_at" timestamp,
    "deletion_reason" text,
    "last_login_at" timestamp,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "auth_sessions" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "token_hash" text NOT NULL UNIQUE,
    "user_agent" text,
    "ip" text,
    "expires_at" timestamp NOT NULL,
    "last_active_at" timestamp DEFAULT now() NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "user_secrets" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
    "gemini_key_enc" text,
    "gemini_key_mask" text,
    "groq_key_enc" text,
    "groq_key_mask" text,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "user_settings" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
    "settings_json" jsonb NOT NULL,
    "permissions_json" jsonb,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "user_extended_data" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
    "my_life_json" jsonb,
    "productivity_json" jsonb,
    "learning_json" jsonb,
    "workflows_json" jsonb,
    "run_logs_json" jsonb,
    "shortcuts_json" jsonb,
    "activities_json" jsonb,
    "vault_json" jsonb,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "user_profiles" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
    "profile_json" jsonb NOT NULL,
    "studio_json" jsonb,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "memories" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "key" text NOT NULL,
    "text" text NOT NULL,
    "category" text NOT NULL,
    "source" text NOT NULL,
    "created_at" text NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "projects" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "title" text NOT NULL,
    "description" text NOT NULL,
    "stack" text NOT NULL,
    "status" text NOT NULL,
    "instructions" text,
    "memory_notes" text,
    "files_json" jsonb
  )`,
  `ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "instructions" text`,
  `ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "memory_notes" text`,
  `ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "files_json" jsonb`,

  `CREATE TABLE IF NOT EXISTS "contacts" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "name" text NOT NULL,
    "phone" text NOT NULL,
    "notes" text,
    "trusted" boolean DEFAULT false NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "conversation_folders" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "name" text NOT NULL,
    "icon" text DEFAULT 'Folder' NOT NULL,
    "color" text DEFAULT '#d4af37' NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "conv_folders_user_idx" ON "conversation_folders" ("user_id", "sort_order")`,

  `CREATE TABLE IF NOT EXISTS "chat_sessions" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "title" text NOT NULL,
    "messages_json" jsonb NOT NULL,
    "pinned" boolean DEFAULT false NOT NULL,
    "archived" boolean DEFAULT false NOT NULL,
    "folder_id" text,
    "project_id" text,
    "deleted_at" timestamp,
    "parent_conversation_id" text,
    "branched_from_message_id" text,
    "branch_label" text,
    "memory_enabled" boolean DEFAULT true NOT NULL,
    "include_project_context" boolean DEFAULT true NOT NULL,
    "response_mode" text DEFAULT 'balanced' NOT NULL,
    "message_count" integer DEFAULT 0 NOT NULL,
    "last_message_preview" text,
    "updated_at" text NOT NULL
  )`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "archived" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "folder_id" text`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "project_id" text`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "parent_conversation_id" text`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "branched_from_message_id" text`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "branch_label" text`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "memory_enabled" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "include_project_context" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "response_mode" text DEFAULT 'balanced' NOT NULL`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "message_count" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "chat_sessions" ADD COLUMN IF NOT EXISTS "last_message_preview" text`,
  `CREATE INDEX IF NOT EXISTS "chat_sessions_user_updated_idx" ON "chat_sessions" ("user_id", "updated_at")`,
  `CREATE INDEX IF NOT EXISTS "chat_sessions_user_deleted_idx" ON "chat_sessions" ("user_id", "deleted_at")`,

  `CREATE TABLE IF NOT EXISTS "conversation_messages" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "conversation_client_id" text NOT NULL,
    "client_id" text NOT NULL,
    "role" text NOT NULL,
    "content" text NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "parent_message_id" text,
    "branch_group_id" text,
    "provider_used" text,
    "model_used" text,
    "prompt_tokens" integer DEFAULT 0 NOT NULL,
    "completion_tokens" integer DEFAULT 0 NOT NULL,
    "latency_ms" integer DEFAULT 0 NOT NULL,
    "feedback" text,
    "feedback_reason" text,
    "feedback_comment" text,
    "context_sources_json" jsonb,
    "metadata_json" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "conv_messages_user_conv_idx" ON "conversation_messages" ("user_id", "conversation_client_id", "sort_order")`,
  `CREATE INDEX IF NOT EXISTS "conv_messages_user_client_idx" ON "conversation_messages" ("user_id", "client_id")`,

  `CREATE TABLE IF NOT EXISTS "knowledge_collections" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "name" text NOT NULL,
    "description" text DEFAULT '' NOT NULL,
    "color" text DEFAULT '#d4af37' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "knowledge_collections_user_idx" ON "knowledge_collections" ("user_id")`,

  `CREATE TABLE IF NOT EXISTS "knowledge_documents" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "collection_client_id" text,
    "name" text NOT NULL,
    "mime_type" text NOT NULL,
    "size_bytes" integer DEFAULT 0 NOT NULL,
    "content_text" text DEFAULT '' NOT NULL,
    "preview_text" text DEFAULT '' NOT NULL,
    "summary_short" text,
    "summary_detailed" text,
    "key_points_json" jsonb,
    "action_items_json" jsonb,
    "qa_json" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "knowledge_documents_user_idx" ON "knowledge_documents" ("user_id", "collection_client_id")`,

  `CREATE TABLE IF NOT EXISTS "background_jobs" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "kind" text NOT NULL,
    "title" text NOT NULL,
    "status" text DEFAULT 'pending' NOT NULL,
    "progress" integer DEFAULT 0 NOT NULL,
    "duration_ms" integer DEFAULT 0 NOT NULL,
    "detail" text,
    "result_summary" text,
    "error_message" text,
    "retry_payload_json" jsonb,
    "requires_confirmation" boolean DEFAULT false NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "background_jobs_user_idx" ON "background_jobs" ("user_id", "created_at")`,

  `CREATE TABLE IF NOT EXISTS "usage_logs" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer REFERENCES "users"("id") ON DELETE cascade,
    "provider" text NOT NULL,
    "model" text NOT NULL,
    "endpoint" text NOT NULL,
    "prompt_tokens" integer DEFAULT 0 NOT NULL,
    "completion_tokens" integer DEFAULT 0 NOT NULL,
    "latency_ms" integer DEFAULT 0 NOT NULL,
    "status" text DEFAULT 'ok' NOT NULL,
    "error_message" text,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "user_email" text NOT NULL,
    "subject" text NOT NULL,
    "category" text DEFAULT 'general' NOT NULL,
    "message" text NOT NULL,
    "screenshot_meta" text,
    "status" text DEFAULT 'open' NOT NULL,
    "admin_reply" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer REFERENCES "users"("id") ON DELETE set null,
    "action" text NOT NULL,
    "detail" text NOT NULL,
    "ip" text,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "feature_flags" (
    "id" serial PRIMARY KEY NOT NULL,
    "key" text NOT NULL UNIQUE,
    "label" text NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "description" text DEFAULT '' NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "system_announcements" (
    "id" serial PRIMARY KEY NOT NULL,
    "title" text NOT NULL,
    "body" text NOT NULL,
    "level" text DEFAULT 'info' NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_by" text NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "agent_pairings" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "token_hash" text NOT NULL UNIQUE,
    "device_name" text DEFAULT 'Linux Desktop' NOT NULL,
    "platform" text DEFAULT 'linux' NOT NULL,
    "status" text DEFAULT 'pending' NOT NULL,
    "last_seen_at" timestamp,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "user_vrm_models" (
    "id" serial PRIMARY KEY NOT NULL,
    "client_id" text NOT NULL UNIQUE,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "name" text NOT NULL,
    "format" text NOT NULL,
    "vrm_version" text DEFAULT 'unknown' NOT NULL,
    "storage_key" text NOT NULL,
    "sha256" text NOT NULL,
    "size_bytes" integer NOT NULL,
    "rig_metadata_json" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,

  // Additive workspace upgrade columns (safe & idempotent; preserves existing user data)
  `ALTER TABLE "user_extended_data" ADD COLUMN IF NOT EXISTS "workspace_version" integer DEFAULT 1 NOT NULL`,
  `ALTER TABLE "user_extended_data" ADD COLUMN IF NOT EXISTS "sync_updated_at" timestamp DEFAULT now() NOT NULL`,

  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "normalized_key" text`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "tags_json" jsonb`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "pinned" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "archived" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "confidence" integer DEFAULT 90 NOT NULL`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "ephemeral" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "last_retrieved_at" timestamp`,
  `ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL`,
  `CREATE INDEX IF NOT EXISTS "memories_user_active_idx" ON "memories" ("user_id", "deleted_at")`,
  `CREATE INDEX IF NOT EXISTS "memories_user_normkey_idx" ON "memories" ("user_id", "normalized_key")`,

  `ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "storage_key" text`,
  `ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "sha256" text`,
  `ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "category" text DEFAULT 'general' NOT NULL`,
  `ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "tags_json" jsonb`,
  `ALTER TABLE "knowledge_documents" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp`,
  `CREATE INDEX IF NOT EXISTS "knowledge_documents_user_deleted_idx" ON "knowledge_documents" ("user_id", "deleted_at")`,

  `CREATE TABLE IF NOT EXISTS "reminders" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "client_id" text NOT NULL,
    "title" text NOT NULL,
    "notes" text DEFAULT '' NOT NULL,
    "kind" text DEFAULT 'reminder' NOT NULL,
    "due_at" text NOT NULL,
    "timezone" text DEFAULT 'UTC' NOT NULL,
    "recurrence" text DEFAULT 'none' NOT NULL,
    "priority" text DEFAULT 'medium' NOT NULL,
    "completed" boolean DEFAULT false NOT NULL,
    "completed_at" timestamp,
    "linked_module" text,
    "linked_ref_id" text,
    "dedupe_key" text,
    "last_notified_at" timestamp,
    "version" integer DEFAULT 1 NOT NULL,
    "deleted_at" timestamp,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "reminders_user_client_uidx" ON "reminders" ("user_id", "client_id")`,
  `CREATE INDEX IF NOT EXISTS "reminders_user_due_idx" ON "reminders" ("user_id", "completed", "deleted_at")`,

  `CREATE TABLE IF NOT EXISTS "mentor_progress" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
    "track" text NOT NULL,
    "state_json" jsonb NOT NULL,
    "weekly_minutes" integer DEFAULT 0 NOT NULL,
    "last_studied_at" timestamp,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "mentor_progress_user_track_uidx" ON "mentor_progress" ("user_id", "track")`,
];

let schemaBootstrapped = false;

export async function ensureDatabaseSchema(force = false): Promise<{ ok: boolean; error?: string }> {
  if (schemaBootstrapped && !force) return { ok: true };
  try {
    // Fast read-only probe: avoids DDL on managed Cloud SQL databases where runtime SQL_USER lacks CREATE privilege.
    await pool.query('SELECT 1 FROM "users" LIMIT 1');
    await pool.query('SELECT 1 FROM "feature_flags" LIMIT 1');
    await pool.query('SELECT 1 FROM "conversation_folders" LIMIT 1');
    await pool.query('SELECT 1 FROM "conversation_messages" LIMIT 1');
    await pool.query('SELECT 1 FROM "knowledge_collections" LIMIT 1');
    await pool.query('SELECT "storage_key", "deleted_at" FROM "knowledge_documents" LIMIT 1');
    await pool.query('SELECT 1 FROM "background_jobs" LIMIT 1');
    await pool.query('SELECT "workspace_version" FROM "user_extended_data" LIMIT 1');
    await pool.query('SELECT "normalized_key", "deleted_at" FROM "memories" LIMIT 1');
    await pool.query('SELECT 1 FROM "reminders" LIMIT 1');
    await pool.query('SELECT 1 FROM "mentor_progress" LIMIT 1');
    schemaBootstrapped = true;
    return { ok: true };
  } catch (probeErr: unknown) {
    const probeCode =
      (probeErr as { code?: string; cause?: { code?: string } })?.code ||
      (probeErr as { cause?: { code?: string } })?.cause?.code ||
      "";
    // Only attempt automatic DDL when tables/columns are actually missing.
    if (probeCode && probeCode !== "42P01" && probeCode !== "42703") {
      const message = probeErr instanceof Error ? probeErr.message : String(probeErr);
      console.error(`[DB Bootstrap] PostgreSQL connection check failed (${probeCode}):`, message);
      return { ok: false, error: message };
    }
  }

  try {
    for (const stmt of BOOTSTRAP_STATEMENTS) {
      await pool.query(stmt);
    }
    schemaBootstrapped = true;
    return { ok: true };
  } catch (err: unknown) {
    const code =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code ||
      "";
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[DB Bootstrap] PostgreSQL schema init failed (${code || "unknown"}):`, message);
    return { ok: false, error: message };
  }
}
