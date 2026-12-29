import { SERVICE_MIN_SCOPES, getWorkspaceAccessTokenSync, hasServiceScopes } from "../../lib/workspaceAuth";
import {
  browseDriveFiles,
  createDriveShareLink,
  trashDriveFile,
} from "../../lib/workspaceApi";
import { PluginManifest } from "../types";

function requireDriveToken(): string {
  const token = getWorkspaceAccessTokenSync();
  if (!token || !hasServiceScopes("drive")) {
    throw new Error(
      "Google Drive is not connected. Open Plugins -> Google Drive -> Connect first."
    );
  }
  return token;
}

export const drivePlugin: PluginManifest = {
  id: "drive",
  name: "Google Drive",
  iconKey: "HardDrive",
  category: "Google",
  description: "Browse Drive folders, search files, generate share links, and safely trash files.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "g_drive",
  googleServiceId: "drive",
  requiredScopes: SERVICE_MIN_SCOPES.drive,
  permissionsSummary: [
    "Browse folders & search Drive file metadata",
    "Create share links or move files to Trash",
  ],
  dataDisclosure: {
    reads: "File names, MIME types, sizes, modified times & web links",
    writes: "Creates anyone-with-link permissions or trashes files on confirmation",
    sentToModel: "File metadata list matching folder/search queries",
  },
  settingsSchema: [
    {
      key: "defaultFolderId",
      label: "Default folder ID",
      type: "text",
      defaultValue: "root",
      description: "Starting Drive folder ID (`root` for My Drive).",
    },
    {
      key: "maxResults",
      label: "Max files per query",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 50,
    },
    {
      key: "preferredTypes",
      label: "Preferred file types",
      type: "list",
      defaultValue: ["docs", "sheets", "pdf"],
    },
  ],
  quickActions: [
    {
      id: "drive_recent",
      label: "Browse Root",
      prompt: "@drive List recent files in my Drive root folder.",
    },
    {
      id: "drive_pdf",
      label: "Find PDFs",
      prompt: "@drive Search my Google Drive for PDF files.",
    },
  ],
  tools: [
    {
      name: "drive_list_files",
      description: "Browse files inside a Google Drive folder or search Drive files by name.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          folderId: { type: "string", description: "Folder ID (defaults to settings or root)" },
          query: { type: "string", description: "Optional filename search query" },
          maxResults: { type: "number", description: "Max files to return" },
        },
      },
      async execute(args, ctx) {
        const token = requireDriveToken();
        const files = await browseDriveFiles(token, {
          folderId: String(args.folderId || ctx.settings.defaultFolderId || "root"),
          query: args.query ? String(args.query) : "",
          pageSize: Math.max(
            1,
            Math.min(50, Number(args.maxResults) || Number(ctx.settings.maxResults) || 20)
          ),
        });
        return {
          summary: `Listed ${files.length} Drive item(s)`,
          toolResponse: { ok: true, count: files.length, files },
        };
      },
    },
    {
      name: "drive_create_share_link",
      description: "Create a view/comment share link for a Google Drive file by fileId.",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          fileId: { type: "string", description: "Google Drive file ID" },
          role: { type: "string", description: "Either 'reader' or 'commenter' (default reader)" },
        },
        required: ["fileId"],
      },
      previewBuilder(args) {
        return {
          title: "Create Public Share Link?",
          description: "Anyone with the generated link will be able to view or comment on this Drive file.",
          payloadPreview: `File ID: ${String(args.fileId || "")}\nRole: ${String(args.role || "reader")}`,
        };
      },
      async execute(args) {
        const token = requireDriveToken();
        const role = args.role === "commenter" ? "commenter" : "reader";
        const res = await createDriveShareLink(token, String(args.fileId || ""), role);
        return {
          summary: `Created ${role} share link`,
          toolResponse: { ok: true, webViewLink: res.webViewLink },
        };
      },
    },
    {
      name: "drive_trash_file",
      description: "Move a Google Drive file to Trash by fileId (requires confirmation).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          fileId: { type: "string", description: "Google Drive file ID to trash" },
        },
        required: ["fileId"],
      },
      previewBuilder(args) {
        return {
          title: "Move Drive File to Trash?",
          description: "Moves the selected file to Google Drive Trash.",
          payloadPreview: `File ID: ${String(args.fileId || "")}`,
          destructive: true,
        };
      },
      async execute(args) {
        const token = requireDriveToken();
        const id = String(args.fileId || "");
        await trashDriveFile(token, id);
        return {
          summary: `Moved Drive file ${id.slice(0, 12)} to Trash`,
          toolResponse: { ok: true, trashedId: id },
        };
      },
    },
  ],
};
