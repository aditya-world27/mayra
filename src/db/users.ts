import { eq, sql } from "drizzle-orm";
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
import { BOOTSTRAP_ADMIN_EMAIL } from "../../server/security.ts";

export interface WorkspacePayload {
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
  memories?: Array<{
    id: string;
    key: string;
    text: string;
    category: string;
    source: string;
    createdAt: string;
  }>;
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

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string,
  emailVerified = true
) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const isAdminEmail = cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const adminCheck = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, "admin"));
    const hasAdmin = Number(adminCheck[0]?.count || 0) > 0;
    const defaultRole = isAdminEmail || !hasAdmin ? "admin" : "user";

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
          role: isAdminEmail ? "admin" : byUid[0].role,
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
          role: isAdminEmail ? "admin" : byEmail[0].role,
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
        role: defaultRole,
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
      db.select().from(memories).where(eq(memories.userId, userId)),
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

    return {
      profile: profileRow[0]?.profileJson || undefined,
      studio: profileRow[0]?.studioJson || undefined,
      settings: sanitizedSettings,
      permissions: settingsRow[0]?.permissionsJson || undefined,
      myLife: extendedRow[0]?.myLifeJson || undefined,
      productivity: extendedRow[0]?.productivityJson || undefined,
      learning: extendedRow[0]?.learningJson || undefined,
      workflows: extendedRow[0]?.workflowsJson || undefined,
      runLogs: extendedRow[0]?.runLogsJson || undefined,
      shortcuts: extendedRow[0]?.shortcutsJson || undefined,
      activities: extendedRow[0]?.activitiesJson || undefined,
      vault: extendedRow[0]?.vaultJson || undefined,
      memories: memoryRows.map((m) => ({
        id: m.clientId,
        key: m.key,
        text: m.text,
        category: m.category,
        source: m.source,
        createdAt: m.createdAt,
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

export async function saveUserWorkspace(userId: number, payload: WorkspacePayload) {
  try {
    await db.transaction(async (tx) => {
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
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userProfiles.userId,
            set: {
              profileJson: nextProfile,
              studioJson: nextStudio,
              updatedAt: new Date(),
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
        const nextSettings = payload.settings
          ? {
              ...payload.settings,
              ...(prevSettings.__serverProviderVaultEnc !== undefined
                ? { __serverProviderVaultEnc: prevSettings.__serverProviderVaultEnc }
                : {}),
              ...(prevSettings.allowedDirectories !== undefined && payload.settings.allowedDirectories === undefined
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
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userSettings.userId,
            set: {
              settingsJson: nextSettings,
              permissionsJson: nextPerms,
              updatedAt: new Date(),
            },
          });
      }

      const hasExtended =
        payload.myLife !== undefined ||
        payload.productivity !== undefined ||
        payload.learning !== undefined ||
        payload.workflows !== undefined ||
        payload.runLogs !== undefined ||
        payload.shortcuts !== undefined ||
        payload.activities !== undefined ||
        payload.vault !== undefined;

      if (hasExtended) {
        const existingExt = await tx
          .select()
          .from(userExtendedData)
          .where(eq(userExtendedData.userId, userId))
          .limit(1);
        const prev = existingExt[0];
        const nextExt = {
          myLifeJson: payload.myLife !== undefined ? payload.myLife : prev?.myLifeJson || null,
          productivityJson:
            payload.productivity !== undefined ? payload.productivity : prev?.productivityJson || null,
          learningJson: payload.learning !== undefined ? payload.learning : prev?.learningJson || null,
          workflowsJson: payload.workflows !== undefined ? payload.workflows : prev?.workflowsJson || null,
          runLogsJson: payload.runLogs !== undefined ? payload.runLogs : prev?.runLogsJson || null,
          shortcutsJson: payload.shortcuts !== undefined ? payload.shortcuts : prev?.shortcutsJson || null,
          activitiesJson: payload.activities !== undefined ? payload.activities : prev?.activitiesJson || null,
          vaultJson: payload.vault !== undefined ? payload.vault : prev?.vaultJson || null,
        };
        await tx
          .insert(userExtendedData)
          .values({
            userId,
            ...nextExt,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: userExtendedData.userId,
            set: {
              ...nextExt,
              updatedAt: new Date(),
            },
          });
      }

      if (Array.isArray(payload.memories)) {
        await tx.delete(memories).where(eq(memories.userId, userId));
        if (payload.memories.length > 0) {
          await tx.insert(memories).values(
            payload.memories.slice(0, 300).map((m) => ({
              userId,
              clientId: String(m.id || `mem-${Date.now()}`),
              key: String(m.key || "saved_fact"),
              text: String(m.text || ""),
              category: String(m.category || "Personal"),
              source: String(m.source || "manual"),
              createdAt: String(m.createdAt || new Date().toISOString().slice(0, 10)),
            }))
          );
        }
      }

      if (Array.isArray(payload.projects)) {
        await tx.delete(projects).where(eq(projects.userId, userId));
        if (payload.projects.length > 0) {
          await tx.insert(projects).values(
            payload.projects.slice(0, 200).map((p) => ({
              userId,
              clientId: String(p.id || `proj-${Date.now()}`),
              title: String(p.title || "Untitled"),
              description: String(p.description || ""),
              stack: String(p.stack || ""),
              status: String(p.status || "Active"),
              instructions: p.instructions ? String(p.instructions) : null,
              memoryNotes: p.memoryNotes ? String(p.memoryNotes) : null,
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
              name: String(c.name || "Contact"),
              phone: String(c.phone || ""),
              notes: c.notes ? String(c.notes) : null,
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
              updatedAt: new Date(),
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
                  ? s.lastMessagePreview
                  : lastMsg && typeof lastMsg.content === "string"
                    ? String(lastMsg.content).slice(0, 140)
                    : "";
              return {
                userId,
                clientId: String(s.id || `session-${Date.now()}`),
                title: String(s.title || "Conversation"),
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
                responseMode: String(s.responseMode || "balanced"),
                messageCount: msgs.length,
                lastMessagePreview: preview,
                updatedAt: String(s.updatedAt || new Date().toISOString()),
              };
            })
          );
        }
      }
    });
  } catch (error) {
    console.error("Database workspace save failed:", error);
    throw new Error("Database save failed. Please try again later.", { cause: error });
  }
}
