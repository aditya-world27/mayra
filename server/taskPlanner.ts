import { GoogleGenAI, Type } from "@google/genai";
import type { AgentTraceStep, ExecutionPlan, PlannedTaskStep } from "../src/types/mayra.ts";

export interface PlanBuildOptions {
  message: string;
  geminiClient?: GoogleGenAI | null;
  groqApiKey?: string | null;
  preferredProvider?: "gemini" | "groq";
  hasImage?: boolean;
}

const VALID_TOOLS = new Set([
  "search_web",
  "read_webpage",
  "play_youtube_song",
  "control_media",
  "send_whatsapp_message",
  "compose_smart_document",
  "desktop_app_control",
  "desktop_input_control",
  "system_volume_control",
  "file_manager",
  "capture_and_analyze_screen",
  "get_world_time",
  "save_memory",
  "manage_my_life",
  "request_permission",
  "navigate_app",
  "open_interactive_map",
]);

interface ClausePattern {
  pattern: RegExp;
  toolHint: string;
  buildTitle: (clause: string) => string;
  buildArgsHint?: (clause: string) => Record<string, unknown> | undefined;
}

const CLAUSE_PATTERNS: ClausePattern[] = [
  {
    pattern: /\b(add\s+.+?\b(?:at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|every\s*day|daily|routine)|my\s+life|add\s+(?:a\s+)?(?:goal|milestone|roadmap|routine)|progress\s+report|mark\s+.+?\bdone)\b/i,
    toolHint: "manage_my_life",
    buildTitle: (c) =>
      /\breport\b/i.test(c)
        ? "Generate My Life Progress Report"
        : /\bgoal\b/i.test(c)
          ? "Update My Goals"
          : /\bmilestone|roadmap\b/i.test(c)
            ? "Update Career Roadmap"
            : "Add / Update Daily Routine & Reminder",
  },
  {
    pattern: /\b(capture screen|screenshot|look at screen|inspect screen|what('?s| is) on (my )?screen|ocr)\b/i,
    toolHint: "capture_and_analyze_screen",
    buildTitle: () => "Capture & Analyze Screen",
  },
  {
    pattern: /\b(search google|google search|search web|search for|google)\b/i,
    toolHint: "search_web",
    buildTitle: (c) => {
      const cleaned = c
        .replace(/^.*?\b(search google|google search|search web|search for|google)\b\s*(for|about)?/i, "")
        .replace(/[,.;:]+$/g, "")
        .trim();
      return cleaned ? `Search Google: ${cleaned.slice(0, 42)}` : "Search Google";
    },
  },
  {
    pattern: /https?:\/\/\S+|\b(read|summarize|open)\s+(this\s+)?(webpage|website|article|url|link|page)\b/i,
    toolHint: "read_webpage",
    buildTitle: (c) => {
      const urlMatch = c.match(/https?:\/\/\S+/i);
      return urlMatch ? `Read Webpage (${urlMatch[0].slice(0, 36)})` : "Read & Summarize Webpage";
    },
  },
  {
    pattern: /\b(open\s+youtube|play\s+(?:a\s+|the\s+)?(?:song|music|video|track)|play\s+.+\s+(?:song|video|music|track|on\s+youtube))\b/i,
    toolHint: "play_youtube_song",
    buildTitle: (c) => {
      const cleanClause = c.replace(/[,.;:]+$/g, "").trim();
      const songMatch = cleanClause.match(/\bplay\s+(?:the\s+)?(?:song\s+|video\s+|music\s+)?(.+?)(?:\s+on\s+youtube)?$/i);
      const q = songMatch?.[1]?.trim();
      if (/\bopen\s+youtube\b/i.test(cleanClause) && !/\bplay\b/i.test(cleanClause)) {
        return "Open YouTube";
      }
      return q ? `Play song: ${q.slice(0, 38)}` : "Open YouTube & Play Song";
    },
  },
  {
    pattern: /\b(pause|resume|stop\s+music|skip|next song|previous song|next track|previous track)\b/i,
    toolHint: "control_media",
    buildTitle: (c) => {
      if (/\bstop\b/i.test(c)) return "Stop Media Playback";
      if (/\bpause\b/i.test(c)) return "Pause Media Playback";
      if (/\bresume\b/i.test(c)) return "Resume Media Playback";
      if (/\bnext|skip\b/i.test(c)) return "Play Next Track";
      return "Play Previous Track";
    },
  },
  {
    pattern: /\b(volume|mute|unmute|louder|quieter|audio\s+device|output\s+device|mic\s+volume)\b/i,
    toolHint: "system_volume_control",
    buildTitle: (c) => {
      if (/\bunmute\b/i.test(c)) return "Unmute System Audio";
      if (/\bmute\b/i.test(c)) return "Mute System Audio";
      if (/\b(up|increase|louder)\b/i.test(c)) return "Increase System Volume";
      if (/\b(down|decrease|lower|quieter)\b/i.test(c)) return "Decrease System Volume";
      return "Adjust System Audio";
    },
  },
  {
    pattern: /\b(whatsapp|message|text)\s+[a-z0-9]+|\bmessage\b.*\bwhatsapp\b|\bsend\s+whatsapp\b/i,
    toolHint: "send_whatsapp_message",
    buildTitle: (c) => {
      const target = c.match(/\b(?:message|text|whatsapp)\s+(?:to\s+)?([A-Z][a-zA-Z0-9_-]{1,24}|[a-zA-Z0-9_-]{2,24})\b/i);
      return target ? `Send WhatsApp → ${target[1]}` : "Prepare WhatsApp Message";
    },
  },
  {
    pattern: /\b(write|draft|compose|create)\s+(an?\s+)?(email|application|letter|document|report|note)\b/i,
    toolHint: "compose_smart_document",
    buildTitle: (c) => {
      if (/email/i.test(c)) return "Draft Structured Email";
      if (/application|letter/i.test(c)) return "Draft Formal Application";
      return "Compose Structured Document";
    },
  },
  {
    pattern: /\b(open|launch|start|close|quit|switch\s+to)\s+(chrome|google chrome|firefox|vs ?code|vscode|terminal|files|file manager|vlc|spotify|calculator|app)\b|\brun\s+command\b/i,
    toolHint: "desktop_app_control",
    buildTitle: (c) => {
      const m = c.match(/\b(open|launch|start|close|quit|switch\s+to)\s+(chrome|google chrome|firefox|vs ?code|vscode|terminal|files|file manager|vlc|spotify|calculator|app)\b/i);
      return m ? `${/close|quit/i.test(m[1]) ? "Close" : "Open"} ${m[2]}` : "Control Desktop Application";
    },
  },
  {
    pattern: /\b(click|double[- ]click|right[- ]click|type|scroll|switch window|switch tab|minimize|maximize|go back|go forward|nav(?:igate)? back(?:ward)?|nav(?:igate)? forward|alt\+tab|show desktop)\b/i,
    toolHint: "desktop_input_control",
    buildTitle: (c) => {
      if (/back/i.test(c)) return "Navigate Backward";
      if (/forward/i.test(c)) return "Navigate Forward";
      if (/tab/i.test(c)) return "Switch Browser Tab";
      if (/minimize/i.test(c)) return "Minimize Active Window";
      if (/maximize/i.test(c)) return "Maximize Active Window";
      if (/click/i.test(c)) return "Click Target UI Element";
      if (/type/i.test(c)) return "Type Text into Active Window";
      if (/scroll/i.test(c)) return "Scroll Active Page";
      if (/desktop/i.test(c)) return "Show Desktop";
      return "Switch Active Window";
    },
  },
  {
    pattern: /\b(save|write|create|read|list|open|search|rename|move|organize)\s+(a\s+|my\s+)?(file|folder|directory|draft|downloads|desktop|documents|python project)\b|\bsave\s+(it|this|draft)\s+to\b/i,
    toolHint: "file_manager",
    buildTitle: (c) => {
      if (/\borganize\b/i.test(c)) return "Organize Folder Files";
      if (/\bsearch\b/i.test(c)) return "Search Files by Name";
      if (/\brename|move\b/i.test(c)) return "Rename / Move File";
      if (/\b(save|write|create)\b/i.test(c)) return "Save / Write Scoped File";
      if (/\bread\b/i.test(c)) return "Read Scoped File";
      return "Open / List Workspace Folder";
    },
  },
  {
    pattern: /\b(time in|current time|clock in|what time)\b/i,
    toolHint: "get_world_time",
    buildTitle: (c) => {
      const loc = c.match(/\btime\s+(?:in|at|for)\s+([a-zA-Z\s]{2,25})/i);
      return loc ? `Check World Time (${loc[1].trim()})` : "Check World Time";
    },
  },
  {
    pattern: /\b(remember|save\s+(?:this\s+)?(?:to\s+)?memory|note\s+that)\b/i,
    toolHint: "save_memory",
    buildTitle: () => "Save Fact to JSON Memory",
  },
  {
    pattern: /\b(go to|navigate to|open page)\s+(dashboard|chat|voice|history|memory|projects|profile|settings|integrations|map|myday|my day|goals|activity|productivity|linux|learning|intelligence|automation|files|commands)\b/i,
    toolHint: "navigate_app",
    buildTitle: (c) => {
      const p = c.match(/\b(dashboard|chat|voice|history|memory|projects|profile|settings|integrations|map|myday|my day|goals|activity|productivity|linux|learning|intelligence|automation|files|commands)\b/i);
      return p ? `Navigate to ${p[1]}` : "Navigate MAYRA View";
    },
  },
];

export class TaskPlanner {
  /**
   * Splits natural language commands into ordered sub-clauses while preserving URLs
   * and quoted strings cleanly.
   */
  static splitClauses(message: string): string[] {
    const protectedUrls: string[] = [];
    const masked = message.replace(/https?:\/\/\S+/gi, (url) => {
      protectedUrls.push(url);
      return `__URL_${protectedUrls.length - 1}__`;
    });

    const parts = masked
      .split(/\s*(?:->|→|;|,\s*(?:and\s+then|then|after\s+that|also)\b|\band\s+then\b|\bthen\b|\bafter\s+that\b|\baur\s+phir\b|\bphir\b|\bfir\b|\bbaad\s+mein\b|\balso\b|,\s*\band\s+(?=(?:search|open|play|pause|message|send|write|draft|read|click|type|scroll|close|save|check|capture|mute|set|go|remember)\b)|,\s+(?=(?:search|open|play|pause|message|send|write|draft|read|click|type|scroll|close|save|check|capture|mute|set|go|remember)\b)|\band\s+(?=(?:search|open|play|pause|message|send|write|draft|read|click|type|scroll|close|save|check|capture|mute|set|go|remember)\b))\s*/i)
      .map((s) => s.replace(/^[,;\s]+|[,;\s]+$/g, "").trim())
      .filter((s) => s.length > 1)
      .map((s) => s.replace(/__URL_(\d+)__/g, (_, i) => protectedUrls[Number(i)] || ""));

    return parts.length > 0 ? parts : [message.trim()];
  }

  /**
   * Deterministic fast task decomposer that works offline and handles compound patterns
   * such as: "Search Google for X, open YouTube, play song Y".
   */
  static decomposeHeuristically(message: string): ExecutionPlan {
    const trimmed = message.trim();
    const rawClauses = TaskPlanner.splitClauses(trimmed);
    const steps: PlannedTaskStep[] = [];

    for (const clause of rawClauses) {
      // Special expansion: "open YouTube and play song X" if combined in one clause
      if (
        /\bopen\s+youtube\b/i.test(clause) &&
        /\bplay\b/i.test(clause)
      ) {
        const songMatch = clause.match(/\bplay\s+(?:the\s+)?(?:song\s+|video\s+|music\s+)?(.+?)$/i);
        const songTitle = songMatch?.[1]?.trim();
        steps.push({
          id: steps.length + 1,
          title: "Open YouTube",
          toolHint: "play_youtube_song",
          dependsOn: steps.length > 0 ? [steps.length] : undefined,
          status: "pending",
        });
        steps.push({
          id: steps.length + 1,
          title: songTitle ? `Play song: ${songTitle.slice(0, 38)}` : "Play song",
          toolHint: "play_youtube_song",
          dependsOn: [steps.length],
          status: "pending",
        });
        continue;
      }

      // Check multiple distinct tool matches within a single long sentence if rawClauses == 1
      if (rawClauses.length === 1) {
        const multiMatches: Array<{ index: number; matcher: ClausePattern }> = [];
        for (const matcher of CLAUSE_PATTERNS) {
          const m = clause.match(matcher.pattern);
          if (m && m.index !== undefined) {
            multiMatches.push({ index: m.index, matcher });
          }
        }
        multiMatches.sort((a, b) => a.index - b.index);
        if (multiMatches.length >= 2) {
          const seenTools = new Set<string>();
          for (const item of multiMatches) {
            if (seenTools.has(item.matcher.toolHint)) continue;
            seenTools.add(item.matcher.toolHint);
            steps.push({
              id: steps.length + 1,
              title: item.matcher.buildTitle(clause),
              toolHint: item.matcher.toolHint,
              dependsOn: steps.length > 0 ? [steps.length] : undefined,
              status: "pending",
            });
          }
          break;
        }
      }

      const matched = CLAUSE_PATTERNS.find((p) => p.pattern.test(clause));
      if (matched) {
        steps.push({
          id: steps.length + 1,
          title: matched.buildTitle(clause),
          toolHint: matched.toolHint,
          dependsOn: steps.length > 0 ? [steps.length] : undefined,
          status: "pending",
        });
      }
    }

    // Special case: "India and Japan time" -> split into two sequential world clock checks
    if (
      steps.length === 1 &&
      steps[0].toolHint === "get_world_time" &&
      /\band\b|\baur\b|,/i.test(trimmed)
    ) {
      const cities = ["india", "japan", "tokyo", "delhi", "mumbai", "london", "new york", "usa", "dubai", "singapore"]
        .filter((c) => new RegExp(`\\b${c}\\b`, "i").test(trimmed));
      if (cities.length >= 2) {
        const expanded: PlannedTaskStep[] = cities.map((c, idx) => ({
          id: idx + 1,
          title: `Check Time (${c.charAt(0).toUpperCase() + c.slice(1)})`,
          toolHint: "get_world_time",
          dependsOn: idx > 0 ? [idx] : undefined,
          status: "pending",
        }));
        return {
          isComplex: true,
          goal: trimmed,
          strategy: "sequential",
          steps: expanded,
          plannerSource: "heuristic",
        };
      }
    }

    const isComplex = steps.length > 1;
    return {
      isComplex,
      goal: trimmed,
      strategy: isComplex ? "sequential" : "direct",
      steps,
      plannerSource: "heuristic",
    };
  }

  /**
   * High-speed deterministic fast-path check: skips a 3.5s LLM planner call when
   * the request is already cleanly covered by deterministic heuristic steps and
   * does not contain ambiguous open-ended instructions.
   */
  static shouldSkipLlmPlanning(message: string, heuristic: ExecutionPlan): boolean {
    const trimmed = message.trim();
    if (!trimmed) return true;
    // Simple 0/1-step commands with no explicit chaining connectors never need LLM decomposition
    const hasChaining = /\b(then|after that|step by step|first|finally|aur phir|->|→)\b/i.test(trimmed);
    if (heuristic.steps.length <= 1 && !hasChaining) return true;
    // If heuristic already parsed 2+ concrete tool steps and prompt is concise/predictable, skip LLM round-trip
    const hasAmbiguousReasoning =
      /\b(analyze|compare|research|summarize|plan a trip|write a detailed|figure out|decide|strategy|debug why)\b/i.test(
        trimmed
      );
    if (heuristic.steps.length >= 2 && trimmed.length <= 140 && !hasAmbiguousReasoning) {
      return true;
    }
    return false;
  }

  /**
   * Builds a verified sequential ExecutionPlan.
   * Runs fast heuristic analysis first; skips LLM planning for predictable deterministic commands,
   * and invokes Gemini/Groq JSON planner only when open-ended multi-step reasoning is needed.
   */
  static async buildPlan(options: PlanBuildOptions): Promise<ExecutionPlan> {
    const trimmed = options.message.trim();
    const heuristic = TaskPlanner.decomposeHeuristically(trimmed);

    if (TaskPlanner.shouldSkipLlmPlanning(trimmed, heuristic)) {
      return heuristic;
    }

    // Try AI structured decomposition with strict 3.5s timeout; fallback seamlessly to heuristic
    try {
      if (options.preferredProvider !== "groq" && options.geminiClient) {
        const aiSteps = await TaskPlanner.decomposeWithGemini(trimmed, options.geminiClient);
        if (aiSteps && aiSteps.length >= 2) {
          return {
            isComplex: true,
            goal: trimmed,
            strategy: "sequential",
            steps: aiSteps,
            plannerSource: "ai-decomposer",
          };
        }
      } else if (options.groqApiKey) {
        const aiSteps = await TaskPlanner.decomposeWithGroq(trimmed, options.groqApiKey);
        if (aiSteps && aiSteps.length >= 2) {
          return {
            isComplex: true,
            goal: trimmed,
            strategy: "sequential",
            steps: aiSteps,
            plannerSource: "ai-decomposer",
          };
        }
      }
    } catch {
      // Fallback cleanly to deterministic heuristic plan
    }

    return heuristic;
  }

  private static sanitizeSteps(rawSteps: unknown): PlannedTaskStep[] | null {
    if (!Array.isArray(rawSteps) || rawSteps.length === 0) return null;
    const steps: PlannedTaskStep[] = [];
    for (const item of rawSteps.slice(0, 6)) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const title = String(obj.title || "").trim();
      const toolHint = String(obj.toolHint || "").trim();
      if (!title || !VALID_TOOLS.has(toolHint)) continue;
      steps.push({
        id: steps.length + 1,
        title: title.slice(0, 72),
        toolHint,
        dependsOn: steps.length > 0 ? [steps.length] : undefined,
        status: "pending",
      });
    }
    return steps.length > 0 ? steps : null;
  }

  private static async decomposeWithGemini(
    message: string,
    ai: GoogleGenAI
  ): Promise<PlannedTaskStep[] | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Break down this user request into sequential executable steps for MAYRA AI.
Available tools: ${Array.from(VALID_TOOLS).join(", ")}.
User request: "${message}"
Return concise ordered steps (max 6) with clear short title and exact toolHint.`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    toolHint: { type: Type.STRING },
                  },
                  required: ["title", "toolHint"],
                },
              },
            },
            required: ["steps"],
          },
          abortSignal: controller.signal,
        },
      });
      const parsed = JSON.parse(resp.text || "{}") as { steps?: unknown };
      return TaskPlanner.sanitizeSteps(parsed.steps);
    } finally {
      clearTimeout(timer);
    }
  }

  private static async decomposeWithGroq(
    message: string,
    groqApiKey: string
  ): Promise<PlannedTaskStep[] | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqApiKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          temperature: 0.1,
          max_tokens: 400,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `Break complex requests into JSON: {"steps":[{"title":"...","toolHint":"..."}]}. Allowed toolHint values: ${Array.from(VALID_TOOLS).join(", ")}.`,
            },
            { role: "user", content: message },
          ],
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data?.choices?.[0]?.message?.content || "{}";
      const parsed = JSON.parse(raw) as { steps?: unknown };
      return TaskPlanner.sanitizeSteps(parsed.steps);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Formats a clear sequential checklist injected into Gemini & Groq instructions
   * so both providers execute planned steps in strict order.
   */
  static formatPlanDirective(plan?: ExecutionPlan): string {
    if (!plan || plan.steps.length === 0) return "";
    const lines = plan.steps.map((s) => {
      const dep = s.dependsOn?.length ? ` [after step ${s.dependsOn.join(", ")}]` : "";
      return `${s.id}. ${s.title} -> invoke \`${s.toolHint}\`${dep}`;
    });
    return [
      "",
      "[TASK PLANNER — SEQUENTIAL EXECUTION PLAN]",
      `Strategy: ${plan.strategy.toUpperCase()} (${plan.steps.length} planned step${plan.steps.length > 1 ? "s" : ""})`,
      "Execute the planned tool calls in order, inspecting each tool response before proceeding to dependent steps:",
      ...lines,
      "Do not skip planned steps unless a prior step returned permission_denied or environment_restricted.",
    ].join("\n");
  }

  /**
   * Reconciles planned steps with actual executed AgentTraceStep results
   * so the UI displays accurate verified completion vs blocked/pending status.
   */
  static reconcilePlanWithTrace(
    plan: ExecutionPlan | undefined,
    agentTrace: AgentTraceStep[]
  ): ExecutionPlan | undefined {
    if (!plan || plan.steps.length === 0) return plan;

    const usedTraceIndices = new Set<number>();
    const updatedSteps: PlannedTaskStep[] = plan.steps.map((step) => {
      const matchIdx = agentTrace.findIndex((t, idx) => {
        if (usedTraceIndices.has(idx)) return false;
        const baseTool = t.tool.split(":")[0];
        if (baseTool === step.toolHint) return true;
        // Treat desktop_app_control opening youtube or play_youtube_song flexibly when matched sequentially
        if (
          step.toolHint === "play_youtube_song" &&
          (baseTool === "play_youtube_song" || baseTool === "control_media")
        ) {
          return true;
        }
        return false;
      });

      if (matchIdx === -1) {
        return { ...step, status: "pending" };
      }

      usedTraceIndices.add(matchIdx);
      const trace = agentTrace[matchIdx];
      const status: PlannedTaskStep["status"] =
        trace.status === "verified"
          ? "completed"
          : trace.status === "denied" ||
              trace.status === "needs_confirmation" ||
              trace.status === "environment_restricted" ||
              trace.status === "error"
            ? "blocked"
            : "pending";

      return {
        ...step,
        status,
        outcomeDetail: trace.detail,
      };
    });

    return {
      ...plan,
      steps: updatedSteps,
    };
  }
}
