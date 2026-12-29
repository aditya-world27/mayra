import {
  createGoogleForm,
  getGoogleFormWithResponses,
  listDriveFilesByType,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const formsPlugin: PluginManifest = {
  id: "forms",
  name: "Google Forms",
  iconKey: "forms",
  category: "Google",
  description: "List Google Forms, inspect questions and submissions, and create new forms.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "forms",
  requiredScopes: [
    "https://www.googleapis.com/auth/forms.body",
    "https://www.googleapis.com/auth/forms.responses.readonly",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  permissionsSummary: [
    "List Google Forms & read form responses",
    "Create new Google Forms",
  ],
  dataDisclosure: {
    reads: "Form titles, questions, and submission summaries",
    writes: "Creates new Google Forms",
    sentToModel: "Only form structure and responses requested in chat",
  },
  quickActions: [
    { id: "forms_list", label: "List forms", prompt: "@forms List my Google Forms" },
    { id: "forms_create", label: "Create form", prompt: "@forms Create a new Google Form titled Feedback Survey" },
  ],
  settingsSchema: [
    {
      key: "maxResponsesRead",
      label: "Max Recent Responses",
      type: "number",
      defaultValue: 15,
      min: 5,
      max: 50,
    },
    {
      key: "summaryFormat",
      label: "Response Summary Format",
      type: "select",
      defaultValue: "highlights",
      options: [
        { label: "Key Highlights", value: "highlights" },
        { label: "Detailed Breakdown", value: "detailed" },
      ],
    },
  ],
  tools: [
    {
      name: "forms_list",
      description: "List recent Google Forms from Drive.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title filter." },
          limit: { type: "number", description: "Max forms to return." },
        },
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Forms is not connected." } };
        const files = await listDriveFilesByType(
          token,
          "application/vnd.google-apps.form",
          String(args.query || ""),
          Number(args.limit || 20)
        );
        return {
          summary: `Listed ${files.length} form(s)`,
          toolResponse: { ok: true, count: files.length, forms: files },
        };
      },
    },
    {
      name: "forms_inspect_responses",
      description: "Inspect a Google Form's questions, response count, and recent submissions.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          formId: { type: "string", description: "Google Form ID." },
        },
        required: ["formId"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Forms is not connected." } };
        const form = await getGoogleFormWithResponses(token, String(args.formId || ""));
        const maxR = Number(ctx.settings.maxResponsesRead || 15);
        return {
          summary: `Loaded "${form.title}" (${form.responsesCount} responses)`,
          toolResponse: {
            ok: true,
            form: { ...form, recentResponses: form.recentResponses.slice(0, maxR) },
          },
        };
      },
    },
    {
      name: "forms_create",
      description: "Create a new Google Form.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Form title." },
        },
        required: ["title"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Forms is not connected." } };
        const created = await createGoogleForm(token, String(args.title || "MAYRA Form"));
        return {
          summary: `Created form "${args.title}"`,
          toolResponse: { ok: true, created },
        };
      },
    },
  ],
};
