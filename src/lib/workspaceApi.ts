import { PageId } from "../types/mayra";
import { isWorkspaceEmergencyStopped } from "./workspaceAuth";

export class WorkspaceApiError extends Error {
  status: number;
  isUnauthorized: boolean;
  isInsufficientScope: boolean;
  isQuotaExceeded: boolean;
  isEmergencyStopped: boolean;

  constructor(
    message: string,
    status: number,
    opts?: {
      isInsufficientScope?: boolean;
      isQuotaExceeded?: boolean;
      isEmergencyStopped?: boolean;
    }
  ) {
    super(message);
    this.name = "WorkspaceApiError";
    this.status = status;
    this.isUnauthorized = status === 401;
    this.isInsufficientScope = Boolean(opts?.isInsufficientScope);
    this.isQuotaExceeded = Boolean(opts?.isQuotaExceeded);
    this.isEmergencyStopped = Boolean(opts?.isEmergencyStopped);
  }
}

export type WorkspaceActivityLogger = (entry: {
  kind: "chat" | "file" | "command" | "automation" | "system";
  title: string;
  detail: string;
  status: "ok" | "error" | "restricted";
  targetPage?: PageId;
}) => void;

let workspaceActivityLogger: WorkspaceActivityLogger | null = null;

export function registerWorkspaceActivityLogger(
  logger: WorkspaceActivityLogger | null
): void {
  workspaceActivityLogger = logger;
}

export function logWorkspaceActivity(
  title: string,
  detail: string,
  status: "ok" | "error" | "restricted" = "ok",
  targetPage: PageId = "integrations",
  kind: "chat" | "file" | "command" | "automation" | "system" = "system"
): void {
  try {
    workspaceActivityLogger?.({ kind, title, detail, status, targetPage });
  } catch {
    // Ignore subscriber errors
  }
}

async function wsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  if (isWorkspaceEmergencyStopped()) {
    throw new WorkspaceApiError(
      "Google Workspace actions are paused because Emergency Stop is active.",
      423,
      { isEmergencyStopped: true }
    );
  }
  if (!accessToken) {
    throw new WorkspaceApiError("Google Workspace sign-in required.", 401);
  }
  const headers = new Headers(init?.headers || {});
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (init?.body && !(init.body instanceof FormData) && !(init.body instanceof Blob) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { raw: text };
    }
  }

  if (!res.ok) {
    const errObj = json.error as
      | { message?: string; status?: string; errors?: Array<{ reason?: string }> }
      | string
      | undefined;
    const rawMsg =
      (typeof errObj === "object" && errObj?.message) ||
      (typeof errObj === "string" ? errObj : "") ||
      `Google API error (HTTP ${res.status})`;
    const reasons =
      typeof errObj === "object" && Array.isArray(errObj?.errors)
        ? errObj.errors.map((e) => (e.reason || "").toLowerCase())
        : [];
    const lower = rawMsg.toLowerCase();

    const isQuotaExceeded =
      res.status === 429 ||
      reasons.some((r) =>
        ["ratelimitexceeded", "userratelimitexceeded", "quotaexceeded", "dailylimitexceeded"].includes(r)
      ) ||
      lower.includes("quota") ||
      lower.includes("rate limit");

    const isInsufficientScope =
      res.status === 403 &&
      (reasons.some((r) => ["insufficientpermissions", "insufficientfilepermissions"].includes(r)) ||
        lower.includes("insufficient") ||
        lower.includes("permission") ||
        lower.includes("scope"));

    const friendlyMsg = isQuotaExceeded
      ? `Google API rate/quota limit reached. Please wait a moment and retry. (${rawMsg})`
      : isInsufficientScope
        ? `Additional Google permission is needed for this action. (${rawMsg})`
        : rawMsg;

    throw new WorkspaceApiError(friendlyMsg, res.status, {
      isInsufficientScope,
      isQuotaExceeded,
    });
  }

  return json as T;
}

// ==========================================
// 1. GMAIL API
// ==========================================

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  unread: boolean;
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  key: string
): string {
  const hit = headers?.find((h) => (h.name || "").toLowerCase() === key.toLowerCase());
  return hit?.value || "";
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return "";
  const norm = data.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 === 0 ? norm : norm + "=".repeat(4 - (norm.length % 4));
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface GmailMessageDetail extends GmailMessageSummary {
  to: string;
  replyTo: string;
  messageIdHeader: string;
  body: string;
}

export async function listGmailMessages(
  token: string,
  query = "",
  maxResults = 15
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (query.trim()) params.set("q", query.trim());

  const list = await wsFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    token
  );
  const ids = list.messages || [];
  if (ids.length === 0) {
    logWorkspaceActivity("Gmail · Checked Inbox", "0 messages matched filter", "ok", "g_gmail");
    return [];
  }

  const details = await Promise.all(
    ids.slice(0, maxResults).map((m) =>
      wsFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name?: string; value?: string }> };
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        token
      )
    )
  );

  logWorkspaceActivity(
    "Gmail · Loaded Inbox",
    `Fetched ${details.length} message(s)${query.trim() ? ` for query "${query.trim()}"` : ""}`,
    "ok",
    "g_gmail"
  );

  return details.map((d) => ({
    id: d.id,
    threadId: d.threadId,
    subject: getHeader(d.payload?.headers, "Subject") || "(No Subject)",
    from: getHeader(d.payload?.headers, "From") || "Unknown Sender",
    date: getHeader(d.payload?.headers, "Date") || "",
    snippet: d.snippet || "",
    unread: Boolean(d.labelIds?.includes("UNREAD")),
  }));
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function extractGmailBody(part?: GmailPart): string {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) {
    return decodeBase64UrlUtf8(part.body.data);
  }
  if (Array.isArray(part.parts)) {
    for (const sub of part.parts) {
      const txt = extractGmailBody(sub);
      if (txt) return txt;
    }
  }
  if (part.body?.data) {
    return decodeBase64UrlUtf8(part.body.data);
  }
  return "";
}

export async function getGmailMessageDetail(
  token: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const res = await wsFetch<{
    id: string;
    threadId: string;
    snippet?: string;
    labelIds?: string[];
    payload?: GmailPart & { headers?: Array<{ name?: string; value?: string }> };
  }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
    token
  );
  const headers = res.payload?.headers;
  const subject = getHeader(headers, "Subject") || "(No Subject)";
  logWorkspaceActivity("Gmail · Opened Email", `Subject: ${subject.slice(0, 60)}`, "ok", "g_gmail");
  return {
    id: res.id,
    threadId: res.threadId,
    subject,
    from: getHeader(headers, "From") || "Unknown Sender",
    to: getHeader(headers, "To") || "",
    replyTo: getHeader(headers, "Reply-To") || getHeader(headers, "From") || "",
    messageIdHeader: getHeader(headers, "Message-ID") || "",
    date: getHeader(headers, "Date") || "",
    snippet: res.snippet || "",
    unread: Boolean(res.labelIds?.includes("UNREAD")),
    body: extractGmailBody(res.payload).trim() || res.snippet || "",
  };
}

export async function getGmailMessageBody(token: string, messageId: string): Promise<string> {
  const detail = await getGmailMessageDetail(token, messageId);
  return detail.body;
}

export async function markGmailReadState(
  token: string,
  messageId: string,
  unread: boolean
): Promise<void> {
  await wsFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/modify`,
    token,
    {
      method: "POST",
      body: JSON.stringify(
        unread ? { addLabelIds: ["UNREAD"] } : { removeLabelIds: ["UNREAD"] }
      ),
    }
  );
  logWorkspaceActivity(
    `Gmail · Marked ${unread ? "Unread" : "Read"}`,
    `Message ID ${messageId.slice(0, 10)}`,
    "ok",
    "g_gmail"
  );
}

export async function sendGmailMessage(
  token: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
    inReplyTo?: string;
  }
): Promise<{ id: string }> {
  const headerLines = [
    `To: ${params.to.trim()}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(params.subject.trim())))}?=`,
  ];
  if (params.inReplyTo?.trim()) {
    headerLines.push(`In-Reply-To: ${params.inReplyTo.trim()}`);
    headerLines.push(`References: ${params.inReplyTo.trim()}`);
  }
  headerLines.push("MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "", params.body);

  const payload: Record<string, unknown> = {
    raw: encodeBase64UrlUtf8(headerLines.join("\r\n")),
  };
  if (params.threadId) {
    payload.threadId = params.threadId;
  }

  const res = await wsFetch<{ id: string }>(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    token,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  logWorkspaceActivity(
    "Gmail · Sent Email",
    `Sent "${params.subject.trim().slice(0, 50)}" to ${params.to.trim()}`,
    "ok",
    "g_gmail"
  );
  return res;
}

export async function trashGmailMessage(token: string, messageId: string): Promise<void> {
  await wsFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    token,
    { method: "POST" }
  );
  logWorkspaceActivity(
    "Gmail · Moved Email to Trash",
    `Message ID ${messageId.slice(0, 10)} moved to Trash`,
    "ok",
    "g_gmail"
  );
}

// ==========================================
// 2. GOOGLE CALENDAR & GOOGLE MEET API
// ==========================================

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: string;
  end: string;
  htmlLink?: string;
  hangoutLink?: string;
}

export async function listCalendarEventsInRange(
  token: string,
  timeMinIso: string,
  timeMaxIso?: string,
  maxResults = 40
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: new Date(timeMinIso).toISOString(),
    maxResults: String(maxResults),
    singleEvents: "true",
    orderBy: "startTime",
  });
  if (timeMaxIso) {
    params.set("timeMax", new Date(timeMaxIso).toISOString());
  }
  const data = await wsFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      hangoutLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );

  const events = (data.items || []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || "(Untitled Event)",
    description: ev.description,
    location: ev.location,
    start: ev.start?.dateTime || ev.start?.date || "",
    end: ev.end?.dateTime || ev.end?.date || "",
    htmlLink: ev.htmlLink,
    hangoutLink: ev.hangoutLink,
  }));
  logWorkspaceActivity(
    "Calendar · Loaded Agenda",
    `Fetched ${events.length} event(s)`,
    "ok",
    "g_calendar"
  );
  return events;
}

export async function listCalendarEvents(
  token: string,
  maxResults = 20
): Promise<CalendarEventItem[]> {
  return listCalendarEventsInRange(token, new Date().toISOString(), undefined, maxResults);
}

export async function createCalendarEvent(
  token: string,
  params: {
    summary: string;
    startIso: string;
    endIso: string;
    description?: string;
    location?: string;
    addMeet?: boolean;
  }
): Promise<CalendarEventItem> {
  const body: Record<string, unknown> = {
    summary: params.summary.trim(),
    description: params.description?.trim() || undefined,
    location: params.location?.trim() || undefined,
    start: { dateTime: new Date(params.startIso).toISOString() },
    end: { dateTime: new Date(params.endIso).toISOString() },
  };
  if (params.addMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `mayra-meet-${Date.now()}`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    };
  }
  const url = params.addMeet
    ? "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1"
    : "https://www.googleapis.com/calendar/v3/calendars/primary/events";

  const created = await wsFetch<{
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    hangoutLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  }>(url, token, {
    method: "POST",
    body: JSON.stringify(body),
  });

  logWorkspaceActivity(
    "Calendar · Created Event",
    `Created "${params.summary.trim()}"`,
    "ok",
    "g_calendar"
  );

  return {
    id: created.id,
    summary: created.summary || params.summary,
    description: created.description,
    location: created.location,
    start: created.start?.dateTime || params.startIso,
    end: created.end?.dateTime || params.endIso,
    htmlLink: created.htmlLink,
    hangoutLink: created.hangoutLink,
  };
}

export async function updateCalendarEvent(
  token: string,
  eventId: string,
  params: {
    summary?: string;
    startIso?: string;
    endIso?: string;
    description?: string;
    location?: string;
  }
): Promise<CalendarEventItem> {
  const body: Record<string, unknown> = {};
  if (params.summary !== undefined) body.summary = params.summary.trim();
  if (params.description !== undefined) body.description = params.description.trim();
  if (params.location !== undefined) body.location = params.location.trim();
  if (params.startIso) body.start = { dateTime: new Date(params.startIso).toISOString() };
  if (params.endIso) body.end = { dateTime: new Date(params.endIso).toISOString() };

  const updated = await wsFetch<{
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    hangoutLink?: string;
    start?: { dateTime?: string; date?: string };
    end?: { dateTime?: string; date?: string };
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    }
  );

  logWorkspaceActivity(
    "Calendar · Updated Event",
    `Updated "${updated.summary || params.summary || eventId}"`,
    "ok",
    "g_calendar"
  );

  return {
    id: updated.id,
    summary: updated.summary || params.summary || "(Untitled Event)",
    description: updated.description,
    location: updated.location,
    start: updated.start?.dateTime || updated.start?.date || params.startIso || "",
    end: updated.end?.dateTime || updated.end?.date || params.endIso || "",
    htmlLink: updated.htmlLink,
    hangoutLink: updated.hangoutLink,
  };
}

export async function deleteCalendarEvent(token: string, eventId: string): Promise<void> {
  await wsFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    token,
    { method: "DELETE" }
  );
  logWorkspaceActivity(
    "Calendar · Deleted Event",
    `Deleted event ${eventId.slice(0, 12)}`,
    "ok",
    "g_calendar"
  );
}

export interface FreeCalendarSlot {
  startIso: string;
  endIso: string;
  startHHMM: string;
  endHHMM: string;
}

export async function findFreeCalendarSlots(
  token: string,
  params: {
    dateIso: string;
    durationMinutes?: number;
    workStartHour?: number;
    workEndHour?: number;
  }
): Promise<FreeCalendarSlot[]> {
  const durationMs = Math.max(15, params.durationMinutes ?? 30) * 60_000;
  const startHour = params.workStartHour ?? 9;
  const endHour = params.workEndHour ?? 19;

  const dayStart = new Date(`${params.dateIso}T00:00:00`);
  const windowStart = new Date(dayStart);
  windowStart.setHours(startHour, 0, 0, 0);
  const windowEnd = new Date(dayStart);
  windowEnd.setHours(endHour, 0, 0, 0);

  let busyRanges: Array<{ start: number; end: number }> = [];
  try {
    const fb = await wsFetch<{
      calendars?: { primary?: { busy?: Array<{ start: string; end: string }> } };
    }>("https://www.googleapis.com/calendar/v3/freeBusy", token, {
      method: "POST",
      body: JSON.stringify({
        timeMin: windowStart.toISOString(),
        timeMax: windowEnd.toISOString(),
        items: [{ id: "primary" }],
      }),
    });
    busyRanges = (fb.calendars?.primary?.busy || []).map((b) => ({
      start: new Date(b.start).getTime(),
      end: new Date(b.end).getTime(),
    }));
  } catch {
    // Fallback: compute busy windows directly from primary events list if freeBusy endpoint is restricted
    const evs = await listCalendarEventsInRange(
      token,
      windowStart.toISOString(),
      windowEnd.toISOString(),
      50
    );
    busyRanges = evs
      .filter((e) => e.start && e.end && e.start.includes("T"))
      .map((e) => ({
        start: new Date(e.start).getTime(),
        end: new Date(e.end).getTime(),
      }));
  }

  const now = Date.now();
  const minStart =
    params.dateIso === new Date().toISOString().slice(0, 10)
      ? Math.max(windowStart.getTime(), now + 5 * 60_000)
      : windowStart.getTime();

  const sortedBusy = busyRanges
    .filter((b) => Number.isFinite(b.start) && Number.isFinite(b.end) && b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const mergedBusy: Array<{ start: number; end: number }> = [];
  for (const b of sortedBusy) {
    const prev = mergedBusy[mergedBusy.length - 1];
    if (prev && b.start <= prev.end) {
      prev.end = Math.max(prev.end, b.end);
    } else {
      mergedBusy.push({ ...b });
    }
  }

  const freeGaps: Array<{ start: number; end: number }> = [];
  let cursor = minStart;
  const endBound = windowEnd.getTime();
  for (const b of mergedBusy) {
    if (b.start > cursor) {
      freeGaps.push({ start: cursor, end: Math.min(b.start, endBound) });
    }
    if (b.end > cursor) cursor = b.end;
    if (cursor >= endBound) break;
  }
  if (cursor < endBound) {
    freeGaps.push({ start: cursor, end: endBound });
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  const slots: FreeCalendarSlot[] = [];
  for (const gap of freeGaps) {
    let s = gap.start;
    while (s + durationMs <= gap.end && slots.length < 16) {
      const e = s + durationMs;
      const sd = new Date(s);
      const ed = new Date(e);
      slots.push({
        startIso: sd.toISOString(),
        endIso: ed.toISOString(),
        startHHMM: `${pad(sd.getHours())}:${pad(sd.getMinutes())}`,
        endHHMM: `${pad(ed.getHours())}:${pad(ed.getMinutes())}`,
      });
      s = e;
    }
  }

  logWorkspaceActivity(
    "Calendar · Found Free Slots",
    `Found ${slots.length} open ${params.durationMinutes ?? 30}m slot(s) on ${params.dateIso}`,
    "ok",
    "g_calendar"
  );
  return slots;
}

export interface MeetSpaceInfo {
  name: string;
  meetingUri: string;
  meetingCode?: string;
}

export async function createMeetSpace(token: string): Promise<MeetSpaceInfo> {
  return wsFetch<MeetSpaceInfo>("https://meet.googleapis.com/v2/spaces", token, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// ==========================================
// 3. GOOGLE TASKS API
// ==========================================

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: "needsAction" | "completed";
  due?: string;
}

export async function listTaskLists(token: string): Promise<GoogleTaskList[]> {
  const res = await wsFetch<{ items?: Array<{ id: string; title?: string }> }>(
    "https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=20",
    token
  );
  return (res.items || []).map((l) => ({ id: l.id, title: l.title || "Tasks" }));
}

export async function listTasks(
  token: string,
  taskListId = "@default"
): Promise<GoogleTaskItem[]> {
  const res = await wsFetch<{
    items?: Array<{
      id: string;
      title?: string;
      notes?: string;
      status?: "needsAction" | "completed";
      due?: string;
    }>;
  }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&maxResults=40`,
    token
  );
  return (res.items || []).map((t) => ({
    id: t.id,
    title: t.title || "(Untitled Task)",
    notes: t.notes,
    status: t.status === "completed" ? "completed" : "needsAction",
    due: t.due,
  }));
}

export async function createTask(
  token: string,
  taskListId: string,
  params: { title: string; notes?: string; dueDate?: string }
): Promise<GoogleTaskItem> {
  const payload: Record<string, unknown> = {
    title: params.title.trim(),
    notes: params.notes?.trim() || undefined,
  };
  if (params.dueDate) {
    payload.due = new Date(`${params.dueDate}T09:00:00Z`).toISOString();
  }
  const created = await wsFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    token,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  logWorkspaceActivity("Tasks · Created Task", `Added "${params.title.trim()}"`, "ok", "g_tasks");
  return created;
}

export async function toggleTaskCompleted(
  token: string,
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<GoogleTaskItem> {
  const updated = await wsFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({
        status: completed ? "completed" : "needsAction",
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
  logWorkspaceActivity(
    `Tasks · Marked ${completed ? "Completed" : "Pending"}`,
    `Task "${updated.title || taskId}"`,
    "ok",
    "g_tasks"
  );
  return updated;
}

export async function deleteTask(
  token: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await wsFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    token,
    { method: "DELETE" }
  );
  logWorkspaceActivity("Tasks · Deleted Task", `Deleted task ${taskId.slice(0, 12)}`, "ok", "g_tasks");
}

// ==========================================
// 4. GOOGLE CONTACTS (PEOPLE API)
// ==========================================

export interface GoogleContactItem {
  resourceName: string;
  name: string;
  email: string;
  phone: string;
  organization?: string;
}

export async function listGoogleContacts(
  token: string,
  query = ""
): Promise<GoogleContactItem[]> {
  const endpoint = query.trim()
    ? `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(query.trim())}&readMask=names,emailAddresses,phoneNumbers,organizations&pageSize=30`
    : "https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations&pageSize=40";

  type PersonNode = {
    resourceName?: string;
    names?: Array<{ displayName?: string }>;
    emailAddresses?: Array<{ value?: string }>;
    phoneNumbers?: Array<{ value?: string }>;
    organizations?: Array<{ name?: string }>;
  };

  const data = await wsFetch<{
    connections?: PersonNode[];
    results?: Array<{ person?: PersonNode }>;
  }>(endpoint, token);

  const rawList: PersonNode[] = query.trim()
    ? (data.results || []).map((r) => r.person).filter((p): p is PersonNode => Boolean(p))
    : data.connections || [];

  return rawList.map((p) => ({
    resourceName: p.resourceName || "",
    name: p.names?.[0]?.displayName || p.emailAddresses?.[0]?.value || "Unnamed Contact",
    email: p.emailAddresses?.[0]?.value || "",
    phone: p.phoneNumbers?.[0]?.value || "",
    organization: p.organizations?.[0]?.name || "",
  }));
}

export async function createGoogleContact(
  token: string,
  params: { givenName: string; familyName?: string; email?: string; phone?: string }
): Promise<void> {
  const body: Record<string, unknown> = {
    names: [{ givenName: params.givenName.trim(), familyName: params.familyName?.trim() || "" }],
  };
  if (params.email?.trim()) body.emailAddresses = [{ value: params.email.trim() }];
  if (params.phone?.trim()) body.phoneNumbers = [{ value: params.phone.trim() }];

  await wsFetch("https://people.googleapis.com/v1/people:createContact", token, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function deleteGoogleContact(
  token: string,
  resourceName: string
): Promise<void> {
  const clean = resourceName.startsWith("people/") ? resourceName : `people/${resourceName}`;
  await wsFetch(`https://people.googleapis.com/v1/${clean}:deleteContact`, token, {
    method: "DELETE",
  });
}

// ==========================================
// 5. DRIVE + SHEETS + DOCS + SLIDES + FORMS
// ==========================================

export interface WorkspaceDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  shared?: boolean;
}

export async function listDriveFilesByType(
  token: string,
  mimeType?: string,
  query = "",
  pageSize = 25
): Promise<WorkspaceDriveFile[]> {
  const clauses: string[] = ["trashed = false"];
  if (mimeType) clauses.push(`mimeType = '${mimeType}'`);
  if (query.trim()) {
    const escaped = query.trim().replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: clauses.join(" and "),
    pageSize: String(pageSize),
    orderBy: "modifiedTime desc",
    fields: "files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents,shared)",
  });
  const res = await wsFetch<{ files?: WorkspaceDriveFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  return res.files || [];
}

export async function browseDriveFiles(
  token: string,
  opts?: { folderId?: string; query?: string; pageSize?: number }
): Promise<WorkspaceDriveFile[]> {
  const folderId = opts?.folderId || "root";
  const query = opts?.query?.trim() || "";
  const pageSize = opts?.pageSize ?? 40;

  const clauses: string[] = ["trashed = false"];
  if (query) {
    const escaped = query.replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  } else {
    clauses.push(`'${folderId.replace(/'/g, "\\'")}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    pageSize: String(pageSize),
    orderBy: "folder,modifiedTime desc",
    fields: "files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents,shared)",
  });
  const res = await wsFetch<{ files?: WorkspaceDriveFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  const files = res.files || [];
  logWorkspaceActivity(
    "Drive · Listed Files",
    query
      ? `Searched "${query}" (${files.length} result(s))`
      : `Browsed folder ${folderId} (${files.length} item(s))`,
    "ok",
    "g_drive",
    "file"
  );
  return files;
}

export async function uploadDriveFile(
  token: string,
  file: File,
  parentFolderId?: string
): Promise<WorkspaceDriveFile> {
  if (isWorkspaceEmergencyStopped()) {
    throw new WorkspaceApiError(
      "Google Workspace actions are paused because Emergency Stop is active.",
      423,
      { isEmergencyStopped: true }
    );
  }
  const metadata: Record<string, unknown> = {
    name: file.name,
  };
  if (parentFolderId && parentFolderId !== "root") {
    metadata.parents = [parentFolderId];
  }

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" })
  );
  form.append("file", file);

  const uploaded = await wsFetch<WorkspaceDriveFile>(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,shared",
    token,
    {
      method: "POST",
      body: form,
    }
  );
  logWorkspaceActivity(
    "Drive · Uploaded File",
    `Uploaded "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB)`,
    "ok",
    "g_drive",
    "file"
  );
  return uploaded;
}

export async function createDriveShareLink(
  token: string,
  fileId: string,
  role: "reader" | "commenter" = "reader"
): Promise<{ webViewLink: string }> {
  await wsFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        type: "anyone",
        role,
      }),
    }
  );
  const info = await wsFetch<{ name?: string; webViewLink?: string }>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=name,webViewLink`,
    token
  );
  const webViewLink =
    info.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
  logWorkspaceActivity(
    "Drive · Created Share Link",
    `Shared "${info.name || fileId}" (${role})`,
    "ok",
    "g_drive",
    "file"
  );
  return { webViewLink };
}

export async function trashDriveFile(token: string, fileId: string): Promise<void> {
  await wsFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    token,
    {
      method: "PATCH",
      body: JSON.stringify({ trashed: true }),
    }
  );
  logWorkspaceActivity(
    "Drive · Moved File to Trash",
    `File ID ${fileId.slice(0, 12)} moved to Trash`,
    "ok",
    "g_drive",
    "file"
  );
}

// --- Sheets ---
export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
  spreadsheetUrl?: string;
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const res = await wsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    token
  );
  return {
    spreadsheetId: res.spreadsheetId,
    title: res.properties?.title || "Untitled Spreadsheet",
    sheetTitles: (res.sheets || [])
      .map((s) => s.properties?.title || "")
      .filter(Boolean),
    spreadsheetUrl: res.spreadsheetUrl,
  };
}

export async function readSpreadsheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = "A1:Z50"
): Promise<string[][]> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const fullRange = sheetTitle.includes("!") ? sheetTitle : `'${sheetTitle.replace(/'/g, "''")}'!${cellRange}`;
  const res = await wsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(fullRange)}`,
    token
  );
  return res.values || [];
}

export async function appendSpreadsheetRow(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowValues: string[]
): Promise<void> {
  const safeId = encodeURIComponent(spreadsheetId.trim());
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
}

export async function createSpreadsheet(
  token: string,
  title: string
): Promise<{ spreadsheetId: string; spreadsheetUrl?: string }> {
  return wsFetch<{ spreadsheetId: string; spreadsheetUrl?: string }>(
    "https://sheets.googleapis.com/v4/spreadsheets",
    token,
    {
      method: "POST",
      body: JSON.stringify({ properties: { title: title.trim() || "MAYRA Sheet" } }),
    }
  );
}

// --- Docs ---
export interface GoogleDocContent {
  documentId: string;
  title: string;
  text: string;
  endIndex: number;
}

export async function getGoogleDoc(token: string, documentId: string): Promise<GoogleDocContent> {
  const safeId = encodeURIComponent(documentId.trim());
  const doc = await wsFetch<{
    documentId: string;
    title?: string;
    body?: {
      content?: Array<{
        endIndex?: number;
        paragraph?: { elements?: Array<{ textRun?: { content?: string } }> };
      }>;
    };
  }>(`https://docs.googleapis.com/v1/documents/${safeId}`, token);

  const chunks: string[] = [];
  let maxEnd = 1;
  for (const el of doc.body?.content || []) {
    if (typeof el.endIndex === "number" && el.endIndex > maxEnd) {
      maxEnd = el.endIndex;
    }
    for (const run of el.paragraph?.elements || []) {
      if (run.textRun?.content) chunks.push(run.textRun.content);
    }
  }
  return {
    documentId: doc.documentId,
    title: doc.title || "Untitled Document",
    text: chunks.join("").trim(),
    endIndex: Math.max(1, maxEnd - 1),
  };
}

export async function createGoogleDoc(
  token: string,
  title: string,
  initialText?: string
): Promise<{ documentId: string; title: string }> {
  const created = await wsFetch<{ documentId: string; title?: string }>(
    "https://docs.googleapis.com/v1/documents",
    token,
    {
      method: "POST",
      body: JSON.stringify({ title: title.trim() || "MAYRA Document" }),
    }
  );
  if (initialText?.trim()) {
    await wsFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          requests: [{ insertText: { location: { index: 1 }, text: initialText } }],
        }),
      }
    );
  }
  return { documentId: created.documentId, title: created.title || title };
}

export async function appendGoogleDocText(
  token: string,
  documentId: string,
  text: string
): Promise<void> {
  const cur = await getGoogleDoc(token, documentId);
  await wsFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId.trim())}:batchUpdate`,
    token,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [{ insertText: { location: { index: cur.endIndex }, text: `\n${text}` } }],
      }),
    }
  );
}

// --- Slides ---
export interface GooglePresentationSummary {
  presentationId: string;
  title: string;
  slides: Array<{ objectId: string; index: number; text: string }>;
}

export async function getGooglePresentation(
  token: string,
  presentationId: string
): Promise<GooglePresentationSummary> {
  const safeId = encodeURIComponent(presentationId.trim());
  const res = await wsFetch<{
    presentationId: string;
    title?: string;
    slides?: Array<{
      objectId: string;
      pageElements?: Array<{
        shape?: {
          text?: { textElements?: Array<{ textRun?: { content?: string } }> };
        };
      }>;
    }>;
  }>(`https://slides.googleapis.com/v1/presentations/${safeId}`, token);

  const slides = (res.slides || []).map((s, idx) => {
    const texts: string[] = [];
    for (const el of s.pageElements || []) {
      for (const te of el.shape?.text?.textElements || []) {
        if (te.textRun?.content) texts.push(te.textRun.content);
      }
    }
    return {
      objectId: s.objectId,
      index: idx + 1,
      text: texts.join("").trim(),
    };
  });

  return {
    presentationId: res.presentationId,
    title: res.title || "Untitled Presentation",
    slides,
  };
}

export async function createGooglePresentation(
  token: string,
  title: string
): Promise<{ presentationId: string; title: string }> {
  const res = await wsFetch<{ presentationId: string; title?: string }>(
    "https://slides.googleapis.com/v1/presentations",
    token,
    {
      method: "POST",
      body: JSON.stringify({ title: title.trim() || "MAYRA Presentation" }),
    }
  );
  return { presentationId: res.presentationId, title: res.title || title };
}

// --- Forms ---
export interface GoogleFormSummary {
  formId: string;
  title: string;
  description?: string;
  responderUri?: string;
  questions: Array<{ id: string; title: string }>;
  responsesCount: number;
  recentResponses: Array<{ responseId: string; createTime?: string; answersText: string }>;
}

export async function getGoogleFormWithResponses(
  token: string,
  formId: string
): Promise<GoogleFormSummary> {
  const safeId = encodeURIComponent(formId.trim());
  const [form, respData] = await Promise.all([
    wsFetch<{
      formId: string;
      responderUri?: string;
      info?: { title?: string; documentTitle?: string; description?: string };
      items?: Array<{ itemId?: string; title?: string }>;
    }>(`https://forms.googleapis.com/v1/forms/${safeId}`, token),
    wsFetch<{
      responses?: Array<{
        responseId: string;
        createTime?: string;
        answers?: Record<string, { textAnswers?: { answers?: Array<{ value?: string }> } }>;
      }>;
    }>(`https://forms.googleapis.com/v1/forms/${safeId}/responses`, token).catch(() => ({
      responses: [],
    })),
  ]);

  const recentResponses = (respData.responses || []).slice(0, 15).map((r) => {
    const vals: string[] = [];
    for (const ans of Object.values(r.answers || {})) {
      for (const a of ans.textAnswers?.answers || []) {
        if (a.value) vals.push(a.value);
      }
    }
    return {
      responseId: r.responseId,
      createTime: r.createTime,
      answersText: vals.join(" | ") || "(Submitted)",
    };
  });

  return {
    formId: form.formId,
    title: form.info?.title || form.info?.documentTitle || "Untitled Form",
    description: form.info?.description,
    responderUri: form.responderUri,
    questions: (form.items || []).map((i, idx) => ({
      id: i.itemId || String(idx),
      title: i.title || `Question ${idx + 1}`,
    })),
    responsesCount: (respData.responses || []).length,
    recentResponses,
  };
}

export async function createGoogleForm(
  token: string,
  title: string
): Promise<{ formId: string; responderUri?: string }> {
  return wsFetch<{ formId: string; responderUri?: string }>(
    "https://forms.googleapis.com/v1/forms",
    token,
    {
      method: "POST",
      body: JSON.stringify({ info: { title: title.trim() || "MAYRA Form", documentTitle: title.trim() || "MAYRA Form" } }),
    }
  );
}

// ==========================================
// 6. GOOGLE CLASSROOM API
// ==========================================

export interface ClassroomCourseItem {
  id: string;
  name: string;
  section?: string;
  courseState?: string;
  alternateLink?: string;
}

export interface ClassroomCourseWorkItem {
  id: string;
  title: string;
  description?: string;
  state?: string;
  dueDateText?: string;
  alternateLink?: string;
}

export interface ClassroomAnnouncementItem {
  id: string;
  text: string;
  updateTime?: string;
  alternateLink?: string;
}

export async function listClassroomCourses(
  token: string,
  courseState = "ACTIVE",
  pageSize = 20
): Promise<ClassroomCourseItem[]> {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (courseState && courseState !== "ALL") {
    params.append("courseStates", courseState);
  }
  const res = await wsFetch<{ courses?: ClassroomCourseItem[] }>(
    `https://classroom.googleapis.com/v1/courses?${params.toString()}`,
    token
  );
  const courses = res.courses || [];
  logWorkspaceActivity(
    "Classroom · Loaded Courses",
    `Fetched ${courses.length} course(s)`,
    "ok",
    "integrations"
  );
  return courses;
}

export async function listClassroomCourseWork(
  token: string,
  courseId: string,
  pageSize = 20
): Promise<ClassroomCourseWorkItem[]> {
  const res = await wsFetch<{
    courseWork?: Array<{
      id: string;
      title?: string;
      description?: string;
      state?: string;
      alternateLink?: string;
      dueDate?: { year: number; month: number; day: number };
      dueTime?: { hours?: number; minutes?: number };
    }>;
  }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork?pageSize=${pageSize}`,
    token
  );
  return (res.courseWork || []).map((w) => {
    const due = w.dueDate
      ? `${w.dueDate.year}-${String(w.dueDate.month).padStart(2, "0")}-${String(w.dueDate.day).padStart(2, "0")}${
          typeof w.dueTime?.hours === "number"
            ? ` ${String(w.dueTime.hours).padStart(2, "0")}:${String(w.dueTime.minutes || 0).padStart(2, "0")}`
            : ""
        }`
      : "";
    return {
      id: w.id,
      title: w.title || "(Untitled Assignment)",
      description: w.description,
      state: w.state,
      dueDateText: due || undefined,
      alternateLink: w.alternateLink,
    };
  });
}

export async function listClassroomAnnouncements(
  token: string,
  courseId: string,
  pageSize = 15
): Promise<ClassroomAnnouncementItem[]> {
  const res = await wsFetch<{ announcements?: ClassroomAnnouncementItem[] }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements?pageSize=${pageSize}`,
    token
  );
  return (res.announcements || []).map((a) => ({
    id: a.id,
    text: a.text || "",
    updateTime: a.updateTime,
    alternateLink: a.alternateLink,
  }));
}

export async function listClassroomSubmissions(
  token: string,
  courseId: string,
  courseWorkId: string
): Promise<Array<{ id: string; state?: string; assignedGrade?: number; late?: boolean }>> {
  const res = await wsFetch<{
    studentSubmissions?: Array<{
      id: string;
      state?: string;
      assignedGrade?: number;
      late?: boolean;
    }>;
  }>(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork/${encodeURIComponent(courseWorkId)}/studentSubmissions?userId=me`,
    token
  );
  return res.studentSubmissions || [];
}

// ==========================================
// 7. GOOGLE CHAT API
// ==========================================

export interface ChatSpaceItem {
  name: string;
  displayName?: string;
  spaceType?: string;
}

export interface ChatMessageItem {
  name: string;
  text: string;
  createTime?: string;
  senderName?: string;
}

export async function listChatSpaces(token: string, pageSize = 25): Promise<ChatSpaceItem[]> {
  try {
    const res = await wsFetch<{ spaces?: ChatSpaceItem[] }>(
      `https://chat.googleapis.com/v1/spaces?pageSize=${pageSize}`,
      token
    );
    return res.spaces || [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("workspace") || msg.includes("403") || msg.includes("404")) {
      throw new WorkspaceApiError(
        `Google Chat API requires a Google Workspace organization account (often restricted for personal @gmail.com accounts). Details: ${msg}`,
        403
      );
    }
    throw err;
  }
}

export async function listChatMessages(
  token: string,
  spaceName: string,
  pageSize = 20
): Promise<ChatMessageItem[]> {
  const cleanSpace = spaceName.startsWith("spaces/") ? spaceName : `spaces/${spaceName}`;
  const res = await wsFetch<{
    messages?: Array<{
      name: string;
      text?: string;
      createTime?: string;
      sender?: { displayName?: string; name?: string };
    }>;
  }>(`https://chat.googleapis.com/v1/${cleanSpace}/messages?pageSize=${pageSize}`, token);
  return (res.messages || []).map((m) => ({
    name: m.name,
    text: m.text || "",
    createTime: m.createTime,
    senderName: m.sender?.displayName || m.sender?.name || "Member",
  }));
}

export async function sendChatMessage(
  token: string,
  spaceName: string,
  text: string
): Promise<{ name: string; text?: string }> {
  const cleanSpace = spaceName.startsWith("spaces/") ? spaceName : `spaces/${spaceName}`;
  const res = await wsFetch<{ name: string; text?: string }>(
    `https://chat.googleapis.com/v1/${cleanSpace}/messages`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ text: text.trim() }),
    }
  );
  logWorkspaceActivity(
    "Google Chat · Sent Message",
    `Posted to ${cleanSpace}`,
    "ok",
    "integrations"
  );
  return res;
}
