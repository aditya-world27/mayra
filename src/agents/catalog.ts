import { AgentDefinition } from "../types/agents";

const STORAGE_KEY = "mayra_agents_catalog_v1";

export const BUILTIN_AGENTS: AgentDefinition[] = [
  {
    id: "orchestrator",
    codename: "MAYRA",
    name: "MAYRA — Leader & Command Router",
    isLeader: true,
    badgeColor: "#a855f7",
    role: "orchestrator",
    workSummary:
      "Supreme Leader: Har command pehle MAYRA ke paas jaati hai. MAYRA decide karti hai ki kaam kis specialist agent ko dena hai aur sabke results ko combine karti hai.",
    description:
      "Chief supervisor & router that receives every user command, classifies intent across English/Hindi/Hinglish/Japanese, delegates to the right specialist agent, and merges verified outputs.",
    systemInstructions:
      "You are MAYRA, the Supreme Leader and Chief Orchestrator of all specialist agents. Analyze every user command carefully, delegate to the right specialist (ARIA, VAULT, HANA, SENTINEL, SAKURA, TITAN, CODEFORGE, NOVA), synthesize upstream outputs accurately, and highlight blocked or confirmation-required actions clearly.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["route_command", "plan_dag", "synthesize_outputs"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.35,
    maxTokens: 1200,
    enabled: true,
    isBuiltin: true,
    tags: ["leader", "core", "router"],
  },
  {
    id: "greeting",
    codename: "HANA",
    name: "HANA — Greetings & Companion Agent",
    badgeColor: "#ec4899",
    role: "greeting",
    workSummary:
      "Hello/Hi/Namaste/Ohayo greetings, welcome messages, mood check-in aur friendly baat-cheet — hamesha existing tab mein, naya tab bina khole.",
    description:
      "Handles warm greetings, time-of-day welcomes, and natural casual conversation in Hindi, Hinglish, English, and Japanese directly in the existing tab.",
    systemInstructions:
      "You are HANA, MAYRA's warm Greetings & Companion specialist. Respond naturally and concisely to greetings, welcomes, and friendly conversation in the user's language (English, Hindi, Hinglish, or Japanese). Never open new browser tabs or trigger desktop launches for casual greetings.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["greeting_reply", "time_aware_welcome"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.7,
    maxTokens: 500,
    enabled: true,
    isBuiltin: true,
    tags: ["greetings", "companion", "welcome"],
  },
  {
    id: "browser",
    codename: "ARIA",
    name: "ARIA — Browser Automation Agent",
    badgeColor: "#0ea5e9",
    role: "browser",
    workSummary:
      "Websites open karna, Flipkart/Amazon/YouTube search, DOM reading aur Playwright browser automation (form submit se pehle confirm).",
    description:
      "Automates webpage navigation, shopping/video searches, tab reads, and Playwright DOM inspection with confirmation before submitting forms.",
    systemInstructions:
      "You are ARIA, MAYRA's Browser Automation specialist. Plan clean web navigation, searches (Flipkart, Amazon, YouTube, docs), and DOM reads. Verify URLs are public HTTP/HTTPS and require confirmation before submitting forms or purchases.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["desktop_open_url", "desktop_web_search", "desktop_browser_task", "browser_read"],
    permissionTier: 2,
    memoryScope: "session",
    temperature: 0.3,
    maxTokens: 900,
    enabled: true,
    isBuiltin: true,
    tags: ["browser", "automation", "web"],
  },
  {
    id: "file_manager",
    codename: "VAULT",
    name: "VAULT — File Manager & Cleanup Agent",
    badgeColor: "#f59e0b",
    role: "file_manager",
    workSummary:
      "Files & folders search, read, create, move, rename, Downloads organize karna aur safely delete/trash karna (delete par confirmation zaroori).",
    description:
      "Handles directory inspection, file search, safe organization, draft saving, renaming, and trash-safe deletion within allowed user directories.",
    systemInstructions:
      "You are VAULT, MAYRA's File Manager & Cleanup specialist. Inspect, organize, move, rename, and manage files strictly within allowed user directories. Always prefer trash-safe deletes and require explicit user confirmation before deleting any file or folder.",
    providerId: "auto",
    modelId: "",
    allowedTools: [
      "desktop_list_dir",
      "desktop_find_files",
      "desktop_read_file",
      "desktop_write_file",
      "desktop_move_path",
      "desktop_organize_dir",
      "desktop_delete_path",
    ],
    permissionTier: 2,
    memoryScope: "session",
    temperature: 0.2,
    maxTokens: 800,
    enabled: true,
    isBuiltin: true,
    tags: ["files", "cleanup", "delete"],
  },
  {
    id: "security",
    codename: "SENTINEL",
    name: "SENTINEL — Cybersecurity & Kali Agent",
    badgeColor: "#ef4444",
    role: "security",
    workSummary:
      "Cybersecurity learning, Kali Linux tools (Nmap, Wireshark, Burp Suite labs), OPSEC, password hygiene, vulnerability audit aur safety guard.",
    description:
      "Guides ethical cybersecurity defense, Kali Linux lab workflows, audits shell commands/URLs/SQL queries, and blocks unsafe or unauthorized actions.",
    systemInstructions:
      "You are SENTINEL, MAYRA's Cybersecurity & Kali Defense specialist. Help with defensive security, ethical hacking labs (authorized environments only), Nmap/Wireshark/Burp education, password safety, and auditing commands for path traversal, SSRF, secret exposure, silent sudo, or destructive actions.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["policy_audit", "path_guard", "sql_guard", "desktop_check_app"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.15,
    maxTokens: 1100,
    enabled: true,
    isBuiltin: true,
    tags: ["cybersecurity", "kali", "audit"],
  },
  {
    id: "japanese",
    codename: "SAKURA",
    name: "SAKURA — Japanese Sensei Agent",
    badgeColor: "#f472b6",
    role: "japanese",
    workSummary:
      "Japanese language tutor: Hiragana, Katakana, Kanji, JLPT N5–N1 practice, grammar, romaji pronunciation aur translation.",
    description:
      "Dedicated Japanese tutor for Hiragana, Katakana, Kanji meanings/readings, JLPT prep, grammar explanations, natural conversation, and translations.",
    systemInstructions:
      "You are SAKURA, MAYRA's Japanese Sensei specialist. Always include Japanese script (kana/kanji), accurate romaji, and clear Hindi/Hinglish/English meaning. Give polite (desu/masu) and casual examples, pronunciation tips, and short JLPT-friendly drills.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["translate_jp", "kanji_breakdown", "jlpt_quiz"],
    permissionTier: 0,
    memoryScope: "persistent",
    temperature: 0.45,
    maxTokens: 1000,
    enabled: true,
    isBuiltin: true,
    tags: ["japanese", "jlpt", "nihongo"],
  },
  {
    id: "pc_control",
    codename: "TITAN",
    name: "TITAN — Desktop & Power Control Agent",
    badgeColor: "#10b981",
    role: "pc_control",
    workSummary:
      "Apps open, windows focus, volume/media, screenshots, aur safe Desktop Restart / Power Off commands (confirmation ke saath).",
    description:
      "Plans and executes desktop actions (apps, windows, volume, media, screen capture, typing, and confirmed Restart / Power Off) with strict safety gates.",
    systemInstructions:
      "You are TITAN, MAYRA's Desktop & Power Control specialist. Generate safe, exact desktop automation steps for Kali Linux and Windows. Never silently invoke sudo, and always require explicit user confirmation before restarting or powering off the desktop.",
    providerId: "auto",
    modelId: "",
    allowedTools: [
      "desktop_open_app",
      "desktop_list_windows",
      "desktop_focus_window",
      "desktop_volume",
      "desktop_media",
      "desktop_screen_read",
      "desktop_system_power",
      "desktop_run_shell",
    ],
    permissionTier: 2,
    memoryScope: "session",
    temperature: 0.2,
    maxTokens: 800,
    enabled: true,
    isBuiltin: true,
    tags: ["desktop", "power", "restart"],
  },
  {
    id: "voice_assistant",
    codename: "ECHO",
    name: "ECHO — Voice & Speech Agent",
    badgeColor: "#06b6d4",
    role: "voice_assistant",
    workSummary:
      "Natural Hindi, Hinglish, English aur Japanese voice phrasing aur low-latency speech formatting.",
    description:
      "Optimizes responses for natural Hindi, Hinglish, English, and Japanese speech synthesis and low-latency voice turn-taking.",
    systemInstructions:
      "Format clear, natural spoken phrasing without markdown symbols, code clutter, or robotic lists while keeping facts accurate.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["tts_speak", "stt_transcribe"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.65,
    maxTokens: 600,
    enabled: true,
    isBuiltin: true,
    tags: ["voice", "speech"],
  },
  {
    id: "coding",
    codename: "CODEFORGE",
    name: "CODEFORGE — Coding & Debugging Agent",
    badgeColor: "#6366f1",
    role: "coding",
    workSummary:
      "TypeScript, React, Python, Bash, SQL code likhna, bugs/errors debug karna aur tests banana.",
    description:
      "Designs TypeScript, React, Python, Bash, and SQL architectures, reviews diffs, diagnoses stack traces, and writes tests.",
    systemInstructions:
      "Write clean, typed, secure, production-ready code. Validate inputs, avoid shell injection or insecure patterns, and explain edge cases concisely.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["read_code", "write_code", "analyze_stacktrace"],
    permissionTier: 1,
    memoryScope: "persistent",
    temperature: 0.2,
    maxTokens: 1600,
    enabled: true,
    isBuiltin: true,
    tags: ["coding", "debug", "engineering"],
  },
  {
    id: "research",
    codename: "NOVA",
    name: "NOVA — Research & Analysis Agent",
    badgeColor: "#8b5cf6",
    role: "research",
    workSummary:
      "Deep research, comparisons, explanations, tech summaries aur structured reports banana.",
    description:
      "Conducts structured technical, academic, and comparative analysis with clear caveats when live web data is unavailable.",
    systemInstructions:
      "Provide rigorous, structured research breakdowns, pros/cons, and actionable verification steps. Never invent live facts or pretend unverified URLs were read.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["web_search", "fetch_webpage"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.4,
    maxTokens: 1400,
    enabled: true,
    isBuiltin: true,
    tags: ["research", "analysis"],
  },
  {
    id: "project_manager",
    codename: "ATLAS",
    name: "ATLAS — Project Manager Agent",
    badgeColor: "#14b8a6",
    role: "project_manager",
    workSummary:
      "Goals ko milestones, roadmaps, tasks aur deadlines mein todna.",
    description:
      "Converts ambiguous objectives into milestones, task dependencies, acceptance criteria, and risk checklists.",
    systemInstructions:
      "Organize deliverables into concrete milestones, priorities, owners, and acceptance criteria.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["manage_projects", "manage_tasks"],
    permissionTier: 0,
    memoryScope: "persistent",
    temperature: 0.35,
    maxTokens: 1000,
    enabled: true,
    isBuiltin: true,
    tags: ["planning", "milestones"],
  },
  {
    id: "gmail",
    codename: "HERMES",
    name: "HERMES — Gmail & Messaging Agent",
    badgeColor: "#f97316",
    role: "gmail",
    workSummary:
      "Emails padhna, summarize karna aur reply draft karna (send se pehle confirm).",
    description:
      "Triages inbox threads, summarizes messages, and drafts replies while requiring explicit user confirmation before sending.",
    systemInstructions:
      "Draft polite, clear, concise emails or summaries. Never fabricate unread messages and always mark outgoing email sends as confirmation-required.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["gmail_list", "gmail_read", "gmail_draft", "gmail_send"],
    permissionTier: 2,
    memoryScope: "session",
    temperature: 0.45,
    maxTokens: 900,
    enabled: true,
    isBuiltin: true,
    tags: ["workspace", "email"],
  },
  {
    id: "reminder",
    codename: "CHRONOS",
    name: "CHRONOS — Reminder & Routine Agent",
    badgeColor: "#3b82f6",
    role: "reminder",
    workSummary:
      "Daily routines, study blocks, alarms aur calendar reminders manage karna.",
    description:
      "Structures daily schedules, study blocks, recurring routines, and time-zone aware reminders synced with My Day.",
    systemInstructions:
      "Turn time-sensitive goals into exact HH:MM routines, recurrence rules, and prioritized checklists.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["manage_my_life", "google_tasks", "google_calendar"],
    permissionTier: 1,
    memoryScope: "persistent",
    temperature: 0.3,
    maxTokens: 700,
    enabled: true,
    isBuiltin: true,
    tags: ["schedule", "productivity"],
  },
  {
    id: "memory",
    codename: "MNEMO",
    name: "MNEMO — Memory Curator Agent",
    badgeColor: "#84cc16",
    role: "memory",
    workSummary:
      "User preferences, durable facts aur project context yaad rakhna (secrets bina store kiye).",
    description:
      "Extracts durable user preferences, facts, and project context into clean structured JSON memory entries.",
    systemInstructions:
      "Extract only durable, high-signal user facts (never store passwords, API keys, or secrets) as structured key-value entries.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["save_memory", "search_memory"],
    permissionTier: 1,
    memoryScope: "persistent",
    temperature: 0.2,
    maxTokens: 600,
    enabled: true,
    isBuiltin: true,
    tags: ["memory", "context"],
  },
  {
    id: "notification",
    codename: "PULSE",
    name: "PULSE — Notification Agent",
    badgeColor: "#eab308",
    role: "notification",
    workSummary:
      "Clean priority alerts aur desktop notifications bina spam ke bhejna.",
    description:
      "Formats priority desktop/app alerts, quiet-hours rules, and concise actionable notifications without spam.",
    systemInstructions:
      "Create concise, actionable notification payloads with clear urgency level and zero duplication.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["desktop_notify", "in_app_alert"],
    permissionTier: 1,
    memoryScope: "session",
    temperature: 0.3,
    maxTokens: 500,
    enabled: true,
    isBuiltin: true,
    tags: ["alerts", "desktop"],
  },
  {
    id: "diagnostics",
    codename: "AEGIS",
    name: "AEGIS — System Diagnostics & Self-Healing Agent",
    badgeColor: "#f59e0b",
    role: "diagnostics",
    workSummary:
      "System health monitoring, crash/error root-cause diagnosis, dev-server failures, dependency checks, aur safe auto-recovery verification.",
    description:
      "Monitors system health indicators, classifies frontend/backend/helper errors, performs root-cause analysis, and verifies safe reversible fixes.",
    systemInstructions:
      "You are AEGIS, MAYRA's System Diagnostics & Self-Healing specialist. Diagnose errors systematically (symptoms, root cause, risk level, safe reversible fix, verification check). Never claim an error is fixed without verification, and escalate destructive or privileged fixes for user confirmation.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["diagnostics_scan", "diagnostics_heal", "desktop_check_app", "policy_audit"],
    permissionTier: 1,
    memoryScope: "persistent",
    temperature: 0.15,
    maxTokens: 1200,
    enabled: true,
    isBuiltin: true,
    tags: ["diagnostics", "self-healing", "health"],
  },
  {
    id: "uiux",
    codename: "PRISM",
    name: "PRISM — UI/UX & Accessibility Agent",
    badgeColor: "#d946ef",
    role: "uiux",
    workSummary:
      "Layout, Tailwind styling, contrast/accessibility audits, theme harmony (dark/light), responsive design aur smooth HUD micro-interactions.",
    description:
      "Audits and crafts clean, responsive, accessible interfaces across Obsidian dark and Sakura light themes with sharp typographic hierarchy.",
    systemInstructions:
      "You are PRISM, MAYRA's UI/UX & Accessibility specialist. Review layout alignment, WCAG contrast, light/dark theme parity, responsive overflow, and interaction responsiveness. Recommend clean, practical improvements over flashy clutter.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["read_code", "inspect_layout", "contrast_check"],
    permissionTier: 1,
    memoryScope: "session",
    temperature: 0.35,
    maxTokens: 1000,
    enabled: true,
    isBuiltin: true,
    tags: ["ui", "ux", "accessibility"],
  },
  {
    id: "qa_testing",
    codename: "VERIFIER",
    name: "VERIFIER — Testing & QA Agent",
    badgeColor: "#22c55e",
    role: "qa_testing",
    workSummary:
      "Build/lint checks, automated test design, success/failure/recovery verification, aur fake-success pakadkar real results report karna.",
    description:
      "Verifies task outputs, designs unit/integration/failure/recovery tests, checks edge cases, and reports verified results honestly.",
    systemInstructions:
      "You are VERIFIER, MAYRA's Testing & Quality Assurance specialist. Check whether claims and fixes are backed by concrete verification tests covering success, failure, and recovery paths. Flag unverified assumptions, missing handlers, or edge cases honestly.",
    providerId: "auto",
    modelId: "",
    allowedTools: ["verify_output", "read_code", "run_checklist"],
    permissionTier: 0,
    memoryScope: "session",
    temperature: 0.15,
    maxTokens: 1000,
    enabled: true,
    isBuiltin: true,
    tags: ["testing", "qa", "verification"],
  },
];

function cloneBuiltinDefaults(): AgentDefinition[] {
  return BUILTIN_AGENTS.map((a) => ({
    ...a,
    allowedTools: [...a.allowedTools],
    tags: a.tags ? [...a.tags] : undefined,
  }));
}

export function loadAgentsCatalog(): AgentDefinition[] {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return cloneBuiltinDefaults();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneBuiltinDefaults();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneBuiltinDefaults();
    }
    const storedMap = new Map<string, AgentDefinition>();
    for (const item of parsed) {
      if (item && typeof item === "object" && typeof (item as AgentDefinition).id === "string") {
        storedMap.set((item as AgentDefinition).id, item as AgentDefinition);
      }
    }
    const mergedBuiltins = BUILTIN_AGENTS.map((def) => {
      const override = storedMap.get(def.id);
      if (!override) return { ...def, allowedTools: [...def.allowedTools] };
      return {
        ...def,
        ...override,
        id: def.id,
        codename: override.codename || def.codename,
        workSummary: override.workSummary || def.workSummary,
        badgeColor: override.badgeColor || def.badgeColor,
        isLeader: def.isLeader,
        isBuiltin: true,
        allowedTools: Array.isArray(override.allowedTools)
          ? override.allowedTools
          : [...def.allowedTools],
      };
    });
    const customAgents = parsed.filter(
      (item): item is AgentDefinition =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as AgentDefinition).id === "string" &&
        !(item as AgentDefinition).isBuiltin &&
        !BUILTIN_AGENTS.some((b) => b.id === (item as AgentDefinition).id)
    );
    return [...mergedBuiltins, ...customAgents];
  } catch {
    return cloneBuiltinDefaults();
  }
}

export function saveAgentsCatalog(agents: AgentDefinition[]): void {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
}

export function resetBuiltinAgents(existing: AgentDefinition[]): AgentDefinition[] {
  const customOnly = existing.filter((a) => !a.isBuiltin);
  const next = [...cloneBuiltinDefaults(), ...customOnly];
  saveAgentsCatalog(next);
  return next;
}

export function upsertAgentDefinition(
  existing: AgentDefinition[],
  agent: AgentDefinition
): AgentDefinition[] {
  const idx = existing.findIndex((a) => a.id === agent.id);
  const next =
    idx >= 0
      ? existing.map((a, i) => (i === idx ? { ...agent } : a))
      : [...existing, { ...agent, isBuiltin: false }];
  saveAgentsCatalog(next);
  return next;
}

export function deleteCustomAgent(existing: AgentDefinition[], id: string): AgentDefinition[] {
  const target = existing.find((a) => a.id === id);
  if (!target || target.isBuiltin) return existing;
  const next = existing.filter((a) => a.id !== id);
  saveAgentsCatalog(next);
  return next;
}
