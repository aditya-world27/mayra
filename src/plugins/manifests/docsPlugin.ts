import {
  appendGoogleDocText,
  createGoogleDoc,
  getGoogleDoc,
  listDriveFilesByType,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const docsPlugin: PluginManifest = {
  id: "docs",
  name: "Google Docs",
  iconKey: "docs",
  category: "Google",
  description: "List documents, read full text, create new docs, and append structured content.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "docs",
  requiredScopes: [
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  permissionsSummary: [
    "List & read your Google Docs",
    "Create new documents and append text",
  ],
  dataDisclosure: {
    reads: "Google Docs titles, document IDs, and body text",
    writes: "Creates new Docs or appends text into selected documents",
    sentToModel: "Only the Docs lists or excerpts queried in chat",
  },
  quickActions: [
    { id: "docs_recent", label: "Recent docs", prompt: "@docs List my recent Google Docs" },
    { id: "docs_new", label: "New doc", prompt: "@docs Create a new Google Doc titled Project Notes" },
  ],
  settingsSchema: [
    {
      key: "defaultTitlePrefix",
      label: "Default Title Prefix",
      type: "text",
      defaultValue: "",
      placeholder: "e.g. [Notes] ",
      description: "Automatically prepended when creating a new Google Doc.",
    },
    {
      key: "writingTone",
      label: "AI Writing Tone",
      type: "select",
      defaultValue: "structured",
      options: [
        { label: "Structured & Clear", value: "structured" },
        { label: "Executive Concise", value: "concise" },
        { label: "Detailed Study Notes", value: "detailed" },
      ],
    },
    {
      key: "appendTimestamp",
      label: "Include Timestamp on Append",
      type: "toggle",
      defaultValue: false,
    },
    {
      key: "maxDocsShown",
      label: "Max Docs Listed",
      type: "number",
      defaultValue: 15,
      min: 5,
      max: 40,
    },
  ],
  tools: [
    {
      name: "docs_list",
      description: "List recent Google Docs from Drive.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title filter." },
          limit: { type: "number", description: "Max documents to list." },
        },
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Docs is not connected." } };
        const maxDocs = Number(args.limit || ctx.settings.maxDocsShown || 15);
        const files = await listDriveFilesByType(
          token,
          "application/vnd.google-apps.document",
          String(args.query || ""),
          maxDocs
        );
        return {
          summary: `Listed ${files.length} Google Doc(s)`,
          toolResponse: {
            ok: true,
            count: files.length,
            docs: files.map((f) => ({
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
      name: "docs_read",
      description: "Read the text contents of a Google Doc by document ID.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          documentId: { type: "string", description: "Google Doc ID." },
        },
        required: ["documentId"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Docs is not connected." } };
        const doc = await getGoogleDoc(token, String(args.documentId || ""));
        return {
          summary: `Read doc "${doc.title}"`,
          toolResponse: { ok: true, doc: { ...doc, text: doc.text.slice(0, 14000) } },
        };
      },
    },
    {
      name: "docs_create",
      description: "Create a new Google Doc with an optional initial paragraph.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Document title." },
          initialText: { type: "string", description: "Optional starting content." },
        },
        required: ["title"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Docs is not connected." } };
        const prefix = String(ctx.settings.defaultTitlePrefix || "").trim();
        const rawTitle = String(args.title || "MAYRA Document").trim();
        const title = prefix ? `${prefix} ${rawTitle}` : rawTitle;
        const created = await createGoogleDoc(
          token,
          title,
          args.initialText ? String(args.initialText) : undefined
        );
        return {
          summary: `Created doc "${created.title}"`,
          toolResponse: { ok: true, created },
        };
      },
    },
    {
      name: "docs_append",
      description: "Append new text to the end of an existing Google Doc.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          documentId: { type: "string", description: "Google Doc ID." },
          text: { type: "string", description: "Text to append." },
        },
        required: ["documentId", "text"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Docs is not connected." } };
        const bodyText = String(args.text || "");
        const stamped = ctx.settings.appendTimestamp
          ? `[${new Date().toLocaleString()}]\n${bodyText}`
          : bodyText;
        await appendGoogleDocText(token, String(args.documentId || ""), stamped);
        return {
          summary: `Appended ${stamped.length} chars to doc`,
          toolResponse: { ok: true, documentId: args.documentId },
        };
      },
    },
  ],
};
