import {
  listChatMessages,
  listChatSpaces,
  sendChatMessage,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const chatPlugin: PluginManifest = {
  id: "chat",
  name: "Google Chat",
  iconKey: "chat",
  category: "Google",
  description: "List Google Chat spaces, read recent messages, and send messages with confirmation.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "chat",
  requiredScopes: [
    "https://www.googleapis.com/auth/chat.spaces.readonly",
    "https://www.googleapis.com/auth/chat.messages.readonly",
    "https://www.googleapis.com/auth/chat.messages.create",
  ],
  permissionsSummary: [
    "List Chat spaces and read recent messages",
    "Send messages into spaces (confirmation required)",
  ],
  dataDisclosure: {
    reads: "Google Chat space names and recent message snippets",
    writes: "Posts new messages to a Chat space after approval",
    sentToModel: "Only space lists or messages read during chat",
  },
  quickActions: [
    { id: "chat_spaces", label: "List spaces", prompt: "@chat List my Google Chat spaces" },
    { id: "chat_msgs", label: "Recent messages", prompt: "@chat Read recent messages from my default Google Chat space" },
  ],
  settingsSchema: [
    {
      key: "defaultSpaceName",
      label: "Default Chat Space ID",
      type: "text",
      defaultValue: "",
      placeholder: "spaces/AAAA...",
    },
    {
      key: "maxMessages",
      label: "Max Messages Loaded",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 50,
    },
    {
      key: "messageSignature",
      label: "Optional Signature",
      type: "text",
      defaultValue: "",
      placeholder: "e.g. — Sent via MAYRA AI",
    },
  ],
  tools: [
    {
      name: "chat_list_spaces",
      description: "List available Google Chat spaces (requires Google Workspace account).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max spaces to list." },
        },
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Chat is not connected." } };
        const spaces = await listChatSpaces(token, Number(args.limit || 25));
        return {
          summary: `Listed ${spaces.length} Chat space(s)`,
          toolResponse: { ok: true, count: spaces.length, spaces },
        };
      },
    },
    {
      name: "chat_list_messages",
      description: "Read recent messages inside a Google Chat space.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          spaceName: { type: "string", description: "Google Chat space resource name (spaces/...)." },
        },
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Chat is not connected." } };
        const space = String(args.spaceName || ctx.settings.defaultSpaceName || "").trim();
        if (!space) {
          return { toolResponse: { ok: false, error: "Provide spaceName (e.g. spaces/...) or set Default Space in Settings." } };
        }
        const messages = await listChatMessages(token, space, Number(ctx.settings.maxMessages || 20));
        return {
          summary: `Read ${messages.length} message(s) from ${space}`,
          toolResponse: { ok: true, space, messages },
        };
      },
    },
    {
      name: "chat_send_message",
      description: "Send a message to a Google Chat space (confirmation required).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          spaceName: { type: "string", description: "Target space resource name (spaces/...)." },
          text: { type: "string", description: "Message text." },
        },
        required: ["spaceName", "text"],
      },
      previewBuilder: (args) => ({
        title: "Post to Google Chat Space?",
        description: "Confirm sending this message to Google Chat.",
        payloadPreview: `Space: ${String(args.spaceName || "")}\nMessage:\n${String(args.text || "")}`,
      }),
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Chat is not connected." } };
        const space = String(args.spaceName || ctx.settings.defaultSpaceName || "").trim();
        const sig = String(ctx.settings.messageSignature || "").trim();
        const rawText = String(args.text || "").trim();
        const finalText = sig ? `${rawText}\n${sig}` : rawText;
        const sent = await sendChatMessage(token, space, finalText);
        return {
          summary: `Sent Google Chat message to ${space}`,
          toolResponse: { ok: true, sent },
        };
      },
    },
  ],
};
