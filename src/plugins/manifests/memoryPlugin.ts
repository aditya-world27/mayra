import { MemoryItem } from "../../types/mayra";
import { PluginManifest } from "../types";

export interface MemoryPluginBridge {
  getMemories: () => MemoryItem[];
  addMemory: (key: string, text: string, category: MemoryItem["category"]) => void;
  deleteMemory: (id: string) => void;
}

let memoryBridge: MemoryPluginBridge | null = null;

export function registerPluginMemoryBridge(bridge: MemoryPluginBridge | null): void {
  memoryBridge = bridge;
}

export const memoryPlugin: PluginManifest = {
  id: "memory",
  name: "MAYRA Memory",
  iconKey: "memory",
  category: "Productivity",
  description: "Search, save, and manage personal facts, coding preferences, and learning notes remembered by MAYRA.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "memory",
  requiredScopes: ["memory:read_write"],
  permissionsSummary: [
    "Search and list saved personal facts",
    "Save new facts or delete entries (delete requires confirmation)",
  ],
  dataDisclosure: {
    reads: "Saved MAYRA Memory entries",
    writes: "Adds or deletes personal memory items",
    sentToModel: "Matched memory facts queried during chat",
  },
  quickActions: [
    { id: "memory_list", label: "List saved memories", prompt: "@memory List my saved MAYRA memories" },
    { id: "memory_save", label: "Remember preference", prompt: "@memory Remember that my primary Linux OS is Kali XFCE" },
  ],
  settingsSchema: [
    {
      key: "defaultCategory",
      label: "Default Memory Category",
      type: "select",
      defaultValue: "Personal",
      options: [
        { label: "Personal", value: "Personal" },
        { label: "Preference", value: "Preference" },
        { label: "Learning", value: "Learning" },
        { label: "Goal", value: "Goal" },
        { label: "Work", value: "Work" },
      ],
    },
    {
      key: "maxRecallCount",
      label: "Max Memories Returned per Query",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 100,
    },
    {
      key: "allowAutoSave",
      label: "Allow AI Auto-Memory Extraction",
      type: "toggle",
      defaultValue: true,
    },
  ],
  tools: [
    {
      name: "memory_list",
      description: "List or search saved facts in MAYRA Memory.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional search keyword." },
        },
      },
      execute: async (args, ctx) => {
        const list = memoryBridge ? memoryBridge.getMemories() : [];
        const q = String(args.query || "").trim().toLowerCase();
        const filtered = q
          ? list.filter((m) => m.key.toLowerCase().includes(q) || m.text.toLowerCase().includes(q))
          : list;
        const limit = Number(ctx.settings.maxRecallCount || 20);
        return {
          summary: `Found ${filtered.length} memory entry(ies)`,
          toolResponse: { ok: true, count: filtered.length, memories: filtered.slice(0, limit) },
        };
      },
    },
    {
      name: "memory_save",
      description: "Save a new fact or preference into MAYRA Memory.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          key: { type: "string", description: "Short key label, e.g. fav_editor" },
          text: { type: "string", description: "Fact to remember." },
          category: { type: "string", description: "Personal, Preference, Learning, Goal, or Work." },
        },
        required: ["key", "text"],
      },
      execute: async (args, ctx) => {
        if (!memoryBridge) {
          return { toolResponse: { ok: false, error: "Memory bridge is not initialized." } };
        }
        const category = String(args.category || ctx.settings.defaultCategory || "Personal") as MemoryItem["category"];
        memoryBridge.addMemory(String(args.key || "fact"), String(args.text || ""), category);
        return {
          summary: `Saved memory [${category}] ${args.key}`,
          toolResponse: { ok: true, key: args.key, category },
        };
      },
    },
    {
      name: "memory_delete",
      description: "Delete a saved memory entry by ID (confirmation required).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "Memory item ID." },
        },
        required: ["id"],
      },
      previewBuilder: (args) => ({
        title: "Delete Saved Memory?",
        description: "Confirm removing this entry from MAYRA Memory.",
        payloadPreview: `Memory ID: ${String(args.id || "")}`,
        destructive: true,
      }),
      execute: async (args) => {
        if (!memoryBridge) {
          return { toolResponse: { ok: false, error: "Memory bridge is not initialized." } };
        }
        memoryBridge.deleteMemory(String(args.id || ""));
        return {
          summary: `Deleted memory ${args.id}`,
          toolResponse: { ok: true, deletedId: args.id },
        };
      },
    },
  ],
};
