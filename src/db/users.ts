import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./index.ts";
import {
  chatSessions,
  contacts,
  conversationFolders,
  memories,
  projects,
  userExtendedData,
  userProfiles,
  userSettings,
  users,
} from "./schema.ts";

export interface WorkspaceMemoryItem {
  id: string;
  key: string;
  text: string;
  category: string;
  source: string;
  createdAt: string;
  updatedAt?: string;
  tags?: string[];
  pinned?: boolean;
  archived?: boolean;
  confidence?: number;
  ephemeral?: boolean;
}

export interface WorkspacePayload {
  version?: number;
  updatedAt?: string;
  baseVersion?: number;
  initialized?: boolean;
  profile?: Record<string, unknown>;
  studio?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  permissions?: Array<Record<string, unknown>>;
  myLife?: Record<string, unknown>;
  productivity?: Record<string, unknown>;
  learning?: Record<string, unknown>;
  workflows?: Array<Record<string, unknown>>;
  runLogs?: Array<Record<string, unknown>>;
  shortcuts?: Array<Record<string, unknown>>;
  activities?: Array<Record<string, unknown>>;
  vault?: Record<string, unknown>;
  memories?: WorkspaceMemoryItem[];
  projects?: Array<{
    id: string;
    title: string;
    description: string;
    stack: string;
    status: string;
    instructions?: string;
    memoryNotes?: string;
    files?: Array<{ id: string; name: string; sizeBytes?: number; mimeType?: string }>;
  }>;
  contacts?: Array<{
    id: string;
    name: string;
    phone: string;
    notes?: string;
    trusted?: boolean;
  }>;
  folders?: Array<{
    id: string;
    name: string;
    icon: string;
    color: string;
    sortOrder: number;
  }>;
  sessions?: Array<{
    id: string;
    title: string;
    messages: Array<Record<string, unknown>>;
    pinned: boolean;
    updatedAt: string;
    archived?: boolean;
    folderId?: string | null;
    projectId?: string | null;
    deletedAt?: string | null;
    parentConversationId?: string | null;
    branchedFromMessageId?: string | null;
    branchLabel?: string | null;
    memoryEnabled?: boolean;
    includeProjectContext?: boolean;
    responseMode?: string;
    messageCount?: number;
    lastMessagePreview?: string;
  }>;
}

export type SaveWorkspaceResult =
  | {
      ok: true;
      version: number;
      updatedAt: string;
      deduplicatedMemories: number;
    }
  | {
      ok: false;
      conflict: true;
      currentVersion: number;
      updatedAt: string;
      serverWorkspace: WorkspacePayload;
    };

export function normalizeMemoryKey(key: string, text = ""): string {
  const base = (key || text.slice(0, 60)).toLowerCase().trim();
  return base
    .replace(/[^a-z0-9\u0900-\u097f\u3040-\u30ff\u4e00-\u9faf]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80) || "saved_fact";
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string,
  emailVerified = true
) {
  try {
    const cleanEmail = email.trim().toLowerCase();

    // First look up by uid or email so Google login & local account share cleanly
    const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (byUid[0]) {
      const updated = await db
        .update(users)
        .set({
          email: cleanEmail,
          displayName: displayName || byUid[0].displayName,
          photoUrl: photoUrl || byUid[0].photoUrl,
          emailVerified: byUid[0].emailVerified || emailVerified,
          role: byUid[0].role,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, byUid[0].id))
        .returning();
      return updated[0];
    }

    const byEmail = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);
    if (byEmail[0]) {
      const updated = await db
        .update(users)
        .set({
          displayName: displayName || byEmail[0].displayName,
          photoUrl: photoUrl || byEmail[0].photoUrl,
          emailVerified: byEmail[0].emailVerified || emailVerified,
          role: byEmail[0].role,
          lastLoginAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: displayName || null,
        photoUrl: photoUrl || null,
        role: "user",
        emailVerified,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Database operation failed. Please try again later.", { cause: error });
  }
}

export async function getUserWorkspace(userId: number): Promise<WorkspacePayload> {
  try {
    const [
      profileRow,
      settingsRow,
      extendedRow,
      memoryRows,
      projectRows,
      contactRows,
      folderRows,
      sessionRows,
    ] = await Promise.all([
      db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1),
      db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
      db.select().from(userExtendedData).where(eq(userExtendedData.userId, userId)).limit(1),
      db
        .select()
        .from(memories)
        .where(and(eq(memories.userId, userId), isNull(memories.deletedAt), eq(memories.ephemeral, false))),
      db.select().from(projects).where(eq(projects.userId, userId)),
      db.select().from(contacts).where(eq(contacts.userId, userId)),
      db.select().from(conversationFolders).where(eq(conversationFolders.userId, userId)),
      db.select().from(chatSessions).where(eq(chatSessions.userId, userId)),
    ]);

    const rawSettings = settingsRow[0]?.settingsJson || undefined;
    const sanitizedSettings = rawSettings ? { ...rawSettings } : undefined;
    if (sanitizedSettings) {
      delete sanitizedSettings.__serverProviderVaultEnc;
    }

    const ext = extendedRow[0];
    const hasAnyRow = Boolean(
      profileRow[0] ||
        settingsRow[0] ||
        ext ||
        memoryRows.length > 0 ||
        projectRows.length > 0 ||
        contactRows.length > 0 ||
        folderRows.length > 0 ||
        sessionRows.length > 0
    );

    return {
      version: ext?.workspaceVersion ?? 1,
      updatedAt: (ext?.syncUpdatedAt || ext?.updatedAt || new Date()).toISOString(),
      initialized: hasAnyRow,
      profile: profileRow[0]?.profileJson || undefined,
      studio: profileRow[0]?.studioJson || undefined,
      settings: sanitizedSettings,
      permissions: settingsRow[0]?.permissionsJson || undefined,
      myLife: ext?.myLifeJson || undefined,
      productivity: ext?.productivityJson || undefined,
      learning: ext?.learningJson || undefined,
      workflows: ext?.workflowsJson !== null && ext?.workflowsJson !== undefined ? ext.workflowsJson : undefined,
      runLogs: ext?.runLogsJson !== null && ext?.runLogsJson !== undefined ? ext.runLogsJson : undefined,
      shortcuts: ext?.shortcutsJson !== null && ext?.shortcutsJson !== undefined ? ext.shortcutsJson : undefined,
      activities: ext?.activitiesJson !== null && ext?.activitiesJson !== undefined ? ext.activitiesJson : undefined,
      vault: ext?.vaultJson || undefined,
      memories: memoryRows.map((m) => ({
        id: m.clientId,
        key: m.key,
        text: m.text,
        category: m.category,
        source: m.source,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt ? m.updatedAt.toISOString() : undefined,
        tags: Array.isArray(m.tagsJson) ? m.tagsJson : [],
        pinned: Boolean(m.pinned),
        archived: Boolean(m.archived),
        confidence: typeof m.confidence === "number" ? m.confidence : 90,
        ephemeral: Boolean(m.ephemeral),
      })),
      projects: projectRows.map((p) => ({
        id: p.clientId,
        title: p.title,
        description: p.description,
        stack: p.stack,
        status: p.status,
        instructions: p.instructions || undefined,
        memoryNotes: p.memoryNotes || undefined,
        files: p.filesJson || undefined,
      })),
      contacts: contactRows.map((c) => ({
        id: c.clientId,
        name: c.name,
        phone: c.phone,
        notes: c.notes || undefined,
        trusted: c.trusted,
      })),
      folders: folderRows.map((f) => ({
        id: f.clientId,
        name: f.name,
        icon: f.icon,
        color: f.color,
        sortOrder: f.sortOrder,
      })),
      sessions: sessionRows.map((s) => ({
        id: s.clientId,
        title: s.title,
        messages: s.messagesJson || [],
        pinned: s.pinned,
        updatedAt: s.updatedAt,
        archived: s.archived,
        folderId: s.folderId,
        projectId: s.projectId,
        deletedAt: s.deletedAt ? s.deletedAt.toISOString() : null,
        parentConversationId: s.parentConversationId,
        branchedFromMessageId: s.branchedFromMessageId,
        branchLabel: s.branchLabel,
        memoryEnabled: s.memoryEnabled,
        includeProjectContext: s.includeProjectContext,
        responseMode: s.responseMode,
        messageCount: s.messageCount || (Array.isArray(s.messagesJson) ? s.messagesJson.length : 0),
        lastMessagePreview: s.lastMessagePreview || undefined,
      })),
    };
  } catch (error) {
    console.error("Database workspace fetch failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function saveUserWorkspace(
  userId: number,
  payload: WorkspacePayload,
  options: { baseVersion?: number } = {}
): Promise<SaveWorkspaceResult> {
  try {
    const requestedBase =
      typeof options.baseVersion === "number" && Number.isFinite(options.baseVersion)
        ? Math.floor(options.baseVersion)
        : typeof payload.baseVersion === "number" && Number.isFinite(payload.baseVersion)
          ? Math.floor(payload.baseVersion)
          : undefined;

    let conflictInfo: { currentVersion: number; updatedAt: string } | null = null;
    let nextVersion = 1;
    let nextUpdatedAt = new Date();
    let deduplicatedMemories = 0;

    await db.transaction(async (tx) => {
      const existingExtRows = await tx
        .select()
        .from(userExtendedData)
        .where(eq(userExtendedData.userId, userId))
        .limit(1);
      const prevExt = existingExtRows[0];
      const currentVersion = prevExt?.workspaceVersion ?? 1;

      if (requestedBase !== undefined && prevExt && requestedBase < currentVersion) {
        conflictInfo = {
          currentVersion,
          updatedAt: (prevExt.syncUpdatedAt || prevExt.updatedAt || new Date()).toISOString(),
        };
        return;
      }

      nextVersion = prevExt ? currentVersion + 1 : 1;
      nextUpdatedAt = new Date();

      if (payload.profile || payload.studio) {
        const existingProfile = await tx
          .select()
          .from(userProfiles)
          .where(eq(userProfiles.userId, userId))
          .limit(1);
        const nextProfile = payload.profile || existingProfile[0]?.profileJson || {};
        const nextStudio = payload.studio !== undefined ? payload.studio : existingProfile[0]?.studioJson || null;
        await tx
          .insert(userProfiles)
          .values({
            userId,
            profileJson: nextProfile,
            studioJson: nextStudio,
            updatedAt: nextUpdatedAt,
          })
          .onConflictDoUpdate({
            target: userProfiles.userId,
            set: {
              profileJson: nextProfile,
              studioJson: nextStudio,
              updatedAt: nextUpdatedAt,
            },
          });
      }

      if (payload.settings || payload.permissions) {
        const existingSettings = await tx
          .select()
          .from(userSettings)
          .where(eq(userSettings.userId, userId))
          .limit(1);
        const prevSettings = existingSettings[0]?.settingsJson || {};
        const incomingClean = payload.settings ? { ...payload.settings } : undefined;
        if (incomingClean) {
          delete incomingClean.__serverProviderVaultEnc;
        }
        const nextSettings = incomingClean
          ? {
              ...incomingClean,
              ...(prevSettings.__serverProviderVaultEnc !== undefined
                ? { __serverProviderVaultEnc: prevSettings.__serverProviderVaultEnc }
                : {}),
              ...(prevSettings.allowedDirectories !== undefined && incomingClean.allowedDirectories === undefined
                ? { allowedDirectories: prevSettings.allowedDirectories }
                : {}),
            }
          : prevSettings;
        const nextPerms =
          payload.permissions !== undefined
            ? payload.permissions
            : existingSettings[0]?.permissionsJson || null;
        await tx
          .insert(userSettings)
          .values({
            userId,
            settingsJson: nextSettings,
            permissionsJson: nextPerms,
            updatedAt: nextUpdatedAt,
          })
          .onConflictDoUpdate({
            target: userSettings.userId,
            set: {
              settingsJson: nextSettings,
              permissionsJson: nextPerms,
              updatedAt: nextUpdatedAt,
            },
          });
      }

      // Always upsert userExtendedData to advance workspaceVersion & preserve intentional empty arrays
      const nextExt = {
        myLifeJson: payload.myLife !== undefined ? payload.myLife : prevExt?.myLifeJson ?? null,
        productivityJson:
          payload.productivity !== undefined ? payload.productivity : prevExt?.productivityJson ?? null,
        learningJson: payload.learning !== undefined ? payload.learning : prevExt?.learningJson ?? null,
        workflowsJson: payload.workflows !== undefined ? payload.workflows : prevExt?.workflowsJson ?? null,
        runLogsJson: payload.runLogs !== undefined ? payload.runLogs : prevExt?.runLogsJson ?? null,
        shortcutsJson: payload.shortcuts !== undefined ? payload.shortcuts : prevExt?.shortcutsJson ?? null,
        activitiesJson: payload.activities !== undefined ? payload.activities : prevExt?.activitiesJson ?? null,
        vaultJson: payload.vault !== undefined ? payload.vault : prevExt?.vaultJson ?? null,
        workspaceVersion: nextVersion,
        syncUpdatedAt: nextUpdatedAt,
        updatedAt: nextUpdatedAt,
      };
      await tx
        .insert(userExtendedData)
        .values({
          userId,
          ...nextExt,
        })
        .onConflictDoUpdate({
          target: userExtendedData.userId,
          set: nextExt,
        });

      // Deduplicated memory sync with soft-delete for removed items (never drops unrelated ephemeral rows)
      if (Array.isArray(payload.memories)) {
        const existingMemRows = await tx
          .select()
          .from(memories)
          .where(and(eq(memories.userId, userId), eq(memories.ephemeral, false)));

        const byClientId = new Map<string, (typeof existingMemRows)[number]>();
        const byNormKey = new Map<string, (typeof existingMemRows)[number]>();
        for (const row of existingMemRows) {
          byClientId.set(row.clientId, row);
          const nk = row.normalizedKey || normalizeMemoryKey(row.key, row.text);
          if (!row.deletedAt && !byNormKey.has(nk)) {
            byNormKey.set(nk, row);
          }
        }

        const keptIds = new Set<number>();
        const seenNormKeys = new Set<string>();

        for (const m of payload.memories.slice(0, 300)) {
          const clientId = String(m.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 120);
          const key = String(m.key || "saved_fact").slice(0, 120);
          const text = String(m.text || "").trim().slice(0, 4000);
          if (!text) continue;
          const normKey = normalizeMemoryKey(key, text);
          const category = String(m.category || "Personal").slice(0, 60);
          const source = String(m.source || "manual").slice(0, 80);
          const createdAt = String(m.createdAt || nextUpdatedAt.toISOString().slice(0, 10)).slice(0, 40);
          const tags = Array.isArray(m.tags) ? m.tags.map((t) => String(t).slice(0, 40)).slice(0, 12) : [];
          const pinned = Boolean(m.pinned);
          const archived = Boolean(m.archived);
          const confidence =
            typeof m.confidence === "number" && Number.isFinite(m.confidence)
              ? Math.max(0, Math.min(100, Math.round(m.confidence)))
              : 90;

          if (seenNormKeys.has(normKey) && !byClientId.has(clientId)) {
            deduplicatedMemories += 1;
            continue;
          }
          seenNormKeys.add(normKey);

          const existing = byClientId.get(clientId) || byNormKey.get(normKey);
          if (existing) {
            if (!byClientId.has(clientId)) deduplicatedMemories += 1;
            keptIds.add(existing.id);
            await tx
              .update(memories)
              .set({
                clientId,
                key,
                normalizedKey: normKey,
                text,
                category,
                source,
                tagsJson: tags,
                pinned,
                archived,
                confidence,
                ephemeral: Boolean(m.ephemeral),
                deletedAt: null,
                updatedAt: nextUpdatedAt,
              })
              .where(eq(memories.id, existing.id));
          } else {
            const [inserted] = await tx
              .insert(memories)
              .values({
                userId,
                clientId,
                key,
                normalizedKey: normKey,
                text,
                category,
                source,
                tagsJson: tags,
                pinned,
                archived,
                confidence,
                ephemeral: Boolean(m.ephemeral),
                deletedAt: null,
                createdAt,
                updatedAt: nextUpdatedAt,
              })
              .returning({ id: memories.id });
            if (inserted) keptIds.add(inserted.id);
          }
        }

        // Soft-delete any active durable memories intentionally removed from the synced array
        for (const row of existingMemRows) {
          if (!keptIds.has(row.id) && !row.deletedAt) {
            await tx
              .update(memories)
              .set({ deletedAt: nextUpdatedAt, updatedAt: nextUpdatedAt })
              .where(eq(memories.id, row.id));
          }
        }
      }

      if (Array.isArray(payload.projects)) {
        await tx.delete(projects).where(eq(projects.userId, userId));
        if (payload.projects.length > 0) {
          await tx.insert(projects).values(
            payload.projects.slice(0, 200).map((p) => ({
              userId,
              clientId: String(p.id || `proj-${Date.now()}`),
              title: String(p.title || "Untitled").slice(0, 160),
              description: String(p.description || "").slice(0, 4000),
              stack: String(p.stack || "").slice(0, 200),
              status: String(p.status || "Active").slice(0, 40),
              instructions: p.instructions ? String(p.instructions).slice(0, 8000) : null,
              memoryNotes: p.memoryNotes ? String(p.memoryNotes).slice(0, 8000) : null,
              filesJson: Array.isArray(p.files) ? p.files : null,
            }))
          );
        }
      }

      if (Array.isArray(payload.contacts)) {
        await tx.delete(contacts).where(eq(contacts.userId, userId));
        if (payload.contacts.length > 0) {
          await tx.insert(contacts).values(
            payload.contacts.slice(0, 200).map((c) => ({
              userId,
              clientId: String(c.id || `c-${Date.now()}`),
              name: String(c.name || "Contact").slice(0, 120),
              phone: String(c.phone || "").slice(0, 40),
              notes: c.notes ? String(c.notes).slice(0, 1000) : null,
              trusted: Boolean(c.trusted),
            }))
          );
        }
      }

      if (Array.isArray(payload.folders)) {
        await tx.delete(conversationFolders).where(eq(conversationFolders.userId, userId));
        if (payload.folders.length > 0) {
          await tx.insert(conversationFolders).values(
            payload.folders.slice(0, 50).map((f, idx) => ({
              userId,
              clientId: String(f.id || `folder-${Date.now()}-${idx}`),
              name: String(f.name || "Folder").slice(0, 60),
              icon: String(f.icon || "Folder").slice(0, 40),
              color: String(f.color || "#d4af37").slice(0, 30),
              sortOrder: typeof f.sortOrder === "number" ? f.sortOrder : idx,
              updatedAt: nextUpdatedAt,
            }))
          );
        }
      }

      if (Array.isArray(payload.sessions)) {
        await tx.delete(chatSessions).where(eq(chatSessions.userId, userId));
        if (payload.sessions.length > 0) {
          await tx.insert(chatSessions).values(
            payload.sessions.slice(0, 200).map((s) => {
              const msgs = Array.isArray(s.messages) ? s.messages : [];
              const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
              const preview =
                typeof s.lastMessagePreview === "string"
                  ? s.lastMessagePreview.slice(0, 200)
                  : lastMsg && typeof lastMsg.content === "string"
                    ? String(lastMsg.content).slice(0, 140)
                    : "";
              return {
                userId,
                clientId: String(s.id || `session-${Date.now()}`),
                title: String(s.title || "Conversation").slice(0, 200),
                messagesJson: msgs,
                pinned: Boolean(s.pinned),
                archived: Boolean(s.archived),
                folderId: s.folderId ? String(s.folderId) : null,
                projectId: s.projectId ? String(s.projectId) : null,
                deletedAt: s.deletedAt ? new Date(String(s.deletedAt)) : null,
                parentConversationId: s.parentConversationId ? String(s.parentConversationId) : null,
                branchedFromMessageId: s.branchedFromMessageId ? String(s.branchedFromMessageId) : null,
                branchLabel: s.branchLabel ? String(s.branchLabel) : null,
                memoryEnabled: s.memoryEnabled !== false,
                includeProjectContext: s.includeProjectContext !== false,
                responseMode: String(s.responseMode || "balanced").slice(0, 40),
                messageCount: msgs.length,
                lastMessagePreview: preview,
                updatedAt: String(s.updatedAt || nextUpdatedAt.toISOString()),
              };
            })
          );
        }
      }
    });

    if (conflictInfo) {
      const serverWorkspace = await getUserWorkspace(userId);
      return {
        ok: false,
        conflict: true,
        currentVersion: (conflictInfo as { currentVersion: number; updatedAt: string }).currentVersion,
        updatedAt: (conflictInfo as { currentVersion: number; updatedAt: string }).updatedAt,
        serverWorkspace,
      };
    }

    return {
      ok: true,
      version: nextVersion,
      updatedAt: nextUpdatedAt.toISOString(),
      deduplicatedMemories,
    };
  } catch (error) {
    console.error("Database workspace save failed:", error);
    throw new Error("Database save failed. Please try again later.", { cause: error });
  }
}
