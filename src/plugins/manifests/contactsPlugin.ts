import {
  createGoogleContact,
  deleteGoogleContact,
  listGoogleContacts,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const contactsPlugin: PluginManifest = {
  id: "contacts",
  name: "Google Contacts",
  iconKey: "contacts",
  category: "Google",
  description: "Search your Google Contacts directory, view emails/phones, and add or remove contacts.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "contacts",
  requiredScopes: ["https://www.googleapis.com/auth/contacts"],
  permissionsSummary: [
    "Search & read your Google Contacts",
    "Create or delete contacts (delete requires confirmation)",
  ],
  dataDisclosure: {
    reads: "Contact names, emails, phone numbers & organization info",
    writes: "Creates or deletes Google Contacts entries",
    sentToModel: "Only matched contacts returned during search",
  },
  quickActions: [
    { id: "contacts_list", label: "List contacts", prompt: "@contacts Show my Google Contacts" },
    { id: "contacts_find", label: "Find contact", prompt: "@contacts Search Google Contacts for Aditya" },
  ],
  settingsSchema: [
    {
      key: "maxContacts",
      label: "Max Contacts Loaded",
      type: "number",
      defaultValue: 30,
      min: 5,
      max: 100,
    },
    {
      key: "defaultCountryCode",
      label: "Default Country Code",
      type: "text",
      defaultValue: "+91",
    },
    {
      key: "includeOrganization",
      label: "Show Organization Info",
      type: "toggle",
      defaultValue: true,
    },
  ],
  tools: [
    {
      name: "contacts_list",
      description: "List or search Google Contacts by name, email, or phone.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional name/email search filter." },
        },
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Contacts is not connected." } };
        const max = Number(ctx.settings.maxContacts || 30);
        const list = (await listGoogleContacts(token, String(args.query || ""))).slice(0, max);
        return {
          summary: `Found ${list.length} contact(s)`,
          toolResponse: {
            ok: true,
            count: list.length,
            contacts: list.map((c) => ({
              resourceName: c.resourceName,
              name: c.name,
              email: c.email,
              phone: c.phone,
              ...(ctx.settings.includeOrganization ? { organization: c.organization } : {}),
            })),
          },
        };
      },
    },
    {
      name: "contacts_create",
      description: "Create a new Google Contact.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          givenName: { type: "string", description: "First name." },
          familyName: { type: "string", description: "Last name." },
          email: { type: "string", description: "Email address." },
          phone: { type: "string", description: "Phone number." },
        },
        required: ["givenName"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Contacts is not connected." } };
        let phone = String(args.phone || "").trim();
        const cc = String(ctx.settings.defaultCountryCode || "").trim();
        if (phone && cc && !phone.startsWith("+") && phone.length === 10) {
          phone = `${cc}${phone}`;
        }
        await createGoogleContact(token, {
          givenName: String(args.givenName || ""),
          familyName: args.familyName ? String(args.familyName) : undefined,
          email: args.email ? String(args.email) : undefined,
          phone: phone || undefined,
        });
        return {
          summary: `Created contact ${args.givenName}`,
          toolResponse: { ok: true, givenName: args.givenName },
        };
      },
    },
    {
      name: "contacts_delete",
      description: "Delete a Google Contact by resourceName (confirmation required).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          resourceName: { type: "string", description: "Google People resourceName (e.g. people/c123)." },
        },
        required: ["resourceName"],
      },
      previewBuilder: (args) => ({
        title: "Delete Google Contact?",
        description: "Confirm removing this contact from your Google Contacts.",
        payloadPreview: `Resource: ${String(args.resourceName || "")}`,
        destructive: true,
      }),
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Contacts is not connected." } };
        await deleteGoogleContact(token, String(args.resourceName || ""));
        return {
          summary: `Deleted contact ${args.resourceName}`,
          toolResponse: { ok: true, deleted: args.resourceName },
        };
      },
    },
  ],
};
