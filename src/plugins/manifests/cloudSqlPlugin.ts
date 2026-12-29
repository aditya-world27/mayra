import { auth } from "../../lib/firebase";
import { resolveApiUrl } from "../../lib/mobileRuntime";
import { PluginManifest } from "../types";

async function sqlFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers = new Headers(init?.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(resolveApiUrl(path), {
    credentials: "include",
    ...init,
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Cloud SQL HTTP ${res.status}`);
  }
  return data;
}

export const cloudSqlPlugin: PluginManifest = {
  id: "cloudsql",
  name: "Cloud SQL (PostgreSQL)",
  iconKey: "cloudsql",
  category: "Productivity",
  description: "Inspect live PostgreSQL database health, latency, schema tables, and query your workspace records.",
  version: "1.0.0",
  isBuiltin: true,
  requiredScopes: ["postgres:read"],
  permissionsSummary: [
    "Read PostgreSQL server health, latency & public schema tables",
    "Query your own saved workspace tables & schema metadata",
  ],
  dataDisclosure: {
    reads: "PostgreSQL version, table names, and scoped workspace rows",
    writes: "Read-only (no DROP/INSERT/UPDATE/DELETE permitted)",
    sentToModel: "Only table schemas and rows returned by your query",
  },
  quickActions: [
    { id: "cloudsql_health", label: "Check DB health", prompt: "@cloudsql Check my Cloud SQL PostgreSQL connection health and table counts" },
    { id: "cloudsql_memories", label: "Inspect memories table", prompt: "@cloudsql Query the latest rows from my memories table in Cloud SQL" },
  ],
  settingsSchema: [
    {
      key: "defaultTable",
      label: "Default Table to Inspect",
      type: "select",
      defaultValue: "memories",
      options: [
        { label: "Memories", value: "memories" },
        { label: "Projects", value: "projects" },
        { label: "Chat Sessions", value: "chat_sessions" },
        { label: "Contacts", value: "contacts" },
        { label: "Usage Logs", value: "usage_logs" },
      ],
    },
    {
      key: "maxRowsPreview",
      label: "Max Rows Returned",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 50,
    },
    {
      key: "showLatencyMs",
      label: "Include Query Latency (ms)",
      type: "toggle",
      defaultValue: true,
    },
    {
      key: "allowCustomReadQuery",
      label: "Allow Read-Only SELECT Schema Queries",
      type: "toggle",
      defaultValue: true,
    },
  ],
  tools: [
    {
      name: "cloudsql_overview",
      description: "Check live Cloud SQL PostgreSQL connection status, version, latency, tables, and user record counts.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {},
      },
      execute: async (_args, ctx) => {
        const data = await sqlFetch<Record<string, unknown>>("/api/plugins/cloudsql/overview");
        if (!ctx.settings.showLatencyMs) {
          delete data.latencyMs;
        }
        return {
          summary: `Cloud SQL connected (${String(data.database || "postgres")})`,
          toolResponse: data,
        };
      },
    },
    {
      name: "cloudsql_query_table",
      description: "Query rows from one of your saved PostgreSQL tables (memories, projects, chat_sessions, contacts, usage_logs).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          table: { type: "string", description: "Table name: memories, projects, chat_sessions, contacts, or usage_logs." },
          limit: { type: "number", description: "Max rows to return (up to 50)." },
        },
      },
      execute: async (args, ctx) => {
        const table = String(args.table || ctx.settings.defaultTable || "memories");
        const limit = Number(args.limit || ctx.settings.maxRowsPreview || 20);
        const data = await sqlFetch<{ ok: boolean; table: string; rowCount: number; rows: unknown[] }>(
          "/api/plugins/cloudsql/query",
          {
            method: "POST",
            body: JSON.stringify({ table, limit }),
          }
        );
        return {
          summary: `Queried ${data.rowCount} row(s) from ${data.table}`,
          toolResponse: data,
        };
      },
    },
    {
      name: "cloudsql_run_readonly_select",
      description: "Run a safe single read-only SELECT SQL query (schema inspection / admin reads, confirmation required).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          sqlQuery: { type: "string", description: "Single SELECT statement." },
        },
        required: ["sqlQuery"],
      },
      previewBuilder: (args) => ({
        title: "Execute Read-Only Cloud SQL SELECT?",
        description: "Verify the SQL query before running against PostgreSQL.",
        payloadPreview: String(args.sqlQuery || ""),
      }),
      execute: async (args, ctx) => {
        if (!ctx.settings.allowCustomReadQuery) {
          return {
            toolResponse: {
              ok: false,
              error: "Custom read-only SELECT queries are disabled in Cloud SQL Plugin Settings.",
            },
          };
        }
        const limit = Number(ctx.settings.maxRowsPreview || 20);
        const data = await sqlFetch<{ ok: boolean; rowCount: number; rows: unknown[] }>(
          "/api/plugins/cloudsql/query",
          {
            method: "POST",
            body: JSON.stringify({ sqlQuery: String(args.sqlQuery || ""), limit }),
          }
        );
        return {
          summary: `SQL returned ${data.rowCount} row(s)`,
          toolResponse: data,
        };
      },
    },
  ],
};
