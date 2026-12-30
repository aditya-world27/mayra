export type MayraIssueStatus = "open" | "retried" | "resolved" | "blocked";

export interface MayraIssueEntry {
  id: string;
  time: string;
  command: string;
  step: string;
  error: string;
  likelyCause: string;
  status: MayraIssueStatus;
  source?: string;
}

const STORAGE_KEY = "mayra_issues_log_v1";
const MAX_ISSUES = 120;
const EVENT_NAME = "mayra:issues-updated";

const REDACT_RULES: Array<[RegExp, string]> = [
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
  [/\bAIza[0-9A-Za-z\-_]{18,}\b/g, "[REDACTED_GOOGLE_KEY]"],
  [/\bsk-(?:proj-|live-|test-)?[0-9A-Za-z\-_]{18,}\b/g, "[REDACTED_SECRET_KEY]"],
  [/\bgsk_[0-9A-Za-z]{18,}\b/g, "[REDACTED_GROQ_KEY]"],
  [/\b(?:gh[pousr]_[0-9A-Za-z]{18,}|github_pat_[0-9A-Za-z_]{18,})\b/g, "[REDACTED_GITHUB_TOKEN]"],
  [/\bxox[baprs]-[0-9A-Za-z\-]{10,}\b/g, "[REDACTED_SLACK_TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_AWS_KEY]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_JWT]"],
  [/\b(Bearer\s+)[A-Za-z0-9\-_.~+/]{12,}=*/gi, "$1[REDACTED_TOKEN]"],
  [/((?:X-Mayra-Token|X-Gemini-Api-Key|X-Groq-Api-Key|Authorization)\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1[REDACTED]"],
  [/\b((?:password|passwd|pwd|api_?key|secret_?key|access_?token|refresh_?token|auth_?token|token)\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1[REDACTED]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[REDACTED_CARD_OR_LONG_NUM]"],
];

export function redactSensitiveText(input: string): string {
  if (!input) return "";
  let out = String(input);
  for (const [re, replacement] of REDACT_RULES) {
    out = out.replace(re, replacement);
  }
  return out;
}

function inferLikelyCause(err: string): string {
  const e = err.toLowerCase();
  if (/timeout|timed out|abort/.test(e)) return "Tool or network took too long (try clipboard paste or smaller step).";
  if (/127\.0\.0\.1:8765|offline|unreachable|fetch failed|econnrefused/.test(e)) {
    return "Local desktop-helper is offline or not started on port 8765.";
  }
  if (/401|unauthorized|token/.test(e)) return "Missing or invalid desktop-helper token.";
  if (/429|quota|rate/.test(e)) return "API rate limit or quota reached.";
  if (/permission|denied|blocked/.test(e)) return "Required browser/OS permission or user approval denied.";
  if (/coordinates|x_pct|y_pct/.test(e)) return "Target coordinates missing (default to screen center or locate visually first).";
  if (/xdotool/.test(e)) return "xdotool missing, X11 display unavailable, or input timed out.";
  if (/duplicate/.test(e)) return "Blocked repeated identical action to prevent loops.";
  if (/not found|404|enoent/.test(e)) return "Requested file, app, or endpoint was not found.";
  return "Runtime or upstream tool error — inspect step details.";
}

export function getMayraIssues(): MayraIssueEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MayraIssueEntry[]) : [];
  } catch {
    return [];
  }
}

function saveIssues(list: MayraIssueEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_ISSUES)));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: list.slice(0, MAX_ISSUES) }));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeMayraIssues(cb: (list: MayraIssueEntry[]) => void): () => void {
  if (typeof window === "undefined") return () => {};
  cb(getMayraIssues());
  const handler = () => cb(getMayraIssues());
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export function logMayraIssue(input: {
  command?: string;
  step: string;
  error: string;
  likelyCause?: string;
  status?: MayraIssueStatus;
  source?: string;
}): MayraIssueEntry {
  const safeCommand = redactSensitiveText(input.command || "(unspecified)").slice(0, 260);
  const safeStep = redactSensitiveText(input.step || "unknown").slice(0, 140);
  const safeError = redactSensitiveText(input.error || "Unknown error").slice(0, 600);
  const entry: MayraIssueEntry = {
    id: `iss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toISOString(),
    command: safeCommand,
    step: safeStep,
    error: safeError,
    likelyCause: redactSensitiveText(input.likelyCause || inferLikelyCause(safeError)).slice(0, 240),
    status: input.status || "open",
    source: input.source,
  };
  const current = getMayraIssues();
  // Deduplicate identical consecutive error logged within 5 seconds
  const last = current[0];
  if (
    last &&
    last.step === entry.step &&
    last.error === entry.error &&
    Date.now() - Date.parse(last.time) < 5000
  ) {
    return last;
  }
  saveIssues([entry, ...current]);
  return entry;
}

export function markMayraIssueStatus(id: string, status: MayraIssueStatus): void {
  const next = getMayraIssues().map((item) => (item.id === id ? { ...item, status } : item));
  saveIssues(next);
}

export function clearMayraIssues(): void {
  saveIssues([]);
}

export function formatMayraIssuesReport(issues?: MayraIssueEntry[]): string {
  const list = issues || getMayraIssues();
  if (list.length === 0) return "MAYRA Issues Report: No errors logged.";
  const lines: string[] = [
    `# MAYRA Issues Report (${list.length} entries, secrets redacted)`,
    `Generated: ${new Date().toISOString()}`,
    "",
  ];
  for (const it of list.slice(0, 40)) {
    lines.push(
      `- [${it.status.toUpperCase()}] ${it.time}`,
      `  Command: ${redactSensitiveText(it.command)}`,
      `  Step: ${redactSensitiveText(it.step)}`,
      `  Error: ${redactSensitiveText(it.error)}`,
      `  Likely cause: ${redactSensitiveText(it.likelyCause)}`,
      ""
    );
  }
  return lines.join("\n");
}
