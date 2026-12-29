import {
  appendSpreadsheetRow,
  createSpreadsheet,
  getSpreadsheetMetadata,
  listDriveFilesByType,
  readSpreadsheetValues,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const sheetsPlugin: PluginManifest = {
  id: "sheets",
  name: "Google Sheets",
  iconKey: "sheets",
  category: "Google",
  description: "Browse spreadsheets, read cell ranges, append rows, and create new sheets.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "sheets",
  requiredScopes: [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  permissionsSummary: [
    "List spreadsheets & read cell ranges",
    "Append rows or create new spreadsheets",
  ],
  dataDisclosure: {
    reads: "Spreadsheet titles, tab names, and requested cell ranges",
    writes: "Appends rows or creates new Google Sheets",
    sentToModel: "Only cell ranges and sheet metadata queried",
  },
  quickActions: [
    { id: "sheets_list", label: "List spreadsheets", prompt: "@sheets List my recent Google Sheets" },
    { id: "sheets_new", label: "New sheet", prompt: "@sheets Create a new Google Sheet named Expense Tracker" },
  ],
  settingsSchema: [
    {
      key: "defaultRange",
      label: "Default Cell Range",
      type: "text",
      defaultValue: "A1:Z30",
      placeholder: "A1:Z30",
    },
    {
      key: "defaultSheetTab",
      label: "Default Sheet Tab Name",
      type: "text",
      defaultValue: "Sheet1",
    },
    {
      key: "maxRowsRead",
      label: "Max Rows Shown",
      type: "number",
      defaultValue: 30,
      min: 5,
      max: 200,
    },
    {
      key: "autoTrimCells",
      label: "Trim Cell Whitespace",
      type: "toggle",
      defaultValue: true,
    },
  ],
  tools: [
    {
      name: "sheets_list",
      description: "List recent Google Sheets spreadsheets.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title filter." },
          limit: { type: "number", description: "Max results." },
        },
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Sheets is not connected." } };
        const files = await listDriveFilesByType(
          token,
          "application/vnd.google-apps.spreadsheet",
          String(args.query || ""),
          Number(args.limit || 20)
        );
        return {
          summary: `Listed ${files.length} spreadsheet(s)`,
          toolResponse: {
            ok: true,
            count: files.length,
            spreadsheets: files.map((f) => ({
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
      name: "sheets_inspect",
      description: "Get spreadsheet title and tab names by spreadsheet ID.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          spreadsheetId: { type: "string", description: "Google Spreadsheet ID." },
        },
        required: ["spreadsheetId"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Sheets is not connected." } };
        const meta = await getSpreadsheetMetadata(token, String(args.spreadsheetId || ""));
        return {
          summary: `Inspected "${meta.title}"`,
          toolResponse: { ok: true, metadata: meta },
        };
      },
    },
    {
      name: "sheets_read_range",
      description: "Read cell values from a sheet tab and A1 range.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          spreadsheetId: { type: "string", description: "Spreadsheet ID." },
          sheetTitle: { type: "string", description: "Tab name (defaults to Sheet1)." },
          range: { type: "string", description: "A1 range such as A1:D20." },
        },
        required: ["spreadsheetId"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Sheets is not connected." } };
        const tab = String(args.sheetTitle || ctx.settings.defaultSheetTab || "Sheet1");
        const range = String(args.range || ctx.settings.defaultRange || "A1:Z30");
        const rows = await readSpreadsheetValues(token, String(args.spreadsheetId || ""), tab, range);
        const maxRows = Number(ctx.settings.maxRowsRead || 30);
        const cleaned = rows.slice(0, maxRows).map((r) =>
          ctx.settings.autoTrimCells ? r.map((c) => String(c).trim()) : r
        );
        return {
          summary: `Read ${cleaned.length} row(s) from ${tab}!${range}`,
          toolResponse: { ok: true, sheetTitle: tab, range, rowCount: cleaned.length, rows: cleaned },
        };
      },
    },
    {
      name: "sheets_append_row",
      description: "Append a row of values to a Google Sheet.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          spreadsheetId: { type: "string", description: "Spreadsheet ID." },
          sheetTitle: { type: "string", description: "Tab name." },
          valuesCsv: { type: "string", description: "Comma-separated values for the row." },
        },
        required: ["spreadsheetId", "valuesCsv"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Sheets is not connected." } };
        const tab = String(args.sheetTitle || ctx.settings.defaultSheetTab || "Sheet1");
        const rowValues = String(args.valuesCsv || "")
          .split(",")
          .map((x) => x.trim());
        await appendSpreadsheetRow(token, String(args.spreadsheetId || ""), tab, rowValues);
        return {
          summary: `Appended ${rowValues.length} cells to ${tab}`,
          toolResponse: { ok: true, sheetTitle: tab, rowValues },
        };
      },
    },
    {
      name: "sheets_create",
      description: "Create a new empty Google Spreadsheet.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Spreadsheet title." },
        },
        required: ["title"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Sheets is not connected." } };
        const created = await createSpreadsheet(token, String(args.title || "MAYRA Sheet"));
        return {
          summary: `Created sheet "${args.title}"`,
          toolResponse: { ok: true, created },
        };
      },
    },
  ],
};
