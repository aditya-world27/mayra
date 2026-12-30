/**
 * MAYRA AI — Predictive Workflow & Structured Memory Intelligence
 *
 * Pure, deterministic client-side analysis built solely from real live state:
 * active projects, memories, pending tasks/routines, open self-healing incidents,
 * Desktop Helper status, and provider health. Zero fake metrics or dummy suggestions.
 */

import type {
  ChatSession,
  MemoryItem,
  MyLifeState,
  PageId,
  ProjectItem,
} from "../types/mayra";
import type { HealingIncident } from "./selfHealingEngine";

export interface PredictiveRecommendation {
  id: string;
  priority: "urgent" | "high" | "normal";
  category: "self_heal" | "desktop" | "workflow" | "memory" | "research";
  title: string;
  reason: string;
  actionLabel: string;
  targetPage?: PageId;
  commandPrompt?: string;
}

export interface PredictiveInputContext {
  incidents: HealingIncident[];
  helperConnected: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  projects: ProjectItem[];
  memories: MemoryItem[];
  myLife: MyLifeState;
  sessions: ChatSession[];
  cpuLoadPct?: number;
  memUsedPct?: number;
  diskUsedPct?: number | null;
  diskFreeGb?: number | null;
  paidCostUsdToday?: number;
}

export function generatePredictiveRecommendations(
  ctx: PredictiveInputContext
): PredictiveRecommendation[] {
  const recs: PredictiveRecommendation[] = [];

  // 1. Open self-healing incidents (highest signal)
  const openIncidents = ctx.incidents.filter(
    (inc) => inc.status !== "verified_fixed" && inc.status !== "dismissed"
  );
  const quotaIncident = openIncidents.find((i) => i.source === "provider_quota");
  if (quotaIncident) {
    recs.push({
      id: "rec-quota-failover",
      priority: "urgent",
      category: "self_heal",
      title: "AI Provider Quota Hit — Review Fallback Key",
      reason: `${quotaIncident.occurrences} quota error(s) detected. Add a backup Gemini/Groq key or switch to Flash-Lite to avoid interruptions.`,
      actionLabel: "Open AI Providers",
      targetPage: "settings",
    });
  } else if (openIncidents.length > 0) {
    const escalated = openIncidents.filter((i) => i.status === "escalated" || i.status === "awaiting_confirmation");
    recs.push({
      id: "rec-open-incidents",
      priority: escalated.length > 0 ? "urgent" : "high",
      category: "self_heal",
      title: `${openIncidents.length} Open Diagnostic Issue${openIncidents.length > 1 ? "s" : ""}`,
      reason:
        escalated.length > 0
          ? `${escalated.length} issue(s) need confirmation or manual review inside Self-Healing.`
          : "Run bounded auto-heal & verification probes to resolve recoverable errors.",
      actionLabel: "Open Self-Healing",
      targetPage: "mission_control",
    });
  }

  // 2. Missing AI provider key configuration
  if (!ctx.geminiConfigured && !ctx.groqConfigured) {
    recs.push({
      id: "rec-missing-keys",
      priority: "urgent",
      category: "workflow",
      title: "Configure an AI Provider Key",
      reason: "Neither Gemini nor Groq appears configured right now. Chat, Vision, and Research require a valid API key.",
      actionLabel: "Configure Keys",
      targetPage: "settings",
    });
  }

  // 3. Desktop Helper offline note (only one subtle actionable nudge)
  if (!ctx.helperConnected) {
    recs.push({
      id: "rec-helper-offline",
      priority: "normal",
      category: "desktop",
      title: "Local Desktop Helper Offline",
      reason: "Screen Lock, desktop screenshot context, local app launch, and Restart/Power Off require mayra_desktop.py on 127.0.0.1:8765.",
      actionLabel: "Open Linux Desktop",
      targetPage: "linux",
    });
  }

  // 3b. Real host disk / RAM / CPU / API cost health checks
  if (typeof ctx.diskUsedPct === "number" && ctx.diskUsedPct >= 88) {
    recs.push({
      id: "rec-disk-pressure",
      priority: ctx.diskUsedPct >= 95 ? "urgent" : "high",
      category: "self_heal",
      title: `Low Disk Space (${ctx.diskUsedPct}% used)`,
      reason: `Only ${ctx.diskFreeGb ?? "low"} GB remaining on host volume. Clear old caches or downloads before pulling local models.`,
      actionLabel: "Inspect Diagnostics",
      targetPage: "mission_control",
    });
  }
  if (typeof ctx.memUsedPct === "number" && ctx.memUsedPct >= 88) {
    recs.push({
      id: "rec-ram-pressure",
      priority: "high",
      category: "self_heal",
      title: `High RAM Pressure (${ctx.memUsedPct}%)`,
      reason: "Close unused tabs or switch to lighter cloud/local models to keep MAYRA responsive.",
      actionLabel: "Open Settings",
      targetPage: "settings",
    });
  }
  if (typeof ctx.cpuLoadPct === "number" && ctx.cpuLoadPct >= 88) {
    recs.push({
      id: "rec-cpu-pressure",
      priority: "high",
      category: "self_heal",
      title: `High CPU Load (${ctx.cpuLoadPct}%)`,
      reason: "Host CPU load is elevated; pause heavy background jobs or webcam gesture tracking if lagging.",
      actionLabel: "Open System Health",
      targetPage: "mission_control",
    });
  }
  if (typeof ctx.paidCostUsdToday === "number" && ctx.paidCostUsdToday >= 1.0) {
    recs.push({
      id: "rec-cost-alert",
      priority: "high",
      category: "workflow",
      title: `Paid AI Spend Today: $${ctx.paidCostUsdToday.toFixed(2)}`,
      reason: "Review token usage in AI Providers or switch back to Free-Only / Local Ollama routing.",
      actionLabel: "Open Cost Tracker",
      targetPage: "settings",
    });
  }

  // 4. Incomplete daily routine tasks
  const todayIso = new Date().toISOString().slice(0, 10);
  const pendingRoutines = (ctx.myLife?.routines || []).filter(
    (r) => !Array.isArray(r.completionDates) || !r.completionDates.includes(todayIso)
  );
  if (pendingRoutines.length >= 2) {
    recs.push({
      id: "rec-pending-tasks",
      priority: "normal",
      category: "workflow",
      title: `${pendingRoutines.length} Pending Routines Today`,
      reason: `Next routine: "${pendingRoutines[0].title}". Plan or execute today's highest-impact items from Mission Control or My Day.`,
      actionLabel: "Open My Day",
      targetPage: "myday",
    });
  }

  // 5. Active project without a linked plan/memory context
  if (ctx.projects.length > 0) {
    const activeProject = ctx.projects[0];
    const hasLinkedMemory = ctx.memories.some((m) =>
      `${m.key} ${m.text}`.toLowerCase().includes(activeProject.title.toLowerCase().slice(0, 10))
    );
    if (!hasLinkedMemory) {
      recs.push({
        id: "rec-project-context",
        priority: "normal",
        category: "memory",
        title: `Save Context for "${activeProject.title}"`,
        reason: "No structured memory entries reference your top project yet. Recording decisions avoids repeating context across chats.",
        actionLabel: "Plan in Mission Control",
        targetPage: "mission_control",
      });
    }
  }

  // 6. Duplicate memories cleanup suggestion
  const dupGroups = findDuplicateMemories(ctx.memories);
  if (dupGroups.length > 0) {
    recs.push({
      id: "rec-dedupe-memory",
      priority: "normal",
      category: "memory",
      title: `${dupGroups.length} Possible Duplicate Memory Group(s)`,
      reason: "Clean up overlapping memory entries to keep retrieval sharper and reduce prompt clutter.",
      actionLabel: "Manage Memory",
      targetPage: "memory",
    });
  }

  return recs.slice(0, 5);
}

export interface ScoredMemoryItem {
  item: MemoryItem;
  score: number;
  matchedTerms: string[];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function rankRelevantMemories(
  memories: MemoryItem[],
  query: string,
  limit = 8
): ScoredMemoryItem[] {
  const qTokens = Array.from(new Set(tokenize(query)));
  if (qTokens.length === 0) {
    return memories
      .slice()
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .slice(0, limit)
      .map((item) => ({ item, score: 1, matchedTerms: [] }));
  }

  const nowMs = Date.now();
  const scored: ScoredMemoryItem[] = memories.map((item) => {
    const keyLow = (item.key || "").toLowerCase();
    const textLow = (item.text || "").toLowerCase();
    const catLow = (item.category || "").toLowerCase();
    const matchedTerms: string[] = [];
    let score = 0;

    for (const term of qTokens) {
      if (keyLow.includes(term)) {
        score += 4;
        matchedTerms.push(term);
      } else if (textLow.includes(term)) {
        score += 2.2;
        matchedTerms.push(term);
      } else if (catLow.includes(term)) {
        score += 1;
        matchedTerms.push(term);
      }
    }

    // Mild recency boost (max +0.8 for items < 30 days old)
    const parsedTime = Date.parse(item.createdAt || "");
    if (!Number.isNaN(parsedTime) && score > 0) {
      const ageDays = Math.max(0, (nowMs - parsedTime) / (1000 * 60 * 60 * 24));
      score += Math.max(0, 0.8 - ageDays / 38);
    }

    return { item, score: Number(score.toFixed(2)), matchedTerms };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function findDuplicateMemories(memories: MemoryItem[]): MemoryItem[][] {
  const groups = new Map<string, MemoryItem[]>();
  for (const m of memories) {
    const norm = `${m.key || ""} ${m.text || ""}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 48);
    if (norm.length < 6) continue;
    const arr = groups.get(norm) || [];
    arr.push(m);
    groups.set(norm, arr);
  }
  return Array.from(groups.values()).filter((g) => g.length > 1);
}
