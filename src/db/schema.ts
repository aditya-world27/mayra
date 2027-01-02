import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull().unique(),
  displayName: text("display_name"),
  photoUrl: text("photo_url"),
  passwordHash: text("password_hash"),
  role: text("role").default("user").notNull(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  verificationCodeHash: text("verification_code_hash"),
  verificationExpiresAt: timestamp("verification_expires_at"),
  resetCodeHash: text("reset_code_hash"),
  resetExpiresAt: timestamp("reset_expires_at"),
  suspended: boolean("suspended").default(false).notNull(),
  onboardingCompleted: boolean("onboarding_completed").default(false).notNull(),
  onboardingStep: integer("onboarding_step").default(1).notNull(),
  dailyQuotaLimit: integer("daily_quota_limit"),
  monthlyQuotaLimit: integer("monthly_quota_limit"),
  deletionRequestedAt: timestamp("deletion_requested_at"),
  deletionReason: text("deletion_reason"),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const authSessions = pgTable("auth_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  userAgent: text("user_agent"),
  ip: text("ip"),
  expiresAt: timestamp("expires_at").notNull(),
  lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userSecrets = pgTable("user_secrets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  geminiKeyEnc: text("gemini_key_enc"),
  geminiKeyMask: text("gemini_key_mask"),
  groqKeyEnc: text("groq_key_enc"),
  groqKeyMask: text("groq_key_mask"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  settingsJson: jsonb("settings_json").$type<Record<string, unknown>>().notNull(),
  permissionsJson: jsonb("permissions_json").$type<Array<Record<string, unknown>>>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userExtendedData = pgTable("user_extended_data", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  myLifeJson: jsonb("my_life_json").$type<Record<string, unknown>>(),
  productivityJson: jsonb("productivity_json").$type<Record<string, unknown>>(),
  learningJson: jsonb("learning_json").$type<Record<string, unknown>>(),
  workflowsJson: jsonb("workflows_json").$type<Array<Record<string, unknown>>>(),
  runLogsJson: jsonb("run_logs_json").$type<Array<Record<string, unknown>>>(),
  shortcutsJson: jsonb("shortcuts_json").$type<Array<Record<string, unknown>>>(),
  activitiesJson: jsonb("activities_json").$type<Array<Record<string, unknown>>>(),
  vaultJson: jsonb("vault_json").$type<Record<string, unknown>>(),
  workspaceVersion: integer("workspace_version").default(1).notNull(),
  syncUpdatedAt: timestamp("sync_updated_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  profileJson: jsonb("profile_json").$type<Record<string, unknown>>().notNull(),
  studioJson: jsonb("studio_json").$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const memories = pgTable(
  "memories",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    key: text("key").notNull(),
    normalizedKey: text("normalized_key"),
    text: text("text").notNull(),
    category: text("category").notNull(),
    source: text("source").notNull(),
    tagsJson: jsonb("tags_json").$type<string[]>(),
    pinned: boolean("pinned").default(false).notNull(),
    archived: boolean("archived").default(false).notNull(),
    confidence: integer("confidence").default(90).notNull(),
    ephemeral: boolean("ephemeral").default(false).notNull(),
    deletedAt: timestamp("deleted_at"),
    lastRetrievedAt: timestamp("last_retrieved_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("memories_user_active_idx").on(table.userId, table.deletedAt),
    index("memories_user_normkey_idx").on(table.userId, table.normalizedKey),
  ]
);

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  clientId: text("client_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  stack: text("stack").notNull(),
  status: text("status").notNull(),
  instructions: text("instructions"),
  memoryNotes: text("memory_notes"),
  filesJson: jsonb("files_json").$type<Array<{ id: string; name: string; sizeBytes?: number; mimeType?: string }>>(),
});

export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  clientId: text("client_id").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  notes: text("notes"),
  trusted: boolean("trusted").default(false).notNull(),
});

export const conversationFolders = pgTable(
  "conversation_folders",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    name: text("name").notNull(),
    icon: text("icon").default("Folder").notNull(),
    color: text("color").default("#d4af37").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("conv_folders_user_idx").on(table.userId, table.sortOrder)]
);

export const chatSessions = pgTable(
  "chat_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    title: text("title").notNull(),
    messagesJson: jsonb("messages_json").$type<Array<Record<string, unknown>>>().notNull(),
    pinned: boolean("pinned").default(false).notNull(),
    archived: boolean("archived").default(false).notNull(),
    folderId: text("folder_id"),
    projectId: text("project_id"),
    deletedAt: timestamp("deleted_at"),
    parentConversationId: text("parent_conversation_id"),
    branchedFromMessageId: text("branched_from_message_id"),
    branchLabel: text("branch_label"),
    memoryEnabled: boolean("memory_enabled").default(true).notNull(),
    includeProjectContext: boolean("include_project_context").default(true).notNull(),
    responseMode: text("response_mode").default("balanced").notNull(),
    messageCount: integer("message_count").default(0).notNull(),
    lastMessagePreview: text("last_message_preview"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("chat_sessions_user_updated_idx").on(table.userId, table.updatedAt),
    index("chat_sessions_user_deleted_idx").on(table.userId, table.deletedAt),
  ]
);

export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    conversationClientId: text("conversation_client_id").notNull(),
    clientId: text("client_id").notNull(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    parentMessageId: text("parent_message_id"),
    branchGroupId: text("branch_group_id"),
    providerUsed: text("provider_used"),
    modelUsed: text("model_used"),
    promptTokens: integer("prompt_tokens").default(0).notNull(),
    completionTokens: integer("completion_tokens").default(0).notNull(),
    latencyMs: integer("latency_ms").default(0).notNull(),
    feedback: text("feedback"),
    feedbackReason: text("feedback_reason"),
    feedbackComment: text("feedback_comment"),
    contextSourcesJson: jsonb("context_sources_json").$type<Record<string, unknown>>(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("conv_messages_user_conv_idx").on(table.userId, table.conversationClientId, table.sortOrder),
    index("conv_messages_user_client_idx").on(table.userId, table.clientId),
  ]
);

export const knowledgeCollections = pgTable(
  "knowledge_collections",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    color: text("color").default("#d4af37").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("knowledge_collections_user_idx").on(table.userId)]
);

export const knowledgeDocuments = pgTable(
  "knowledge_documents",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    collectionClientId: text("collection_client_id"),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").default(0).notNull(),
    storageKey: text("storage_key"),
    sha256: text("sha256"),
    category: text("category").default("general").notNull(),
    tagsJson: jsonb("tags_json").$type<string[]>(),
    contentText: text("content_text").default("").notNull(),
    previewText: text("preview_text").default("").notNull(),
    summaryShort: text("summary_short"),
    summaryDetailed: text("summary_detailed"),
    keyPointsJson: jsonb("key_points_json").$type<string[]>(),
    actionItemsJson: jsonb("action_items_json").$type<string[]>(),
    qaJson: jsonb("qa_json").$type<Array<{ q: string; a: string }>>(),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("knowledge_documents_user_idx").on(table.userId, table.collectionClientId),
    index("knowledge_documents_user_deleted_idx").on(table.userId, table.deletedAt),
  ]
);

export const reminders = pgTable(
  "reminders",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    title: text("title").notNull(),
    notes: text("notes").default("").notNull(),
    kind: text("kind").default("reminder").notNull(),
    dueAt: text("due_at").notNull(),
    timezone: text("timezone").default("UTC").notNull(),
    recurrence: text("recurrence").default("none").notNull(),
    priority: text("priority").default("medium").notNull(),
    completed: boolean("completed").default(false).notNull(),
    completedAt: timestamp("completed_at"),
    linkedModule: text("linked_module"),
    linkedRefId: text("linked_ref_id"),
    dedupeKey: text("dedupe_key"),
    lastNotifiedAt: timestamp("last_notified_at"),
    version: integer("version").default(1).notNull(),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("reminders_user_client_uidx").on(table.userId, table.clientId),
    index("reminders_user_due_idx").on(table.userId, table.completed, table.deletedAt),
  ]
);

export const mentorProgress = pgTable(
  "mentor_progress",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    track: text("track").notNull(),
    stateJson: jsonb("state_json").$type<Record<string, unknown>>().notNull(),
    weeklyMinutes: integer("weekly_minutes").default(0).notNull(),
    lastStudiedAt: timestamp("last_studied_at"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("mentor_progress_user_track_uidx").on(table.userId, table.track)]
);

export const backgroundJobs = pgTable(
  "background_jobs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    clientId: text("client_id").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    status: text("status").default("pending").notNull(),
    progress: integer("progress").default(0).notNull(),
    durationMs: integer("duration_ms").default(0).notNull(),
    detail: text("detail"),
    resultSummary: text("result_summary"),
    errorMessage: text("error_message"),
    retryPayloadJson: jsonb("retry_payload_json").$type<Record<string, unknown>>(),
    requiresConfirmation: boolean("requires_confirmation").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("background_jobs_user_idx").on(table.userId, table.createdAt)]
);

export const usageLogs = pgTable("usage_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  endpoint: text("endpoint").notNull(),
  promptTokens: integer("prompt_tokens").default(0).notNull(),
  completionTokens: integer("completion_tokens").default(0).notNull(),
  latencyMs: integer("latency_ms").default(0).notNull(),
  status: text("status").default("ok").notNull(),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  userEmail: text("user_email").notNull(),
  subject: text("subject").notNull(),
  category: text("category").default("general").notNull(),
  message: text("message").notNull(),
  screenshotMeta: text("screenshot_meta"),
  status: text("status").default("open").notNull(),
  adminReply: text("admin_reply"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  detail: text("detail").notNull(),
  ip: text("ip"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const featureFlags = pgTable("feature_flags", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  description: text("description").default("").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const systemAnnouncements = pgTable("system_announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  level: text("level").default("info").notNull(),
  active: boolean("active").default(true).notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const agentPairings = pgTable("agent_pairings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  deviceName: text("device_name").default("Linux Desktop").notNull(),
  platform: text("platform").default("linux").notNull(),
  status: text("status").default("pending").notNull(),
  lastSeenAt: timestamp("last_seen_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userVrmModels = pgTable("user_vrm_models", {
  id: serial("id").primaryKey(),
  clientId: text("client_id").notNull().unique(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  format: text("format").notNull(),
  vrmVersion: text("vrm_version").default("unknown").notNull(),
  storageKey: text("storage_key").notNull(),
  sha256: text("sha256").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  rigMetadataJson: jsonb("rig_metadata_json").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  secrets: one(userSecrets, {
    fields: [users.id],
    references: [userSecrets.userId],
  }),
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId],
  }),
  extendedData: one(userExtendedData, {
    fields: [users.id],
    references: [userExtendedData.userId],
  }),
  sessions: many(authSessions),
  memories: many(memories),
  projects: many(projects),
  contacts: many(contacts),
  chatSessions: many(chatSessions),
  usageLogs: many(usageLogs),
  supportTickets: many(supportTickets),
  auditLogs: many(auditLogs),
  agentPairings: many(agentPairings),
  vrmModels: many(userVrmModels),
}));

export const userProfilesRelations = relations(userProfiles, ({ one }) => ({
  user: one(users, {
    fields: [userProfiles.userId],
    references: [users.id],
  }),
}));

export const memoriesRelations = relations(memories, ({ one }) => ({
  user: one(users, {
    fields: [memories.userId],
    references: [users.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
}));

export const contactsRelations = relations(contacts, ({ one }) => ({
  user: one(users, {
    fields: [contacts.userId],
    references: [users.id],
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.id],
  }),
}));
