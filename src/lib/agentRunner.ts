import {
  AgentTier,
  executeDesktopToolCall,
  getAgentToolTier,
  recordAgentAuditStep,
} from "./desktopBridge";
import { isDesktopToolName } from "./desktopTools";

export type AgentStepStatus =
  | "pending"
  | "running"
  | "awaiting_confirm"
  | "completed"
  | "skipped"
  | "failed"
  | "stopped";

export type AgentStepTool =
  | "desktop_list_dir"
  | "desktop_read_file"
  | "desktop_find_files"
  | "desktop_organize_dir"
  | "desktop_move_path"
  | "desktop_delete_path"
  | "desktop_write_file"
  | "desktop_open_path"
  | "desktop_open_app"
  | "desktop_open_url"
  | "desktop_web_search"
  | "desktop_screen_read"
  | "desktop_screen_context"
  | "desktop_clipboard_read"
  | "desktop_clipboard_write"
  | "desktop_list_windows"
  | "desktop_focus_window"
  | "desktop_window_control"
  | "desktop_volume"
  | "desktop_media"
  | "desktop_notify"
  | "desktop_type_text"
  | "desktop_press_key"
  | "desktop_run_shell"
  | "web_research"
  | "ai_synthesize";

export interface AgentPlanStep {
  id: string;
  index: number;
  title: string;
  tool: AgentStepTool;
  args: Record<string, unknown>;
  tier: AgentTier;
  reason: string;
  status: AgentStepStatus;
  output?: string;
  data?: Record<string, unknown>;
  auditId?: string;
  error?: string;
  durationMs?: number;
}

export interface AgentTaskPlan {
  taskId: string;
  goal: string;
  summary: string;
  maxSteps: number;
  timeoutSec: number;
  createdAt: string;
  steps: AgentPlanStep[];
}

export type Tier2ConfirmDecision = "approve" | "skip" | "stop";

export type RunAiTextFn = (
  prompt: string,
  options?: { enableWebGrounding?: boolean; signal?: AbortSignal }
) => Promise<string>;

const ALLOWED_AGENT_TOOLS = new Set<string>([
  "desktop_list_dir",
  "desktop_read_file",
  "desktop_find_files",
  "desktop_organize_dir",
  "desktop_move_path",
  "desktop_delete_path",
  "desktop_write_file",
  "desktop_open_path",
  "desktop_open_app",
  "desktop_open_url",
  "desktop_web_search",
  "desktop_screen_read",
  "desktop_screen_context",
  "desktop_clipboard_read",
  "desktop_clipboard_write",
  "desktop_list_windows",
  "desktop_focus_window",
  "desktop_window_control",
  "desktop_volume",
  "desktop_media",
  "desktop_notify",
  "desktop_type_text",
  "desktop_press_key",
  "desktop_run_shell",
  "web_research",
  "ai_synthesize",
]);

function slugifyTopic(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return clean || "research-notes";
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

interface PlannedStepDraft {
  title: string;
  tool: AgentStepTool;
  args: Record<string, unknown>;
  reason: string;
}

function buildFallbackPlanSteps(
  goal: string,
  maxSteps: number
): PlannedStepDraft[] {
  const low = goal.toLowerCase();

  if (/\b(organize|sort|clean\s*up)\b/.test(low) && /\b(download|desktop|document|folder|files|type)\b/.test(low)) {
    const folder = low.includes("desktop")
      ? "~/Desktop"
      : low.includes("document")
        ? "~/Documents"
        : "~/Downloads";
    const steps: PlannedStepDraft[] = [
      {
        title: `Preview file categories in ${folder}`,
        tool: "desktop_organize_dir",
        args: { path: folder, dry_run: true },
        reason: "Tier 0 dry-run preview shows exact moves before modifying any files.",
      },
      {
        title: `Organize ${folder} files into type folders`,
        tool: "desktop_organize_dir",
        args: { path: folder, dry_run: false },
        reason: "Moves files by type into Documents/Images/Videos/Audio/Archives/Code/Installers (batch undoable).",
      },
      {
        title: "Verify organized directory & send notification",
        tool: "desktop_notify",
        args: { title: "MAYRA Agent", message: `Finished organizing ${folder}` },
        reason: "Notifies you on Kali desktop when folder organization is complete.",
      },
    ];
    return steps.slice(0, maxSteps);
  }

  if (/\b(pdf|pdfs|find|search|locate|list)\b/.test(low)) {
    const isPdf = /\bpdf\b/i.test(low);
    const topicMatch = goal.match(/\b(?:about|for|on|named|matching)\s+([a-z0-9 _.-]{2,40})/i);
    const query = topicMatch ? topicMatch[1].trim() : "";
    const folder = low.includes("download")
      ? "~/Downloads"
      : low.includes("document")
        ? "~/Documents"
        : "~";
    const steps: PlannedStepDraft[] = [
      {
        title: `Search ${folder} for ${isPdf ? "PDFs" : "matching files"}${query ? ` (${query})` : ""}`,
        tool: "desktop_find_files",
        args: {
          root: folder,
          query,
          extensions: isPdf ? ".pdf" : "",
          search_content: true,
          max_results: 60,
        },
        reason: "Tier 0 recursive search inside your Kali home directory.",
      },
      {
        title: "Format clean summary list of matching files",
        tool: "ai_synthesize",
        args: {
          instruction: `Summarize the found files clearly for the user's goal "${goal}". Include full file paths, sizes, and any matched snippets:\n\n{{previous_output}}`,
        },
        reason: "Organizes the search results into a readable summary.",
      },
    ];
    return steps.slice(0, maxSteps);
  }

  if (/\b(research|notes|note|summary|report|save)\b/.test(low)) {
    const topic = goal
      .replace(/\b(research|and|save|notes|note|about|on|for|to|documents|file|please|karo)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || goal;
    const outPath = `~/Documents/${slugifyTopic(topic)}-notes.md`;
    const steps: PlannedStepDraft[] = [
      {
        title: `Research "${topic.slice(0, 48)}"`,
        tool: "web_research",
        args: {
          query: `Research thoroughly and write structured markdown study notes with headings, key facts, examples, and takeaways for: ${goal}`,
        },
        reason: "Tier 0 AI + web grounding research step.",
      },
      {
        title: `Save notes to ${outPath}`,
        tool: "desktop_write_file",
        args: {
          path: outPath,
          content: `# Notes: ${topic}\n\n{{previous_output}}\n`,
          append: false,
        },
        reason: "Tier 2 local file write in ~/Documents (requires confirmation; undoable).",
      },
      {
        title: "Send desktop completion notification",
        tool: "desktop_notify",
        args: { title: "MAYRA Agent", message: `Saved research notes to ${outPath}` },
        reason: "Tier 1 notification when notes are saved.",
      },
    ];
    return steps.slice(0, maxSteps);
  }

  const steps: PlannedStepDraft[] = [
    {
      title: "Inspect home directory overview",
      tool: "desktop_list_dir",
      args: { path: "~" },
      reason: "Tier 0 check of available folders in home directory.",
    },
    {
      title: "Generate structured answer & action plan",
      tool: "web_research",
      args: {
        query: `Help accomplish this user goal concisely and clearly, incorporating any local context below:\nGoal: ${goal}\nLocal context:\n{{previous_output}}`,
      },
      reason: "Tier 0 synthesis step.",
    },
  ];
  return steps.slice(0, maxSteps);
}

export async function generateAgentPlan(params: {
  goal: string;
  maxSteps: number;
  timeoutSec: number;
  runAiText: RunAiTextFn;
  signal?: AbortSignal;
}): Promise<AgentTaskPlan> {
  const goal = params.goal.trim();
  const maxSteps = Math.max(1, Math.min(25, Math.round(params.maxSteps || 12)));
  const timeoutSec = Math.max(15, Math.min(600, Math.round(params.timeoutSec || 180)));
  const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const plannerPrompt = `You are MAYRA's Kali Linux Agent Planner. Convert the user's goal into a numbered step-by-step execution plan (max ${maxSteps} steps) using ONLY the allowed tools below.

USER GOAL:
${goal}

ALLOWED TOOLS & EXACT ARGS:
- desktop_list_dir (Tier 0): { "path": "~/Downloads" }
- desktop_read_file (Tier 0): { "path": "~/Documents/file.txt" }
- desktop_find_files (Tier 0): { "root": "~", "query": "...", "extensions": ".pdf", "search_content": true, "max_results": 60 }
- desktop_organize_dir (Tier 0 if dry_run=true, Tier 2 if dry_run=false): { "path": "~/Downloads", "dry_run": true }
- desktop_screen_context (Tier 0): { "include_image": false }
- desktop_clipboard_read (Tier 0): {}
- desktop_list_windows (Tier 0): {}
- web_research (Tier 0): { "query": "detailed research question" }
- ai_synthesize (Tier 0): { "instruction": "summarize/format {{previous_output}}" }
- desktop_open_app (Tier 1): { "name": "firefox" }
- desktop_open_path (Tier 1): { "path": "~/Downloads" }
- desktop_open_url (Tier 1): { "url": "https://..." }
- desktop_web_search (Tier 1): { "query": "...", "engine": "google" }
- desktop_focus_window (Tier 1): { "title": "..." }
- desktop_volume (Tier 1): { "action": "up|down|mute|set", "value": 50 }
- desktop_media (Tier 1): { "action": "play_pause|next|prev" }
- desktop_notify (Tier 1): { "title": "MAYRA Agent", "message": "..." }
- desktop_move_path (Tier 2): { "src": "~/...", "dst": "~/..." }
- desktop_delete_path (Tier 2, Trash-only): { "path": "~/..." }
- desktop_write_file (Tier 2): { "path": "~/Documents/notes.md", "content": "{{previous_output}}", "append": false }
- desktop_clipboard_write (Tier 2): { "text": "{{previous_output}}" }
- desktop_type_text (Tier 2): { "text": "..." }
- desktop_press_key (Tier 2): { "key": "Return" }
- desktop_run_shell (Tier 2): { "command": "..." }

RULES:
1. Return STRICT JSON ONLY (no markdown prose outside JSON):
{
  "summary": "1-sentence overview of the plan",
  "steps": [
    {
      "title": "Short step title",
      "tool": "allowed_tool_name",
      "args": { },
      "reason": "Why this step is needed"
    }
  ]
}
2. Use "{{previous_output}}" inside string args whenever a step needs output from the preceding step (e.g., saving web_research notes with desktop_write_file or summarizing desktop_find_files results with ai_synthesize).
3. For organizing folders, ALWAYS include a dry_run: true preview step before dry_run: false.
4. Keep paths inside ~ (home directory) like ~/Downloads or ~/Documents.
5. Never invent tools outside the list. Max ${maxSteps} steps.`;

  let summary = `Execution plan for: ${goal}`;
  let rawSteps: Array<{
    title: string;
    tool: AgentStepTool;
    args: Record<string, unknown>;
    reason: string;
  }> = [];

  try {
    const rawResponse = await params.runAiText(plannerPrompt, {
      enableWebGrounding: false,
      signal: params.signal,
    });
    const parsed = JSON.parse(stripJsonCodeFence(rawResponse)) as {
      summary?: string;
      steps?: Array<{
        title?: string;
        tool?: string;
        args?: Record<string, unknown>;
        reason?: string;
      }>;
    };

    if (typeof parsed.summary === "string" && parsed.summary.trim()) {
      summary = parsed.summary.trim();
    }
    if (Array.isArray(parsed.steps)) {
      for (const s of parsed.steps) {
        const toolName = String(s?.tool || "").trim();
        if (!ALLOWED_AGENT_TOOLS.has(toolName)) continue;
        rawSteps.push({
          title: String(s?.title || toolName).trim(),
          tool: toolName as AgentStepTool,
          args: s?.args && typeof s.args === "object" && !Array.isArray(s.args) ? s.args : {},
          reason: String(s?.reason || "Planned step").trim(),
        });
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    // Fall back to deterministic structured plan if JSON parse fails
  }

  if (rawSteps.length === 0) {
    rawSteps = buildFallbackPlanSteps(goal, maxSteps);
  }

  const bounded = rawSteps.slice(0, maxSteps);
  const steps: AgentPlanStep[] = bounded.map((s, idx) => ({
    id: `${taskId}-step-${idx + 1}`,
    index: idx + 1,
    title: s.title,
    tool: s.tool,
    args: s.args,
    tier: getAgentToolTier(s.tool, s.args),
    reason: s.reason,
    status: "pending",
  }));

  return {
    taskId,
    goal,
    summary,
    maxSteps,
    timeoutSec,
    createdAt: new Date().toISOString(),
    steps,
  };
}

function substitutePreviousOutput(
  args: Record<string, unknown>,
  previousOutput: string
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args || {})) {
    if (typeof v === "string") {
      out[k] = v.replace(/\{\{previous_output\}\}/g, previousOutput);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function formatDesktopStepOutput(
  tool: string,
  resp: Record<string, unknown>
): string {
  if (tool === "desktop_find_files") {
    const files = Array.isArray(resp.files) ? (resp.files as Array<Record<string, unknown>>) : [];
    if (files.length === 0) {
      return `No matching files found in ${String(resp.root || "~")} (scanned ${String(resp.scanned_files ?? 0)} files).`;
    }
    const lines = files.slice(0, 40).map((f) => {
      const snippet = f.snippet ? ` — "${String(f.snippet)}"` : "";
      return `• ${String(f.path || f.name)} (${String(f.size ?? 0)} B)${snippet}`;
    });
    return `Found ${files.length} file(s):\n${lines.join("\n")}`;
  }

  if (tool === "desktop_organize_dir") {
    const cats = (resp.categories || {}) as Record<string, number>;
    const catSummary = Object.entries(cats)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
    if (resp.dry_run) {
      return `Dry-run preview for ${String(resp.path)}: ${String(resp.count ?? 0)} file(s) would be organized (${catSummary || "none"}).`;
    }
    return `Organized ${String(resp.moved_count ?? 0)} file(s) in ${String(resp.path)} (${catSummary || "none"}).`;
  }

  if (tool === "desktop_list_dir") {
    const items = Array.isArray(resp.items) ? (resp.items as Array<Record<string, unknown>>) : [];
    const lines = items.slice(0, 40).map((i) => `${i.type === "dir" ? "[DIR]" : "[FILE]"} ${String(i.name)}`);
    return `Directory ${String(resp.path || "")} (${items.length} items):\n${lines.join("\n")}`;
  }

  if (tool === "desktop_read_file") {
    return String(resp.content || resp.text || "");
  }

  if (tool === "desktop_delete_path") {
    return `Moved safely to trash: ${String(resp.original_path || "")} -> ${String(resp.trash_path || "")}`;
  }

  if (tool === "desktop_move_path") {
    return `Moved: ${String(resp.src || "")} -> ${String(resp.dst || "")}`;
  }

  if (tool === "desktop_write_file") {
    return `Wrote ${String(resp.chars ?? 0)} chars to ${String(resp.path || "")}`;
  }

  if (tool === "desktop_screen_read" || tool === "desktop_screen_context") {
    return String(resp.text || "Screenshot captured (no OCR text detected).");
  }

  if (tool === "desktop_clipboard_read") {
    return String(resp.text || "");
  }

  return JSON.stringify(resp, null, 2).slice(0, 1800);
}

export async function executeAgentPlan(params: {
  plan: AgentTaskPlan;
  signal: AbortSignal;
  onUpdate: (plan: AgentTaskPlan) => void;
  requestTier2Confirm: (step: AgentPlanStep) => Promise<Tier2ConfirmDecision>;
  runAiText: RunAiTextFn;
}): Promise<{
  plan: AgentTaskPlan;
  status: "completed" | "stopped" | "timed_out" | "failed";
  error?: string;
}> {
  let working: AgentTaskPlan = {
    ...params.plan,
    steps: params.plan.steps.map((s) => ({ ...s, status: "pending" as AgentStepStatus })),
  };
  params.onUpdate(working);

  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutMs = Math.max(15, params.plan.timeoutSec || 180) * 1000;
  const timer = window.setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);

  const onParentAbort = () => timeoutController.abort();
  params.signal.addEventListener("abort", onParentAbort, { once: true });

  let previousOutput = "";
  let stopRequested = false;

  const updateStep = (idx: number, patch: Partial<AgentPlanStep>) => {
    working = {
      ...working,
      steps: working.steps.map((st, i) => (i === idx ? { ...st, ...patch } : st)),
    };
    params.onUpdate(working);
  };

  try {
    const limit = Math.min(working.steps.length, Math.max(1, working.maxSteps || 12));
    for (let i = 0; i < limit; i++) {
      if (timeoutController.signal.aborted || params.signal.aborted) {
        stopRequested = true;
        break;
      }

      const step = working.steps[i];
      const resolvedArgs = substitutePreviousOutput(step.args || {}, previousOutput);
      const enforcedTier = getAgentToolTier(step.tool, resolvedArgs);

      if (enforcedTier === 2) {
        updateStep(i, { status: "awaiting_confirm", args: resolvedArgs, tier: 2 });
        const decision = await params.requestTier2Confirm({
          ...step,
          args: resolvedArgs,
          tier: 2,
          status: "awaiting_confirm",
        });

        if (timeoutController.signal.aborted || params.signal.aborted || decision === "stop") {
          updateStep(i, {
            status: "stopped",
            error: "Stopped at Tier 2 confirmation gate.",
          });
          stopRequested = true;
          break;
        }
        if (decision === "skip") {
          updateStep(i, {
            status: "skipped",
            output: "Skipped by user at Tier 2 confirmation.",
          });
          await recordAgentAuditStep({
            endpoint: `/${step.tool.replace(/^desktop_/, "")}`,
            tier: 2,
            status: "skipped",
            summary: `User skipped Tier 2 step: ${step.title}`,
            task_id: working.taskId,
            step_index: step.index,
          });
          continue;
        }
      }

      const started = performance.now();
      updateStep(i, { status: "running", args: resolvedArgs, tier: enforcedTier });

      try {
        if (step.tool === "web_research" || step.tool === "ai_synthesize") {
          const promptText =
            step.tool === "web_research"
              ? String(resolvedArgs.query || resolvedArgs.prompt || working.goal)
              : String(resolvedArgs.instruction || resolvedArgs.prompt || previousOutput || working.goal);
          const aiOutput = await params.runAiText(promptText, {
            enableWebGrounding: step.tool === "web_research",
            signal: timeoutController.signal,
          });
          const elapsed = Math.round(performance.now() - started);
          previousOutput = aiOutput;
          const auditRes = await recordAgentAuditStep({
            endpoint: `/${step.tool}`,
            tier: 0,
            status: "ok",
            summary: `${step.title}: ${aiOutput.slice(0, 120)}`,
            task_id: working.taskId,
            step_index: step.index,
          });
          updateStep(i, {
            status: "completed",
            output: aiOutput,
            durationMs: elapsed,
            auditId: auditRes.data?.entry?.id,
          });
          continue;
        }

        if (!isDesktopToolName(step.tool)) {
          throw new Error(`Unsupported agent tool: ${step.tool}`);
        }

        const execRes = await executeDesktopToolCall(step.tool, resolvedArgs, {
          taskId: working.taskId,
          stepIndex: step.index,
          // Tier 2 was just explicitly confirmed above in the Agent Executor gate
          skipConfirm: enforcedTier === 2,
        });
        const elapsed = Math.round(performance.now() - started);
        const resp = execRes.toolResponse || {};

        if (resp.ok === false || execRes.action.verified === false) {
          const errMsg = String(resp.error || execRes.action.subtitle || "Step failed");
          updateStep(i, {
            status: "failed",
            error: errMsg,
            durationMs: elapsed,
            data: resp,
          });
          return { plan: working, status: "failed", error: errMsg };
        }

        const formatted = formatDesktopStepOutput(step.tool, resp);
        previousOutput = formatted;
        updateStep(i, {
          status: "completed",
          output: formatted,
          data: resp,
          auditId: typeof resp.audit_id === "string" ? resp.audit_id : undefined,
          durationMs: elapsed,
        });
      } catch (stepErr: unknown) {
        const isAbort =
          (stepErr instanceof DOMException && stepErr.name === "AbortError") ||
          timeoutController.signal.aborted;
        const msg = isAbort
          ? timedOut
            ? `Task timed out after ${working.timeoutSec}s.`
            : "Agent stopped by user."
          : stepErr instanceof Error
            ? stepErr.message
            : String(stepErr);
        updateStep(i, {
          status: isAbort ? "stopped" : "failed",
          error: msg,
          durationMs: Math.round(performance.now() - started),
        });
        if (isAbort) {
          stopRequested = true;
          break;
        }
        return { plan: working, status: "failed", error: msg };
      }
    }

    if (stopRequested || timedOut || params.signal.aborted) {
      working = {
        ...working,
        steps: working.steps.map((st) =>
          st.status === "pending" || st.status === "running" || st.status === "awaiting_confirm"
            ? { ...st, status: "stopped" }
            : st
        ),
      };
      params.onUpdate(working);
      return {
        plan: working,
        status: timedOut ? "timed_out" : "stopped",
        error: timedOut ? `Task timed out after ${working.timeoutSec}s.` : "Stopped by user.",
      };
    }

    return { plan: working, status: "completed" };
  } finally {
    window.clearTimeout(timer);
    params.signal.removeEventListener("abort", onParentAbort);
  }
}
