import { SERVICE_MIN_SCOPES, getWorkspaceAccessTokenSync, hasServiceScopes } from "../../lib/workspaceAuth";
import {
  getGmailMessageDetail,
  listGmailMessages,
  sendGmailMessage,
  trashGmailMessage,
} from "../../lib/workspaceApi";
import { PluginManifest } from "../types";

function requireGmailToken(): string {
  const token = getWorkspaceAccessTokenSync();
  if (!token || !hasServiceScopes("gmail")) {
    throw new Error(
      "Gmail is not connected yet. Open Plugins -> Gmail -> Connect to grant Gmail access."
    );
  }
  return token;
}

export const gmailPlugin: PluginManifest = {
  id: "gmail",
  name: "Gmail",
  iconKey: "Mail",
  category: "Google",
  description: "Search inbox, read messages, draft replies in your chosen tone, and send emails.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "g_gmail",
  googleServiceId: "gmail",
  requiredScopes: SERVICE_MIN_SCOPES.gmail,
  permissionsSummary: [
    "Read email metadata, subjects, senders & bodies",
    "Send emails or move emails to Trash (always asks confirmation)",
  ],
  dataDisclosure: {
    reads: "Gmail inbox messages matching your search or filter",
    writes: "Sends replies/new emails or moves a selected email to Trash on confirmation",
    sentToModel: "Email subjects, senders, dates & text body of messages requested during chat",
  },
  settingsSchema: [
    {
      key: "defaultSignature",
      label: "Default email signature",
      type: "text",
      defaultValue: "Best regards,\nAditya",
      description: "Appended automatically when sending emails via plugin tools or Compose.",
      placeholder: "Best regards, Your Name",
    },
    {
      key: "replyTone",
      label: "AI reply tone",
      type: "select",
      defaultValue: "warm_professional",
      options: [
        { label: "Warm & Professional", value: "warm_professional" },
        { label: "Concise & Direct", value: "concise" },
        { label: "Formal Executive", value: "formal" },
        { label: "Friendly Casual", value: "casual" },
      ],
    },
    {
      key: "maxEmails",
      label: "Max emails fetched per search",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 50,
    },
    {
      key: "labelsFilter",
      label: "Preferred labels to prioritize",
      type: "list",
      defaultValue: ["INBOX", "IMPORTANT"],
      placeholder: "e.g. INBOX, IMPORTANT, STARRED",
    },
  ],
  quickActions: [
    {
      id: "gmail_unread",
      label: "Summarize Unread",
      prompt: "@gmail Fetch my unread emails and summarize the important ones.",
    },
    {
      id: "gmail_latest",
      label: "Latest 5 Emails",
      prompt: "@gmail List my latest 5 inbox emails with sender and subject.",
    },
    {
      id: "gmail_receipts",
      label: "Find Invoices",
      prompt: "@gmail Search my inbox for recent invoices or payment receipts.",
    },
  ],
  tools: [
    {
      name: "gmail_read_emails",
      description:
        "Search or list recent Gmail messages from the user's inbox (supports queries like `is:unread`, `from:alex`, `subject:invoice`).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional Gmail search query (e.g. is:unread)" },
          maxResults: { type: "number", description: "Max emails to return (default from settings)" },
        },
      },
      async execute(args, ctx) {
        const token = requireGmailToken();
        const maxDefault = Number(ctx.settings.maxEmails) || 20;
        const limit = Math.max(1, Math.min(50, Number(args.maxResults) || maxDefault));
        const query = String(args.query || "").trim();
        const messages = await listGmailMessages(token, query, limit);
        return {
          summary: `Fetched ${messages.length} email(s)${query ? ` for "${query}"` : ""}`,
          toolResponse: { ok: true, count: messages.length, messages },
        };
      },
    },
    {
      name: "gmail_get_email",
      description: "Read the full headers and body text of a specific Gmail message by ID.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          messageId: { type: "string", description: "Gmail message ID returned by gmail_read_emails" },
        },
        required: ["messageId"],
      },
      async execute(args) {
        const token = requireGmailToken();
        const detail = await getGmailMessageDetail(token, String(args.messageId || ""));
        return {
          summary: `Read email "${detail.subject.slice(0, 50)}"`,
          toolResponse: {
            ok: true,
            id: detail.id,
            threadId: detail.threadId,
            from: detail.from,
            to: detail.to,
            subject: detail.subject,
            date: detail.date,
            body: detail.body.slice(0, 8000),
          },
        };
      },
    },
    {
      name: "gmail_send_email",
      description: "Send an email from the user's connected Gmail account (always requires user confirmation).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          to: { type: "string", description: "Recipient email address" },
          subject: { type: "string", description: "Email subject line" },
          body: { type: "string", description: "Plain text email body" },
          threadId: { type: "string", description: "Optional threadId when replying" },
        },
        required: ["to", "subject", "body"],
      },
      previewBuilder(args) {
        return {
          title: "Send Gmail Message?",
          description: `Send an email to ${String(args.to || "")}?`,
          payloadPreview: `To: ${String(args.to || "")}\nSubject: ${String(args.subject || "")}\n\n${String(args.body || "").slice(0, 400)}`,
        };
      },
      async execute(args, ctx) {
        const token = requireGmailToken();
        const signature = String(ctx.settings.defaultSignature || "").trim();
        let body = String(args.body || "").trim();
        if (signature && !body.includes(signature)) {
          body = `${body}\n\n${signature}`;
        }
        const sent = await sendGmailMessage(token, {
          to: String(args.to || ""),
          subject: String(args.subject || ""),
          body,
          threadId: args.threadId ? String(args.threadId) : undefined,
        });
        return {
          summary: `Sent "${String(args.subject || "")}" to ${String(args.to || "")}`,
          toolResponse: { ok: true, id: sent.id, to: args.to, subject: args.subject },
        };
      },
    },
    {
      name: "gmail_trash_email",
      description: "Move a Gmail message to Trash by message ID (requires confirmation).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          messageId: { type: "string", description: "Gmail message ID to trash" },
        },
        required: ["messageId"],
      },
      previewBuilder(args) {
        return {
          title: "Move Email to Trash?",
          description: "This moves the message to Gmail Trash.",
          payloadPreview: `Message ID: ${String(args.messageId || "")}`,
          destructive: true,
        };
      },
      async execute(args) {
        const token = requireGmailToken();
        const id = String(args.messageId || "");
        await trashGmailMessage(token, id);
        return {
          summary: `Moved email ${id.slice(0, 12)} to Trash`,
          toolResponse: { ok: true, trashedId: id },
        };
      },
    },
  ],
};
