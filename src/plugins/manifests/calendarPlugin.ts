import { SERVICE_MIN_SCOPES, getWorkspaceAccessTokenSync, hasServiceScopes } from "../../lib/workspaceAuth";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  findFreeCalendarSlots,
  listCalendarEventsInRange,
  updateCalendarEvent,
} from "../../lib/workspaceApi";
import { PluginManifest } from "../types";

function requireCalendarToken(): string {
  const token = getWorkspaceAccessTokenSync();
  if (!token || !hasServiceScopes("calendar")) {
    throw new Error(
      "Google Calendar is not connected. Open Plugins -> Calendar -> Connect first."
    );
  }
  return token;
}

export const calendarPlugin: PluginManifest = {
  id: "calendar",
  name: "Google Calendar",
  iconKey: "Calendar",
  category: "Google",
  description: "Check daily/weekly schedule, find free slots, and create or update calendar events.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "g_calendar",
  googleServiceId: "calendar",
  requiredScopes: SERVICE_MIN_SCOPES.calendar,
  permissionsSummary: [
    "Read upcoming events & busy windows",
    "Create, edit, or delete calendar events (always asks confirmation)",
  ],
  dataDisclosure: {
    reads: "Calendar event titles, times, descriptions & Meet links",
    writes: "Creates, edits, or deletes calendar events on confirmation",
    sentToModel: "Event summaries, timestamps, locations & free-slot windows queried during chat",
  },
  settingsSchema: [
    {
      key: "defaultCalendar",
      label: "Default calendar ID",
      type: "text",
      defaultValue: "primary",
      description: "Target calendar ID (defaults to primary).",
    },
    {
      key: "defaultDurationMin",
      label: "Default event length (minutes)",
      type: "number",
      defaultValue: 30,
      min: 15,
      max: 180,
      step: 15,
    },
    {
      key: "reminderMinutes",
      label: "Default reminder lead time (min)",
      type: "number",
      defaultValue: 15,
      min: 0,
      max: 120,
    },
    {
      key: "workStartHour",
      label: "Workday start hour (0-23)",
      type: "number",
      defaultValue: 9,
      min: 0,
      max: 22,
    },
    {
      key: "workEndHour",
      label: "Workday end hour (1-23)",
      type: "number",
      defaultValue: 19,
      min: 1,
      max: 23,
    },
  ],
  quickActions: [
    {
      id: "cal_today",
      label: "Today's Agenda",
      prompt: "@calendar Show my schedule for today and highlight busy blocks.",
    },
    {
      id: "cal_tomorrow",
      label: "Tomorrow's Schedule",
      prompt: "@calendar Kal ka schedule batao.",
    },
    {
      id: "cal_free",
      label: "Find Free Slots",
      prompt: "@calendar Find 30-minute free slots on my calendar today.",
    },
  ],
  tools: [
    {
      name: "calendar_list_events",
      description:
        "List Google Calendar events between startIso and endIso (defaults to today through next 7 days).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          startIso: { type: "string", description: "Optional ISO start timestamp or YYYY-MM-DD" },
          endIso: { type: "string", description: "Optional ISO end timestamp or YYYY-MM-DD" },
          maxResults: { type: "number", description: "Maximum number of events (1-50)" },
        },
      },
      async execute(args) {
        const token = requireCalendarToken();
        const now = new Date();
        const start = args.startIso
          ? new Date(String(args.startIso))
          : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        const end = args.endIso
          ? new Date(String(args.endIso))
          : new Date(start.getTime() + 7 * 86_400_000);
        const events = await listCalendarEventsInRange(
          token,
          start.toISOString(),
          end.toISOString(),
          Math.max(1, Math.min(50, Number(args.maxResults) || 25))
        );
        return {
          summary: `Listed ${events.length} calendar event(s)`,
          toolResponse: { ok: true, count: events.length, events },
        };
      },
    },
    {
      name: "calendar_find_free_slots",
      description: "Find available open meeting time slots for a given date (YYYY-MM-DD).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          dateIso: { type: "string", description: "Date in YYYY-MM-DD format (defaults to today)" },
          durationMinutes: { type: "number", description: "Slot length in minutes" },
        },
      },
      async execute(args, ctx) {
        const token = requireCalendarToken();
        const dateIso = String(args.dateIso || new Date().toISOString().slice(0, 10));
        const duration =
          Number(args.durationMinutes) || Number(ctx.settings.defaultDurationMin) || 30;
        const slots = await findFreeCalendarSlots(token, {
          dateIso,
          durationMinutes: duration,
          workStartHour: Number(ctx.settings.workStartHour) || 9,
          workEndHour: Number(ctx.settings.workEndHour) || 19,
        });
        return {
          summary: `Found ${slots.length} free ${duration}m slot(s) on ${dateIso}`,
          toolResponse: { ok: true, date: dateIso, durationMinutes: duration, slots },
        };
      },
    },
    {
      name: "calendar_create_event",
      description:
        "Create a new Google Calendar event (optionally with a Google Meet video link). Always asks confirmation.",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Event title" },
          startIso: { type: "string", description: "Start ISO date-time string" },
          endIso: { type: "string", description: "Optional end ISO date-time string" },
          location: { type: "string", description: "Optional event location" },
          description: { type: "string", description: "Optional event notes" },
          addMeet: { type: "boolean", description: "Attach a Google Meet link" },
        },
        required: ["summary", "startIso"],
      },
      previewBuilder(args) {
        return {
          title: "Create Calendar Event?",
          description: `Add "${String(args.summary || "")}" to Google Calendar?`,
          payloadPreview: `Title: ${String(args.summary || "")}\nStart: ${String(args.startIso || "")}\nEnd: ${String(args.endIso || "(default duration)")}\nMeet Link: ${args.addMeet ? "Yes" : "No"}`,
        };
      },
      async execute(args, ctx) {
        const token = requireCalendarToken();
        const start = new Date(String(args.startIso));
        const defaultDur = Number(ctx.settings.defaultDurationMin) || 30;
        const end = args.endIso
          ? new Date(String(args.endIso))
          : new Date(start.getTime() + defaultDur * 60_000);
        const created = await createCalendarEvent(token, {
          summary: String(args.summary || "MAYRA Event"),
          startIso: start.toISOString(),
          endIso: end.toISOString(),
          location: args.location ? String(args.location) : undefined,
          description: args.description ? String(args.description) : undefined,
          addMeet: Boolean(args.addMeet),
        });
        return {
          summary: `Created event "${created.summary}"`,
          toolResponse: { ok: true, event: created },
        };
      },
    },
    {
      name: "calendar_update_event",
      description: "Reschedule or rename an existing Google Calendar event by eventId.",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          eventId: { type: "string", description: "Calendar event ID" },
          summary: { type: "string", description: "Updated title" },
          startIso: { type: "string", description: "Updated ISO start time" },
          endIso: { type: "string", description: "Updated ISO end time" },
          location: { type: "string", description: "Updated location" },
        },
        required: ["eventId"],
      },
      async execute(args) {
        const token = requireCalendarToken();
        const updated = await updateCalendarEvent(token, String(args.eventId || ""), {
          summary: args.summary ? String(args.summary) : undefined,
          startIso: args.startIso ? String(args.startIso) : undefined,
          endIso: args.endIso ? String(args.endIso) : undefined,
          location: args.location ? String(args.location) : undefined,
        });
        return {
          summary: `Updated event "${updated.summary}"`,
          toolResponse: { ok: true, event: updated },
        };
      },
    },
    {
      name: "calendar_delete_event",
      description: "Delete a Google Calendar event by eventId (requires confirmation).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          eventId: { type: "string", description: "Calendar event ID to delete" },
        },
        required: ["eventId"],
      },
      previewBuilder(args) {
        return {
          title: "Delete Calendar Event?",
          description: "This removes the event from your Google Calendar.",
          payloadPreview: `Event ID: ${String(args.eventId || "")}`,
          destructive: true,
        };
      },
      async execute(args) {
        const token = requireCalendarToken();
        const id = String(args.eventId || "");
        await deleteCalendarEvent(token, id);
        return {
          summary: `Deleted calendar event ${id.slice(0, 12)}`,
          toolResponse: { ok: true, deletedId: id },
        };
      },
    },
  ],
};
