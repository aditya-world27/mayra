import { createMeetSpace, listCalendarEvents } from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const meetPlugin: PluginManifest = {
  id: "meet",
  name: "Google Meet",
  iconKey: "meet",
  category: "Google",
  description: "Create instant Google Meet video spaces and view upcoming Meet calls.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "meet",
  requiredScopes: ["https://www.googleapis.com/auth/meetings.space.created"],
  permissionsSummary: [
    "Create new Google Meet video call links",
    "Read upcoming meetings from Calendar",
  ],
  dataDisclosure: {
    reads: "Upcoming Calendar events containing Google Meet URLs",
    writes: "Creates new instant Google Meet spaces",
    sentToModel: "Generated Meet links and meeting titles",
  },
  quickActions: [
    { id: "meet_instant", label: "Instant Meet link", prompt: "@meet Create an instant Google Meet link" },
    { id: "meet_upcoming", label: "Upcoming calls", prompt: "@meet List my upcoming Google Meet calls" },
  ],
  settingsSchema: [
    {
      key: "defaultDurationMin",
      label: "Default Scheduled Duration (min)",
      type: "number",
      defaultValue: 30,
      min: 10,
      max: 180,
    },
    {
      key: "autoCopyLink",
      label: "Copy Link to Clipboard When Ready",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "preferredVideoMode",
      label: "Preferred Call Mode",
      type: "select",
      defaultValue: "instant",
      options: [
        { label: "Instant Space", value: "instant" },
        { label: "Scheduled Calendar Event", value: "scheduled" },
      ],
    },
  ],
  tools: [
    {
      name: "meet_create_space",
      description: "Create a brand-new Google Meet video call space link.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {},
      },
      execute: async () => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Meet is not connected." } };
        const space = await createMeetSpace(token);
        return {
          summary: `Created Meet link: ${space.meetingUri}`,
          toolResponse: { ok: true, space },
        };
      },
    },
    {
      name: "meet_list_upcoming",
      description: "List upcoming Calendar events that have Google Meet links attached.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max calendar events to scan." },
        },
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Meet/Calendar is not connected." } };
        const events = await listCalendarEvents(token, Number(args.limit || 20));
        const meets = events.filter((e) => Boolean(e.hangoutLink));
        return {
          summary: `Found ${meets.length} upcoming Meet call(s)`,
          toolResponse: { ok: true, count: meets.length, meetings: meets },
        };
      },
    },
  ],
};
