import path from "path";

export const MAX_WORKSPACE_PAYLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB

const ALLOWED_EXTENSIONS = new Set([
  ".txt", ".md", ".csv", ".tsv", ".json", ".xml", ".yaml", ".yml", ".log",
  ".pdf", ".docx", ".xlsx", ".pptx",
  ".png", ".jpg", ".jpeg", ".webp", ".gif",
  ".ts", ".tsx", ".js", ".jsx", ".py", ".sh", ".sql", ".html", ".css", ".rs", ".go", ".java", ".c", ".cpp",
]);

const ALLOWED_MIME_PREFIXES = [
  "text/",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/json",
  "application/xml",
  "application/csv",
  "application/octet-stream",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".dll", ".so", ".dylib", ".bat", ".cmd", ".ps1", ".msi", ".apk", ".scr", ".svg",
]);

export function redactSecretsInText(input: string): string {
  return String(input || "")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/gsk_[0-9A-Za-z_-]{16,}/g, "[REDACTED_API_KEY]")
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, "[REDACTED_API_KEY]")
    .replace(/ghp_[A-Za-z0-9]{20,}/g, "[REDACTED_TOKEN]")
    .replace(/xox[baprs]-[A-Za-z0-9-]{10,}/g, "[REDACTED_TOKEN]")
    .replace(/Bearer\s+[A-Za-z0-9._-]{16,}/gi, "Bearer [REDACTED]")
    .replace(/mayra_agent_[A-Za-z0-9_-]+/g, "[REDACTED_AGENT_TOKEN]")
    .replace(/(password|passwd|secret|api[_-]?key)\s*[:=]\s*["']?[^\s"',;]{6,}/gi, "$1=[REDACTED]");
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

export function safeString(v: unknown, maxLen: number, fallback = ""): string {
  if (typeof v !== "string") return fallback;
  return v.trim().slice(0, maxLen);
}

export function safeId(v: unknown, prefix: string): string {
  const raw = typeof v === "string" ? v.trim() : "";
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 100);
  return cleaned || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function safeStringArray(v: unknown, maxItems = 20, maxLen = 60): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((item) => (typeof item === "string" ? item.trim().slice(0, maxLen) : ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function validateTimezone(tz: unknown): string {
  const candidate = safeString(tz, 64, "UTC") || "UTC";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

export function validateUploadMetadata(name: unknown, mimeType: unknown, byteSize: number):
  | { ok: true; safeName: string; ext: string; mime: string }
  | { ok: false; status: number; error: string } {
  const rawName = String(name || "document.txt").replace(/[\u0000-\u001f\\]/g, "").trim();
  const baseName = path.basename(rawName).replace(/^\.+/, "").slice(0, 160);
  if (!baseName || baseName === "." || baseName === "..") {
    return { ok: false, status: 400, error: "Invalid filename." };
  }
  const ext = path.extname(baseName).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { ok: false, status: 400, error: `File extension "${ext}" is blocked for security.` };
  }
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, status: 400, error: `Unsupported file type "${ext}".` };
  }
  const mime = safeString(mimeType, 120, "application/octet-stream").toLowerCase();
  const mimeAllowed = ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
  if (!mimeAllowed) {
    return { ok: false, status: 400, error: `Unsupported MIME type "${mime}".` };
  }
  if (!Number.isFinite(byteSize) || byteSize < 0) {
    return { ok: false, status: 400, error: "Invalid file size." };
  }
  if (byteSize > MAX_UPLOAD_BYTES) {
    return { ok: false, status: 413, error: "File exceeds 12 MB maximum limit." };
  }
  return { ok: true, safeName: baseName, ext: ext || ".txt", mime };
}

export function resolveContainedFilePath(baseDir: string, relativeKey: string): string | null {
  if (!relativeKey || relativeKey.includes("\0") || relativeKey.includes("..")) return null;
  if (path.isAbsolute(relativeKey)) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativeKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null;
  return resolvedTarget;
}

export function validateWorkspacePayload(body: unknown):
  | { ok: true; payload: Record<string, unknown>; baseVersion?: number }
  | { ok: false; status: number; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: "Workspace payload must be a JSON object." };
  }
  const serialized = JSON.stringify(body);
  if (Buffer.byteLength(serialized, "utf8") > MAX_WORKSPACE_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: "Workspace payload exceeds maximum allowed size (8 MB)." };
  }

  const arrayKeys = [
    "permissions",
    "workflows",
    "runLogs",
    "shortcuts",
    "activities",
    "memories",
    "projects",
    "contacts",
    "folders",
    "sessions",
  ];
  for (const key of arrayKeys) {
    if (body[key] !== undefined && !Array.isArray(body[key])) {
      return { ok: false, status: 400, error: `Field "${key}" must be an array.` };
    }
  }

  const objKeys = ["profile", "studio", "settings", "myLife", "productivity", "learning", "vault"];
  for (const key of objKeys) {
    if (body[key] !== undefined && body[key] !== null && !isPlainObject(body[key])) {
      return { ok: false, status: 400, error: `Field "${key}" must be an object.` };
    }
  }

  let baseVersion: number | undefined;
  if (body.baseVersion !== undefined) {
    const num = Number(body.baseVersion);
    if (!Number.isFinite(num) || num < 0) {
      return { ok: false, status: 400, error: "baseVersion must be a non-negative integer." };
    }
    baseVersion = Math.floor(num);
  }

  // Strip server-owned secrets defensively
  const payload = { ...body };
  if (isPlainObject(payload.settings)) {
    const cleanSettings = { ...payload.settings };
    delete cleanSettings.__serverProviderVaultEnc;
    payload.settings = cleanSettings;
  }

  return { ok: true, payload, baseVersion };
}

export interface MemoryInput {
  id?: string;
  key: string;
  text: string;
  category?: string;
  source?: string;
  tags?: string[];
  pinned?: boolean;
  archived?: boolean;
  confidence?: number;
  ephemeral?: boolean;
}

export function validateMemoryInput(body: unknown, isPartial = false):
  | { ok: true; data: Partial<MemoryInput> }
  | { ok: false; status: number; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: "Memory payload must be an object." };
  }
  const textRaw = body.text !== undefined ? safeString(body.text, 4000) : undefined;
  if (!isPartial && !textRaw) {
    return { ok: false, status: 400, error: "Memory text is required." };
  }
  if (textRaw !== undefined && textRaw.length === 0) {
    return { ok: false, status: 400, error: "Memory text cannot be empty." };
  }

  const keyRaw = body.key !== undefined ? safeString(body.key, 120) : undefined;
  const category = body.category !== undefined ? safeString(body.category, 60, "Personal") : undefined;
  const source = body.source !== undefined ? safeString(body.source, 80, "manual") : undefined;
  const tags = body.tags !== undefined ? safeStringArray(body.tags, 12, 40) : undefined;
  const confidence =
    body.confidence !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(body.confidence) || 90)))
      : undefined;

  return {
    ok: true,
    data: {
      ...(body.id !== undefined ? { id: safeId(body.id, "mem") } : {}),
      ...(keyRaw !== undefined ? { key: keyRaw } : !isPartial ? { key: (textRaw || "").slice(0, 60) } : {}),
      ...(textRaw !== undefined ? { text: redactSecretsInText(textRaw) } : {}),
      ...(category !== undefined ? { category: category || "Personal" } : !isPartial ? { category: "Personal" } : {}),
      ...(source !== undefined ? { source: source || "manual" } : !isPartial ? { source: "manual" } : {}),
      ...(tags !== undefined ? { tags } : !isPartial ? { tags: [] } : {}),
      ...(body.pinned !== undefined ? { pinned: Boolean(body.pinned) } : {}),
      ...(body.archived !== undefined ? { archived: Boolean(body.archived) } : {}),
      ...(confidence !== undefined ? { confidence } : !isPartial ? { confidence: 90 } : {}),
      ...(body.ephemeral !== undefined ? { ephemeral: Boolean(body.ephemeral) } : {}),
    },
  };
}

export const VALID_RECURRENCES = new Set(["none", "daily", "weekdays", "weekends", "weekly", "monthly"]);
export const VALID_PRIORITIES = new Set(["low", "medium", "high"]);
export const VALID_REMINDER_KINDS = new Set(["reminder", "task", "routine", "study"]);

export interface ReminderInput {
  id?: string;
  title?: string;
  notes?: string;
  kind?: string;
  dueAt?: string;
  timezone?: string;
  recurrence?: string;
  priority?: string;
  completed?: boolean;
  linkedModule?: string | null;
  linkedRefId?: string | null;
  dedupeKey?: string | null;
}

export function validateReminderInput(body: unknown, isPartial = false):
  | { ok: true; data: ReminderInput }
  | { ok: false; status: number; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: "Reminder payload must be an object." };
  }
  const title = body.title !== undefined ? safeString(body.title, 200) : undefined;
  if (!isPartial && !title) {
    return { ok: false, status: 400, error: "Reminder title is required." };
  }
  if (title !== undefined && title.length === 0) {
    return { ok: false, status: 400, error: "Reminder title cannot be empty." };
  }
  const dueAtRaw = body.dueAt !== undefined ? safeString(body.dueAt, 64) : undefined;
  if (!isPartial && !dueAtRaw) {
    return { ok: false, status: 400, error: "dueAt ISO timestamp is required." };
  }
  if (dueAtRaw !== undefined && Number.isNaN(Date.parse(dueAtRaw))) {
    return { ok: false, status: 400, error: "dueAt must be a valid date/time string." };
  }
  const recurrence = body.recurrence !== undefined ? safeString(body.recurrence, 24, "none").toLowerCase() : undefined;
  if (recurrence !== undefined && !VALID_RECURRENCES.has(recurrence)) {
    return { ok: false, status: 400, error: `Invalid recurrence "${recurrence}".` };
  }
  const priority = body.priority !== undefined ? safeString(body.priority, 16, "medium").toLowerCase() : undefined;
  if (priority !== undefined && !VALID_PRIORITIES.has(priority)) {
    return { ok: false, status: 400, error: `Invalid priority "${priority}".` };
  }
  const kind = body.kind !== undefined ? safeString(body.kind, 24, "reminder").toLowerCase() : undefined;
  if (kind !== undefined && !VALID_REMINDER_KINDS.has(kind)) {
    return { ok: false, status: 400, error: `Invalid kind "${kind}".` };
  }

  return {
    ok: true,
    data: {
      ...(body.id !== undefined ? { id: safeId(body.id, "rem") } : {}),
      ...(title !== undefined ? { title } : {}),
      ...(body.notes !== undefined ? { notes: safeString(body.notes, 2000) } : !isPartial ? { notes: "" } : {}),
      ...(kind !== undefined ? { kind } : !isPartial ? { kind: "reminder" } : {}),
      ...(dueAtRaw !== undefined ? { dueAt: new Date(dueAtRaw).toISOString() } : {}),
      ...(body.timezone !== undefined ? { timezone: validateTimezone(body.timezone) } : !isPartial ? { timezone: "UTC" } : {}),
      ...(recurrence !== undefined ? { recurrence } : !isPartial ? { recurrence: "none" } : {}),
      ...(priority !== undefined ? { priority } : !isPartial ? { priority: "medium" } : {}),
      ...(body.completed !== undefined ? { completed: Boolean(body.completed) } : {}),
      ...(body.linkedModule !== undefined
        ? { linkedModule: body.linkedModule ? safeString(body.linkedModule, 40) : null }
        : {}),
      ...(body.linkedRefId !== undefined
        ? { linkedRefId: body.linkedRefId ? safeString(body.linkedRefId, 120) : null }
        : {}),
      ...(body.dedupeKey !== undefined
        ? { dedupeKey: body.dedupeKey ? safeString(body.dedupeKey, 160) : null }
        : {}),
    },
  };
}
