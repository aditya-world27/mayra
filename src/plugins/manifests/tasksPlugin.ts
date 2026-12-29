import { SERVICE_MIN_SCOPES, getWorkspaceAccessTokenSync, hasServiceScopes } from "../../lib/workspaceAuth";
import {
  createTask,
  deleteTask,
  listTaskLists,
  listTasks,
  toggleTaskCompleted,
} from "../../lib/workspaceApi";
import { PluginManifest } from "../types";

function requireTasksToken(): string {
  const token = getWorkspaceAccessTokenSync();
  if (!token || !hasServiceScopes("tasks")) {
    throw new Error(
      "Google Tasks is not connected. Open Plugins -> Google Tasks -> Connect first."
    );
  }
  return token;
}

export const tasksPlugin: PluginManifest = {
  id: "tasks",
  name: "Google Tasks",
  iconKey: "CheckSquare",
  category: "Productivity",
  description: "View task lists, add reminders, complete tasks, and sync with Productivity Center.",
  version: "1.0.0",
  isBuiltin: true,
  pageId: "g_tasks",
  googleServiceId: "tasks",
  requiredScopes: SERVICE_MIN_SCOPES.tasks,
  permissionsSummary: [
    "Read task lists & to-do items",
    "Create, complete, or delete Google Tasks",
  ],
  dataDisclosure: {
    reads: "Google Task lists, task titles, notes, due dates & completion status",
    writes: "Adds, toggles completion, or deletes Google Tasks",
    sentToModel: "Task titles, due dates & notes retrieved during chat",
  },
  settingsSchema: [
    {
      key: "defaultListId",
      label: "Default task list ID",
      type: "text",
      defaultValue: "@default",
      description: "Target Google Tasks list ID (`@default` uses your primary list).",
    },
    {
      key: "showCompleted",
      label: "Include completed tasks by default",
      type: "toggle",
      defaultValue: false,
    },
    {
      key: "autoSyncProductivity",
      label: "Auto-show Productivity sync hints",
      type: "toggle",
      defaultValue: true,
    },
  ],
  quickActions: [
    {
      id: "tasks_pending",
      label: "Pending Tasks",
      prompt: "@tasks Show all my pending tasks right now.",
    },
    {
      id: "tasks_lists",
      label: "Task Lists",
      prompt: "@tasks List all my Google Task lists.",
    },
  ],
  tools: [
    {
      name: "tasks_list_lists",
      description: "List all Google Task lists belonging to the user.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {},
      },
      async execute() {
        const token = requireTasksToken();
        const lists = await listTaskLists(token);
        return {
          summary: `Loaded ${lists.length} task list(s)`,
          toolResponse: { ok: true, lists },
        };
      },
    },
    {
      name: "tasks_list_tasks",
      description: "List tasks inside a Google Task list (defaults to @default).",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          taskListId: { type: "string", description: "Task list ID (defaults to @default)" },
          includeCompleted: { type: "boolean", description: "Include already completed tasks" },
        },
      },
      async execute(args, ctx) {
        const token = requireTasksToken();
        const listId = String(args.taskListId || ctx.settings.defaultListId || "@default");
        const includeCompleted =
          args.includeCompleted !== undefined
            ? Boolean(args.includeCompleted)
            : Boolean(ctx.settings.showCompleted);
        const all = await listTasks(token, listId);
        const tasks = includeCompleted ? all : all.filter((t) => t.status !== "completed");
        return {
          summary: `Loaded ${tasks.length} task(s)`,
          toolResponse: { ok: true, taskListId: listId, tasks },
        };
      },
    },
    {
      name: "tasks_create_task",
      description: "Create a new Google Task in the user's task list.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Task title" },
          notes: { type: "string", description: "Optional task description/notes" },
          dueDate: { type: "string", description: "Optional due date (YYYY-MM-DD)" },
          taskListId: { type: "string", description: "Target task list ID" },
        },
        required: ["title"],
      },
      async execute(args, ctx) {
        const token = requireTasksToken();
        const listId = String(args.taskListId || ctx.settings.defaultListId || "@default");
        const created = await createTask(token, listId, {
          title: String(args.title || "New Task"),
          notes: args.notes ? String(args.notes) : undefined,
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
        });
        return {
          summary: `Created task "${created.title}"`,
          toolResponse: { ok: true, task: created },
        };
      },
    },
    {
      name: "tasks_toggle_task",
      description: "Mark a Google Task as completed or pending.",
      riskTier: "reversible",
      parameters: {
        type: "object",
        properties: {
          taskId: { type: "string", description: "Google Task ID" },
          completed: { type: "boolean", description: "True to mark completed, false for pending" },
          taskListId: { type: "string", description: "Task list ID (defaults to @default)" },
        },
        required: ["taskId", "completed"],
      },
      async execute(args, ctx) {
        const token = requireTasksToken();
        const listId = String(args.taskListId || ctx.settings.defaultListId || "@default");
        const updated = await toggleTaskCompleted(
          token,
          listId,
          String(args.taskId || ""),
          Boolean(args.completed)
        );
        return {
          summary: `Marked task ${args.completed ? "completed" : "pending"}`,
          toolResponse: { ok: true, task: updated },
        };
      },
    },
    {
      name: "tasks_delete_task",
      description: "Delete a Google Task by taskId (requires confirmation).",
      riskTier: "confirm-required",
      parameters: {
        type: "object",
        properties: {
          taskId: { type: "string", description: "Google Task ID to delete" },
          taskListId: { type: "string", description: "Task list ID (defaults to @default)" },
        },
        required: ["taskId"],
      },
      previewBuilder(args) {
        return {
          title: "Delete Google Task?",
          description: "Permanently deletes this task from your Google Task list.",
          payloadPreview: `Task ID: ${String(args.taskId || "")}`,
          destructive: true,
        };
      },
      async execute(args, ctx) {
        const token = requireTasksToken();
        const listId = String(args.taskListId || ctx.settings.defaultListId || "@default");
        const taskId = String(args.taskId || "");
        await deleteTask(token, listId, taskId);
        return {
          summary: `Deleted task ${taskId.slice(0, 12)}`,
          toolResponse: { ok: true, deletedId: taskId },
        };
      },
    },
  ],
};
