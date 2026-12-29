import {
  createGooglePresentation,
  getGooglePresentation,
  listDriveFilesByType,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const slidesPlugin: PluginManifest = {
  id: "slides",
  name: "Google Slides",
  iconKey: "slides",
  category: "Google",
  description: "Browse presentations, extract slide text, and create new slide decks.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "slides",
  requiredScopes: [
    "https://www.googleapis.com/auth/presentations",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  permissionsSummary: [
    "List & read Google Slides presentations",
    "Create new presentation decks",
  ],
  dataDisclosure: {
    reads: "Presentation titles, slide text, and deck IDs",
    writes: "Creates new empty Google Slides presentations",
    sentToModel: "Only slide decks listed or inspected during chat",
  },
  quickActions: [
    { id: "slides_list", label: "List decks", prompt: "@slides List my Google Slides presentations" },
    { id: "slides_new", label: "New presentation", prompt: "@slides Create a new Google Slides deck titled Quarterly Review" },
  ],
  settingsSchema: [
    {
      key: "defaultDeckPrefix",
      label: "Default Deck Title Prefix",
      type: "text",
      defaultValue: "",
      placeholder: "e.g. [Deck] ",
    },
    {
      key: "maxDecksShown",
      label: "Max Decks Listed",
      type: "number",
      defaultValue: 15,
      min: 5,
      max: 40,
    },
    {
      key: "speakerNotesMode",
      label: "Summary Focus",
      type: "select",
      defaultValue: "key_bullets",
      options: [
        { label: "Key Bullets per Slide", value: "key_bullets" },
        { label: "Full Speaker Script", value: "speaker_script" },
      ],
    },
  ],
  tools: [
    {
      name: "slides_list",
      description: "List recent Google Slides presentations.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title filter." },
          limit: { type: "number", description: "Max decks to return." },
        },
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Slides is not connected." } };
        const files = await listDriveFilesByType(
          token,
          "application/vnd.google-apps.presentation",
          String(args.query || ""),
          Number(args.limit || ctx.settings.maxDecksShown || 15)
        );
        return {
          summary: `Listed ${files.length} presentation(s)`,
          toolResponse: {
            ok: true,
            count: files.length,
            presentations: files.map((f) => ({
              id: f.id,
              name: f.name,
              modifiedTime: f.modifiedTime,
              webViewLink: f.webViewLink,
            })),
          },
        };
      },
    },
    {
      name: "slides_read",
      description: "Read slide titles and body text from a Google Slides presentation ID.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          presentationId: { type: "string", description: "Google Slides presentation ID." },
        },
        required: ["presentationId"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Slides is not connected." } };
        const deck = await getGooglePresentation(token, String(args.presentationId || ""));
        return {
          summary: `Read deck "${deck.title}" (${deck.slides.length} slides)`,
          toolResponse: { ok: true, deck },
        };
      },
    },
    {
      name: "slides_create",
      description: "Create a new Google Slides presentation.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Presentation title." },
        },
        required: ["title"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Slides is not connected." } };
        const prefix = String(ctx.settings.defaultDeckPrefix || "").trim();
        const raw = String(args.title || "MAYRA Presentation").trim();
        const created = await createGooglePresentation(token, prefix ? `${prefix} ${raw}` : raw);
        return {
          summary: `Created deck "${created.title}"`,
          toolResponse: { ok: true, created },
        };
      },
    },
  ],
};
