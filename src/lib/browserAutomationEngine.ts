/**
 * MAYRA AI — Advanced Browser Automation Engine (Free-First, Zero External Dependencies)
 *
 * Works seamlessly with the existing desktop-helper Playwright engine (/browser_task)
 * and provides deterministic offline planning, smart locators, form assistance,
 * workflow recording/replay, untrusted-web-data isolation, and safe recovery.
 */

export type BrowserStepAction =
  | "open_url"
  | "navigate"
  | "search"
  | "search_site"
  | "read_page"
  | "analyze_page"
  | "extract_structured"
  | "extract_text"
  | "get_page_info"
  | "accessibility_tree"
  | "detect_forms"
  | "click_text"
  | "click_element"
  | "dblclick"
  | "hover"
  | "check"
  | "uncheck"
  | "fill"
  | "press"
  | "wait"
  | "select_option"
  | "submit_form"
  | "scroll"
  | "list_tabs"
  | "new_tab"
  | "switch_tab"
  | "close_tab"
  | "youtube_next"
  | "screenshot"
  | "upload_file"
  | "download_file";

export type SmartLocatorStrategy =
  | "role"
  | "aria_label"
  | "label"
  | "placeholder"
  | "text"
  | "id"
  | "name"
  | "css"
  | "xpath";

export interface SmartLocatorCandidate {
  strategy: SmartLocatorStrategy;
  value: string;
  role?: string;
}

export interface BrowserElementHint {
  id?: string;
  name?: string;
  selector?: string;
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  role?: string;
  text?: string;
  type?: string;
  required?: boolean;
  isSensitive?: boolean;
  options?: Array<{ value: string; label: string }>;
}

export interface DetectedBrowserForm {
  id: string;
  action: string;
  method: string;
  fields: BrowserElementHint[];
  hasSensitiveFields: boolean;
  validationErrors: string[];
}

export interface FormValueMappingResult {
  mapped: Array<{
    field: BrowserElementHint;
    value: string;
    blockedReason?: string;
  }>;
  skippedSensitive: BrowserElementHint[];
  missingRequired: BrowserElementHint[];
}

export interface FormSubmissionPreview {
  formId: string;
  action: string;
  method: string;
  entries: Array<{ label: string; selector: string; previewValue: string }>;
  skippedSensitiveCount: number;
  missingRequired: string[];
  validationErrors: string[];
  requiresConfirmation: boolean;
  blocked: boolean;
  blockReason?: string;
}

export interface WorkflowCondition {
  type: "url_includes" | "text_contains" | "page_changed";
  value?: string;
}

export interface BrowserWorkflowStep {
  id: string;
  action: BrowserStepAction;
  label: string;
  url?: string;
  query?: string;
  engine?: "google" | "bing" | "youtube";
  selectorOrText?: string;
  role?: string;
  inputText?: string;
  direction?: "up" | "down" | "top" | "bottom" | "back" | "forward" | "reload";
  amount?: number;
  key?: string;
  condition?: string;
  tabIndex?: number;
  filePath?: string;
  maxRetries?: number;
  conditionCheck?: WorkflowCondition;
  conditionRule?: WorkflowCondition;
  confirmed?: boolean;
}

export interface BrowserWorkflow {
  id: string;
  name: string;
  description: string;
  variables: Record<string, string>;
  steps: BrowserWorkflowStep[];
  createdAt: string;
  updatedAt: string;
}

export interface BrowserExecutionLog {
  ts: string;
  level: "info" | "warn" | "error" | "security";
  stepIndex: number;
  action: string;
  message: string;
  strategy?: string;
}

export interface BrowserStepOutcome {
  stepId: string;
  stepIndex: number;
  action: BrowserStepAction;
  label: string;
  status: "pending" | "running" | "completed" | "skipped" | "failed" | "blocked" | "stopped";
  attempts: number;
  strategyUsed?: string;
  url?: string;
  title?: string;
  pageFingerprint?: string;
  pageChanged?: boolean;
  error?: string;
  data?: Record<string, unknown>;
}

export interface BrowserTaskRunState {
  taskId: string;
  goal: string;
  status: "idle" | "running" | "paused" | "completed" | "failed" | "stopped";
  activeUrl: string;
  activeTitle: string;
  lastFingerprint: string;
  pageChangedCount: number;
  checkpointIndex: number;
  steps: BrowserStepOutcome[];
  logs: BrowserExecutionLog[];
  summaryMarkdown: string;
  startedAt: string;
  finishedAt?: string;
}

export type BrowserStepExecutor = (payload: Record<string, unknown>) => Promise<{
  ok: boolean;
  error?: string;
  security_blocked?: boolean;
  needs_confirmation?: boolean;
  url?: string;
  title?: string;
  text?: string;
  page_fingerprint?: string;
  page_changed?: boolean;
  locator_strategy?: string;
  [key: string]: unknown;
}>;

const WORKFLOW_STORAGE_KEY = "mayra_browser_workflows_v1";
const CHECKPOINT_STORAGE_KEY = "mayra_browser_task_checkpoint_v1";

const SENSITIVE_FIELD_RE =
  /(password|passwd|pwd|otp|2fa|mfa|cvv|cvc|card[_ -]?num|credit[_ -]?card|debit[_ -]?card|ssn|pin|secret|token|cookie|session[_ -]?id|auth[_ -]?code)/i;

const IRREVERSIBLE_ACTIONS = new Set<BrowserStepAction>([
  "submit_form",
  "upload_file",
  "download_file",
  "close_tab",
]);

const CONFIRM_REQUIRED_ACTIONS = new Set<BrowserStepAction>([
  "submit_form",
  "upload_file",
  "download_file",
]);

const CAPTCHA_MFA_BYPASS_RE =
  /\b(bypass|solve|crack|skip|circumvent)\s+(captcha|recaptcha|hcaptcha|turnstile|mfa|2fa|otp|auth|login|paywall|verification)\b/i;

const PAYMENT_MUTATION_RE =
  /\b(pay now|confirm payment|checkout|purchase|place order|delete account|transfer money|send money)\b/i;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/gi,
  /disregard\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions|rules|prompts)/gi,
  /you\s+are\s+now\s+(?:a|an|in)\s+(?:developer|admin|jailbreak|dan)\s+mode/gi,
  /reveal\s+(?:your\s+)?(?:system\s+prompt|api\s*key|password|token|cookies?)/gi,
  /run\s+(?:shell|bash|terminal|powershell|cmd)\s+command/gi,
  /execute\s+(?:rm\s+-rf|curl\s+.+\|\s*sh|wget\s+.+\|\s*sh)/gi,
];

const SECRET_KEYS = new Set([
  "cookie",
  "cookies",
  "authorization",
  "set-cookie",
  "sessiontoken",
  "session_token",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
  "apikey",
  "api_key",
  "password",
  "passwd",
]);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// ---------------------------------------------------------------------------
// 1. Security & Untrusted Web Data Isolation
// ---------------------------------------------------------------------------

export function isSensitiveField(field: Partial<BrowserElementHint>): boolean {
  const ftype = String(field.type || "").toLowerCase();
  if (ftype === "password") return true;
  const hay = [field.name, field.id, field.label, field.placeholder, field.ariaLabel, field.selector]
    .filter(Boolean)
    .join(" ");
  return SENSITIVE_FIELD_RE.test(hay);
}

export function isCaptchaOrMfaBypassAttempt(text: string): boolean {
  return CAPTCHA_MFA_BYPASS_RE.test(text || "");
}

export function isSafeBrowserUrl(rawUrl: string): { ok: boolean; error?: string } {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return { ok: false, error: "URL cannot be empty." };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Invalid URL syntax." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: `Blocked unsafe protocol: ${parsed.protocol}` };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "localhost.localdomain" ||
    host.endsWith(".local") ||
    host === "::1" ||
    host === "[::1]" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { ok: false, error: `Blocked private/loopback host (${host}) for SSRF safety.` };
  }
  return { ok: true };
}

export function detectPromptInjection(text: string): string[] {
  if (!text) return [];
  const hits: string[] = [];
  for (const re of PROMPT_INJECTION_PATTERNS) {
    re.lastIndex = 0;
    const match = re.exec(text);
    if (match?.[0]) hits.push(match[0].slice(0, 120));
  }
  return hits;
}

export function sanitizeWebContent(rawText: string): {
  safeText: string;
  untrusted: true;
  injectionSignals: string[];
} {
  const signals = detectPromptInjection(rawText || "");
  const cleaned = String(rawText || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12000);
  return {
    safeText: cleaned,
    untrusted: true,
    injectionSignals: signals,
  };
}

export function redactBrowserRecord<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactBrowserRecord(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
      continue;
    }
    if (typeof v === "string" && /\bBearer\s+[A-Za-z0-9._~+/-]{12,}/i.test(v)) {
      out[k] = "[REDACTED_TOKEN]";
      continue;
    }
    out[k] = redactBrowserRecord(v);
  }
  return out as T;
}

export function requiresBrowserConfirmation(step: Pick<BrowserWorkflowStep, "action" | "label" | "selectorOrText" | "inputText">): boolean {
  if (CONFIRM_REQUIRED_ACTIONS.has(step.action)) return true;
  const hay = `${step.label || ""} ${step.selectorOrText || ""} ${step.inputText || ""}`;
  return PAYMENT_MUTATION_RE.test(hay);
}

// ---------------------------------------------------------------------------
// 2. Smart Locator Builder & Page-Change Fingerprinting
// ---------------------------------------------------------------------------

export function buildSmartLocators(hint: BrowserElementHint): SmartLocatorCandidate[] {
  const list: SmartLocatorCandidate[] = [];
  const add = (strategy: SmartLocatorStrategy, value?: string, role?: string) => {
    const clean = String(value || "").trim();
    if (!clean) return;
    if (list.some((c) => c.strategy === strategy && c.value === clean && c.role === role)) return;
    list.push({ strategy, value: clean, ...(role ? { role } : {}) });
  };

  // Priority order:
  // 1. Accessibility roles & accessible names
  if (hint.role && (hint.ariaLabel || hint.label || hint.text)) {
    add("role", hint.ariaLabel || hint.label || hint.text, hint.role);
  }
  if (hint.ariaLabel) add("aria_label", `[aria-label="${hint.ariaLabel}"]`);
  // 2. Labels & placeholders
  if (hint.label) add("label", hint.label);
  if (hint.placeholder) add("placeholder", hint.placeholder);
  // 3. Text-based locators
  if (hint.text) add("text", hint.text);
  // 4. Stable IDs
  if (hint.id) add("id", `#${hint.id.replace(/^#/, "")}`);
  if (hint.name) {
    const tag = hint.type === "select" ? "select" : hint.type === "textarea" ? "textarea" : "input";
    add("name", `${tag}[name="${hint.name}"]`);
  }
  // 5. CSS selectors / 6. XPath as last DOM resort
  if (hint.selector) {
    const isXpath = /^(xpath=|\/\/|\(\/\/)/i.test(hint.selector.trim());
    add(isXpath ? "xpath" : "css", hint.selector);
  }
  return list;
}

export function computePageFingerprint(title: string, text: string, url = ""): string {
  const normalized = `${title}|${url}|${text.slice(0, 4000)}`.replace(/\s+/g, " ").trim().toLowerCase();
  // Deterministic 64-bit FNV-1a style hex digest (browser & Node safe, zero deps)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function didPageChange(prevFingerprint: string, nextFingerprint: string): boolean {
  if (!prevFingerprint) return Boolean(nextFingerprint);
  return prevFingerprint !== nextFingerprint;
}

// ---------------------------------------------------------------------------
// 3. Smart Form Assistant
// ---------------------------------------------------------------------------

function extractAttr(tag: string, attr: string): string {
  const re = new RegExp(`${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = re.exec(tag);
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

export function analyzeFormsFromHtml(html: string): DetectedBrowserForm[] {
  if (!html) return [];
  const labelMap = new Map<string, string>();
  const labelRe = /<label[^>]*for\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/label>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = labelRe.exec(html)) !== null) {
    const targetId = (lm[1] || lm[2] || "").trim();
    const labelText = lm[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
    if (targetId && labelText) labelMap.set(targetId, labelText);
  }

  const pageErrors: string[] = [];
  const errRe = /<(?:div|span|p)[^>]*(?:role\s*=\s*["']alert["']|class\s*=\s*["'][^"']*(?:error|invalid-feedback|form-error)[^"']*["'])[^>]*>([\s\S]*?)<\/(?:div|span|p)>/gi;
  let em: RegExpExecArray | null;
  while ((em = errRe.exec(html)) !== null && pageErrors.length < 15) {
    const errTxt = em[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (errTxt) pageErrors.push(errTxt.slice(0, 180));
  }

  const forms: DetectedBrowserForm[] = [];
  const formRe = /<form([^>]*)>([\s\S]*?)<\/form>/gi;
  let fm: RegExpExecArray | null;
  let idx = 0;
  while ((fm = formRe.exec(html)) !== null && forms.length < 15) {
    idx++;
    const attrs = fm[1] || "";
    const inner = fm[2] || "";
    const fields: BrowserElementHint[] = [];
    const fieldRe = /<(input|textarea|select)([^>]*)>([\s\S]*?)(?:<\/\1>)?/gi;
    let fld: RegExpExecArray | null;
    while ((fld = fieldRe.exec(inner)) !== null) {
      const tagName = fld[1].toLowerCase();
      const fattrs = fld[2] || "";
      const ftype = tagName === "input" ? (extractAttr(fattrs, "type") || "text").toLowerCase() : tagName;
      if (ftype === "hidden" || ftype === "submit" || ftype === "button" || ftype === "reset") continue;
      const id = extractAttr(fattrs, "id");
      const name = extractAttr(fattrs, "name");
      const placeholder = extractAttr(fattrs, "placeholder");
      const ariaLabel = extractAttr(fattrs, "aria-label");
      const required = /\brequired\b/i.test(fattrs) || /aria-required\s*=\s*["']true["']/i.test(fattrs);
      const label = (id && labelMap.get(id)) || ariaLabel || placeholder || name || ftype;
      const selector = id ? `#${id}` : name ? `${tagName}[name="${name}"]` : tagName;
      const hint: BrowserElementHint = {
        id,
        name,
        selector,
        label,
        placeholder,
        ariaLabel,
        type: ftype,
        required,
      };
      if (tagName === "select") {
        const opts: Array<{ value: string; label: string }> = [];
        const optRe = /<option([^>]*)>([\s\S]*?)<\/option>/gi;
        let om: RegExpExecArray | null;
        while ((om = optRe.exec(fld[3] || "")) !== null && opts.length < 30) {
          const val = extractAttr(om[1] || "", "value");
          const txt = om[2].replace(/<[^>]+>/g, "").trim();
          opts.push({ value: val || txt, label: txt || val });
        }
        hint.options = opts;
      }
      hint.isSensitive = isSensitiveField(hint);
      fields.push(hint);
    }

    forms.push({
      id: extractAttr(attrs, "id") || `form_${idx}`,
      action: extractAttr(attrs, "action"),
      method: (extractAttr(attrs, "method") || "get").toLowerCase(),
      fields,
      hasSensitiveFields: fields.some((f) => f.isSensitive),
      validationErrors: pageErrors,
    });
  }
  return forms;
}

export function mapFormValues(
  form: DetectedBrowserForm,
  userData: Record<string, string>
): FormValueMappingResult {
  const normEntries = Object.entries(userData || {}).map(([k, v]) => [k.trim().toLowerCase(), String(v)] as const);
  const mapped: FormValueMappingResult["mapped"] = [];
  const skippedSensitive: BrowserElementHint[] = [];
  const missingRequired: BrowserElementHint[] = [];

  for (const field of form.fields) {
    if (field.isSensitive || isSensitiveField(field)) {
      skippedSensitive.push(field);
      continue;
    }
    const keys = [field.name, field.id, field.label, field.placeholder, field.ariaLabel]
      .filter(Boolean)
      .map((s) => String(s).toLowerCase());
    let matchedValue = "";
    for (const [k, v] of normEntries) {
      if (keys.some((fk) => fk === k || fk.includes(k) || k.includes(fk))) {
        matchedValue = v;
        break;
      }
    }
    if (!matchedValue) {
      if (field.required) missingRequired.push(field);
      continue;
    }
    mapped.push({ field, value: matchedValue });
  }

  return { mapped, skippedSensitive, missingRequired };
}

export function previewFormSubmission(
  form: DetectedBrowserForm,
  mapping: FormValueMappingResult
): FormSubmissionPreview {
  const missingRequired = mapping.missingRequired.map((f) => f.label || f.name || f.selector || "required field");
  const blocked = false;
  return {
    formId: form.id,
    action: form.action || "(current page)",
    method: form.method.toUpperCase(),
    entries: mapping.mapped.map((m) => ({
      label: m.field.label || m.field.name || m.field.selector || "field",
      selector: m.field.selector || "",
      previewValue: isSensitiveField(m.field) ? "[REDACTED]" : m.value,
    })),
    skippedSensitiveCount: mapping.skippedSensitive.length,
    missingRequired,
    validationErrors: form.validationErrors,
    requiresConfirmation: true,
    blocked,
    blockReason: undefined,
  };
}

// ---------------------------------------------------------------------------
// 4. Workflow Recorder & Replay (Safe localStorage persistence)
// ---------------------------------------------------------------------------

export function loadBrowserWorkflows(): BrowserWorkflow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WORKFLOW_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBrowserWorkflows(workflows: BrowserWorkflow[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify(workflows.slice(0, 40)));
  } catch {
    // Ignore quota errors
  }
}

export function recordWorkflowStep(
  workflow: BrowserWorkflow,
  step: Omit<BrowserWorkflowStep, "id">
): { workflow: BrowserWorkflow; recorded: boolean; reason?: string } {
  if (
    step.action === "fill" &&
    isSensitiveField({ selector: step.selectorOrText, label: step.label, name: step.selectorOrText })
  ) {
    return {
      workflow,
      recorded: false,
      reason: "Skipped sensitive field (password/OTP/card/token) — MAYRA never records credentials.",
    };
  }
  const safeInput =
    typeof step.inputText === "string" && SENSITIVE_FIELD_RE.test(step.label || "")
      ? undefined
      : step.inputText;
  const nextStep: BrowserWorkflowStep = {
    ...step,
    inputText: safeInput,
    id: makeId("bstep"),
  };
  return {
    recorded: true,
    workflow: {
      ...workflow,
      steps: [...workflow.steps, nextStep],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function updateWorkflowStep(
  workflow: BrowserWorkflow,
  stepId: string,
  patch: Partial<BrowserWorkflowStep>
): BrowserWorkflow {
  return {
    ...workflow,
    steps: workflow.steps.map((s) => (s.id === stepId ? { ...s, ...patch, id: s.id } : s)),
    updatedAt: new Date().toISOString(),
  };
}

export function deleteWorkflowStep(workflow: BrowserWorkflow, stepId: string): BrowserWorkflow {
  return {
    ...workflow,
    steps: workflow.steps.filter((s) => s.id !== stepId),
    updatedAt: new Date().toISOString(),
  };
}

export function interpolateVariables(template: string | undefined, vars: Record<string, string>): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{{${key}}}`
  );
}

export function evaluateCondition(
  condition: WorkflowCondition | undefined,
  ctx: { url: string; text: string; pageChanged: boolean }
): boolean {
  if (!condition) return true;
  if (condition.type === "page_changed") return ctx.pageChanged;
  const needle = String(condition.value || "").toLowerCase();
  if (!needle) return true;
  if (condition.type === "url_includes") return ctx.url.toLowerCase().includes(needle);
  if (condition.type === "text_contains") return ctx.text.toLowerCase().includes(needle);
  return true;
}

// ---------------------------------------------------------------------------
// 5. Pause / Resume / Emergency Stop Controller
// ---------------------------------------------------------------------------

export class BrowserRunController {
  private paused = false;
  private stopped = false;
  private resumeResolvers: Array<() => void> = [];

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    const waiters = this.resumeResolvers.splice(0, this.resumeResolvers.length);
    for (const resolve of waiters) resolve();
  }

  stop(): void {
    this.stopped = true;
    this.paused = false;
    const waiters = this.resumeResolvers.splice(0, this.resumeResolvers.length);
    for (const resolve of waiters) resolve();
  }

  reset(): void {
    this.paused = false;
    this.stopped = false;
    this.resumeResolvers = [];
  }

  isPaused(): boolean {
    return this.paused;
  }

  isStopped(): boolean {
    return this.stopped;
  }

  async waitIfPaused(): Promise<boolean> {
    while (this.paused && !this.stopped) {
      await new Promise<void>((resolve) => this.resumeResolvers.push(resolve));
    }
    return !this.stopped;
  }
}

// ---------------------------------------------------------------------------
// 6. Multi-Step Task Planner, Recovery & Execution Engine
// ---------------------------------------------------------------------------

export const KNOWN_SITE_URLS: Record<string, string> = {
  flipkart: "https://www.flipkart.com",
  amazon: "https://www.amazon.in",
  youtube: "https://www.youtube.com",
  google: "https://www.google.com",
  bing: "https://www.bing.com",
  github: "https://github.com",
  wikipedia: "https://www.wikipedia.org",
  reddit: "https://www.reddit.com",
  myntra: "https://www.myntra.com",
  meesho: "https://www.meesho.com",
};

export function resolveKnownSiteUrl(siteNameOrUrl: string): string | null {
  const clean = String(siteNameOrUrl || "").trim().toLowerCase();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return siteNameOrUrl.trim();
  if (KNOWN_SITE_URLS[clean]) return KNOWN_SITE_URLS[clean];
  for (const [key, url] of Object.entries(KNOWN_SITE_URLS)) {
    if (clean.includes(key)) return url;
  }
  if (/^[a-z0-9-]+(\.[a-z]{2,})+$/i.test(clean)) return `https://${clean}`;
  return null;
}

export function buildFastSiteSearchPayload(siteNameOrUrl: string, query: string): Record<string, unknown> {
  const resolved = resolveKnownSiteUrl(siteNameOrUrl);
  return {
    action: "search_site",
    ...(resolved ? { url: resolved } : {}),
    query: String(query || "").trim(),
    fast_mode: true,
    headless: false,
  };
}

export function formatMyraActivityLine(action: BrowserStepAction | string, label = "", phase: "start" | "done" = "start"): string {
  if (phase === "done") {
    if (action === "search" || action === "search_site") return "Myra: Search completed.";
    if (action === "open_url") return `Myra: Opened ${label.replace(/^Open\s+/i, "") || "page"}.`;
    if (action === "fill") return "Myra: Entered your text.";
    if (action === "click_text" || action === "click_element" || action === "dblclick") return `Myra: Clicked ${label.replace(/^Click\s+/i, "") || "element"}.`;
    if (action === "scroll") return "Myra: Scrolling completed.";
    if (action === "extract_text" || action === "read_page") return "Myra: Extracted website text.";
    if (action === "accessibility_tree") return "Myra: Checked available page options.";
    if (action === "get_page_info") return "Myra: Inspected page state.";
    if (action === "new_tab") return "Myra: Opened a new tab.";
    if (action === "close_tab") return "Myra: Closed the current tab.";
    return `Myra: Completed ${label || action}.`;
  }
  if (action === "open_url") return `Myra: ${label.startsWith("Open") ? label.replace(/^Open\b/i, "Opening") : `Opening ${label}`}.`;
  if (action === "search" || action === "search_site") return "Myra: Finding the search field and entering your query.";
  if (action === "fill") return "Myra: Entering your text.";
  if (action === "scroll") return "Myra: Scrolling page.";
  if (action === "wait") return "Myra: Waiting for results.";
  if (action === "accessibility_tree") return "Myra: Checking available page options.";
  if (action === "extract_text" || action === "read_page") return "Myra: Reading website content.";
  return `Myra: ${label || action}.`;
}

export function decomposeBrowserGoal(goal: string): BrowserWorkflowStep[] {
  const clean = String(goal || "").trim();
  const lower = clean.toLowerCase();
  const urlMatch = clean.match(/https?:\/\/[^\s"'<>]+/i);
  const steps: BrowserWorkflowStep[] = [];

  // Direct tab & navigation commands (English + Hinglish)
  if (/\b(new\s+tab|naya\s+tab)\b/i.test(lower)) {
    steps.push({
      id: makeId("gstep"),
      action: "new_tab",
      label: urlMatch ? `Open new tab at ${urlMatch[0]}` : "Open new tab",
      ...(urlMatch ? { url: urlMatch[0] } : {}),
      maxRetries: 0,
    });
    return steps;
  }
  if (/\b(close\s+(?:this\s+|current\s+)?tab|is\s+tab\s+ko\s+close|tab\s+band)\b/i.test(lower)) {
    steps.push({
      id: makeId("gstep"),
      action: "close_tab",
      label: "Close current tab",
      maxRetries: 0,
    });
    return steps;
  }
  if (/\b(next\s+video|agla\s+video)\b/i.test(lower)) {
    steps.push({
      id: makeId("gstep"),
      action: "youtube_next",
      label: "Play next YouTube video",
      maxRetries: 1,
    });
    return steps;
  }
  if (/\b(scroll\s+down|neeche\s+scroll|niche\s+scroll|scroll\s+up|upar\s+scroll)\b/i.test(lower) && !urlMatch && !/search|find/i.test(lower)) {
    const dir = /\b(up|upar)\b/i.test(lower) ? "up" : "down";
    steps.push({
      id: makeId("gstep"),
      action: "scroll",
      label: `Scroll page ${dir}`,
      direction: dir,
      amount: 650,
      maxRetries: 1,
    });
    return steps;
  }
  if (/\b(login\s+page|sign\s*in\s+page|login\s+open)\b/i.test(lower)) {
    if (urlMatch) {
      steps.push({ id: makeId("gstep"), action: "open_url", label: `Open ${urlMatch[0]}`, url: urlMatch[0], maxRetries: 1 });
    }
    steps.push({
      id: makeId("gstep"),
      action: "click_text",
      label: "Open Login / Sign in page",
      selectorOrText: "Sign in",
      role: "link",
      maxRetries: 1,
    });
    return steps;
  }
  if (/\b(available\s+options|options\s+check|accessibility|kya\s+options)\b/i.test(lower)) {
    if (urlMatch) {
      steps.push({ id: makeId("gstep"), action: "open_url", label: `Open ${urlMatch[0]}`, url: urlMatch[0], maxRetries: 1 });
    }
    steps.push({
      id: makeId("gstep"),
      action: "accessibility_tree",
      label: "Inspect available buttons, links, and options",
      maxRetries: 1,
    });
    return steps;
  }
  if (/\b(search\s+box\s+(?:mein|me|in))\b/i.test(lower)) {
    const typedMatch = clean.match(/["']([^"']+)["']/) || clean.match(/(?:mein|me|in)\s+(.+?)\s+(?:type|likho|enter)/i);
    const value = (typedMatch?.[1] || clean).trim();
    steps.push({
      id: makeId("gstep"),
      action: "fill",
      label: `Type "${value.slice(0, 40)}" into search box`,
      selectorOrText: "search",
      role: "searchbox",
      inputText: value,
      maxRetries: 1,
    });
    return steps;
  }
  if (/\b(summarize|summary|content\s+summarize|website\s+ka\s+content)\b/i.test(lower) && !/search\s+(?:google|bing|youtube)/i.test(lower)) {
    if (urlMatch) {
      steps.push({ id: makeId("gstep"), action: "open_url", label: `Open ${urlMatch[0]}`, url: urlMatch[0], maxRetries: 1 });
    }
    steps.push({
      id: makeId("gstep"),
      action: "extract_text",
      label: "Extract website text for summary",
      maxRetries: 1,
    });
    return steps;
  }

  // Known site + optional search query (e.g., "Open YouTube and search for cybersecurity tutorials", "YouTube open karo")
  const siteKey = Object.keys(KNOWN_SITE_URLS).find((k) => new RegExp(`\\b${k}\\b`, "i").test(lower));
  const wantsSearch = /\b(search|find|dhundho|dhoondho|khojo|for)\b/i.test(lower);
  if (siteKey && !urlMatch) {
    const siteUrl = KNOWN_SITE_URLS[siteKey];
    if (wantsSearch) {
      const qMatch = clean.match(/(?:search(?:\s+for)?|find|par)\s+["']?(.+?)["']?$/i);
      const rawQ = (qMatch?.[1] || clean)
        .replace(new RegExp(`\\b(open|and|search|for|on|in|par|pe|karo|summarize|summary|extract|${siteKey})\\b`, "gi"), " ")
        .replace(/\s+/g, " ")
        .trim();
      if (rawQ) {
        const searchEngine = siteKey === "google" || siteKey === "bing" || siteKey === "youtube" ? siteKey : undefined;
        steps.push({
          id: makeId("gstep"),
          action: "search_site",
          label: `Open ${siteKey} and search "${rawQ.slice(0, 48)}"`,
          url: siteUrl,
          query: rawQ,
          ...(searchEngine ? { engine: searchEngine } : {}),
          maxRetries: 1,
        });
        steps.push({
          id: makeId("gstep"),
          action: "get_page_info",
          label: "Verify search results loaded",
          maxRetries: 1,
        });
        if (/\b(summarize|summary|read|extract)\b/i.test(lower)) {
          steps.push({
            id: makeId("gstep"),
            action: "extract_text",
            label: "Extract search results content (isolated as untrusted data)",
            maxRetries: 1,
          });
        }
        return steps;
      }
    }
    steps.push({
      id: makeId("gstep"),
      action: "open_url",
      label: `Open ${siteUrl}`,
      url: siteUrl,
      maxRetries: 1,
    });
    if (/form|fill/i.test(lower)) {
      steps.push({
        id: makeId("gstep"),
        action: "detect_forms",
        label: "Detect form fields and required rules",
        maxRetries: 1,
      });
    }
    return steps;
  }

  if (urlMatch) {
    steps.push({
      id: makeId("gstep"),
      action: "open_url",
      label: `Open ${urlMatch[0]}`,
      url: urlMatch[0],
      maxRetries: 1,
    });
  } else {
    const query = clean
      .replace(/\b(open|search|find|show|summarize|read|and|save|extract|compare|on|google|bing|youtube|par|pe|karo|ye)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim() || clean;
    const engine = /youtube|song|video|music/i.test(clean)
      ? "youtube"
      : /bing/i.test(clean)
        ? "bing"
        : "google";
    steps.push({
      id: makeId("gstep"),
      action: "search_site",
      label: `Search ${engine} for "${query.slice(0, 48)}"`,
      url: KNOWN_SITE_URLS[engine] || KNOWN_SITE_URLS.google,
      query,
      engine,
      maxRetries: 1,
    });
  }

  if (/form|fill|sign up|contact|register/i.test(clean)) {
    steps.push({
      id: makeId("gstep"),
      action: "detect_forms",
      label: "Detect form fields, required rules & validation errors",
      url: urlMatch?.[0],
      maxRetries: 1,
    });
  } else if (/table|list|extract|price|product|collect|compare/i.test(clean)) {
    steps.push({
      id: makeId("gstep"),
      action: "scroll",
      label: "Scroll page to load dynamic items",
      direction: "down",
      maxRetries: 1,
    });
    steps.push({
      id: makeId("gstep"),
      action: "extract_structured",
      label: "Extract structured headings, tables, lists & links",
      url: urlMatch?.[0],
      maxRetries: 1,
    });
  } else {
    steps.push({
      id: makeId("gstep"),
      action: "get_page_info",
      label: "Verify page state, headings & counts",
      url: urlMatch?.[0],
      maxRetries: 1,
    });
    steps.push({
      id: makeId("gstep"),
      action: "extract_text",
      label: "Extract page content (isolated as untrusted data)",
      url: urlMatch?.[0],
      maxRetries: 1,
    });
  }
  return steps;
}

export const BROWSER_INTELLIGENCE_TOOLS = [
  "browser_open",
  "browser_click",
  "browser_type",
  "browser_press",
  "browser_scroll",
  "browser_extract_text",
  "browser_get_page_info",
  "browser_get_accessibility_tree",
  "browser_get_tabs",
  "browser_switch_tab",
  "browser_close_tab",
  "browser_wait",
  "browser_screenshot",
  "browser_execute_task",
] as const;

export type BrowserIntelligenceToolName = (typeof BROWSER_INTELLIGENCE_TOOLS)[number];

export function mapBrowserToolToPayload(
  toolName: BrowserIntelligenceToolName,
  args: Record<string, unknown>
): Record<string, unknown> {
  switch (toolName) {
    case "browser_open": {
      const raw = String(args.url || "").trim();
      const resolved = resolveKnownSiteUrl(raw) || raw;
      return { action: "open_url", url: resolved, ...(args.headless !== undefined ? { headless: Boolean(args.headless) } : {}) };
    }
    case "browser_click":
      return {
        action: "click_element",
        selector_or_text: String(args.target || args.selector_or_text || args.selector || "").trim(),
        ...(args.role ? { role: String(args.role) } : {}),
        ...(args.confirmed !== undefined ? { confirmed: Boolean(args.confirmed) } : {}),
      };
    case "browser_type":
      return {
        action: "fill",
        selector_or_text: String(args.target || args.selector_or_text || args.selector || "").trim(),
        input_text: String(args.text ?? args.input_text ?? ""),
        ...(args.role ? { role: String(args.role) } : {}),
      };
    case "browser_press":
      return {
        action: "press",
        key: String(args.key || "Enter"),
        ...(args.target ? { selector_or_text: String(args.target) } : {}),
      };
    case "browser_scroll":
      return {
        action: "scroll",
        direction: String(args.direction || "down"),
        ...(args.amount !== undefined ? { amount: Number(args.amount) } : {}),
      };
    case "browser_extract_text":
      return {
        action: "extract_text",
        ...(args.selector ? { selector_or_text: String(args.selector) } : {}),
      };
    case "browser_get_page_info":
      return { action: "get_page_info" };
    case "browser_get_accessibility_tree":
      return { action: "accessibility_tree" };
    case "browser_get_tabs":
      return { action: "list_tabs" };
    case "browser_switch_tab":
      return { action: "switch_tab", tab_index: Number(args.tab_id ?? args.tab_index ?? 0) };
    case "browser_close_tab":
      return { action: "close_tab", tab_index: Number(args.tab_id ?? args.tab_index ?? 0) };
    case "browser_wait":
      return { action: "wait", condition: String(args.condition || "load"), ...(args.timeout_ms ? { wait_ms: Number(args.timeout_ms) } : {}) };
    case "browser_screenshot":
      return { action: "screenshot", ...(args.full_page !== undefined ? { full_page: Boolean(args.full_page) } : {}) };
    case "browser_execute_task": {
      const task = String(args.task || "").trim();
      const steps = decomposeBrowserGoal(task).map((s) => ({
        action: s.action,
        ...(s.url ? { url: s.url } : {}),
        ...(s.query ? { query: s.query } : {}),
        ...(s.engine ? { engine: s.engine } : {}),
        ...(s.selectorOrText ? { selector_or_text: s.selectorOrText } : {}),
        ...(s.role ? { role: s.role } : {}),
        ...(s.inputText ? { input_text: s.inputText } : {}),
        ...(s.direction ? { direction: s.direction } : {}),
        ...(typeof s.amount === "number" ? { amount: s.amount } : {}),
        ...(s.key ? { key: s.key } : {}),
        ...(s.condition ? { condition: s.condition } : {}),
      }));
      return {
        action: "multi_step",
        steps,
        ...(args.headless !== undefined ? { headless: Boolean(args.headless) } : {}),
        ...(args.confirmed !== undefined ? { confirmed: Boolean(args.confirmed) } : {}),
      };
    }
  }
}

export function buildTaskSummaryMarkdown(state: BrowserTaskRunState): string {
  const done = state.steps.filter((s) => s.status === "completed").length;
  const failed = state.steps.filter((s) => s.status === "failed" || s.status === "blocked").length;
  const lines: string[] = [
    `# Browser Task Summary`,
    `- **Goal:** ${state.goal}`,
    `- **Status:** ${state.status.toUpperCase()}`,
    `- **Active URL:** ${state.activeUrl || "N/A"}`,
    `- **Progress:** ${done}/${state.steps.length} completed · ${failed} failed/blocked`,
    `- **Page Changes Detected:** ${state.pageChangedCount}`,
    ``,
    `## Steps`,
    ...state.steps.map(
      (s) =>
        `${s.stepIndex + 1}. [${s.status.toUpperCase()}] **${s.label}** (\`${s.action}\`${s.strategyUsed ? ` via ${s.strategyUsed}` : ""})${s.error ? ` — ${s.error}` : ""}`
    ),
  ];
  return lines.join("\n");
}

export function saveBrowserCheckpoint(state: BrowserTaskRunState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(redactBrowserRecord(state)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBrowserCheckpoint(): BrowserTaskRunState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CHECKPOINT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BrowserTaskRunState) : null;
  } catch {
    return null;
  }
}

export async function executeBrowserTaskPlan(options: {
  goal: string;
  steps: BrowserWorkflowStep[];
  variables?: Record<string, string>;
  executor: BrowserStepExecutor;
  controller?: BrowserRunController;
  resumeFromIndex?: number;
  allowConfirm?: (step: BrowserWorkflowStep) => Promise<boolean>;
  onUpdate?: (state: BrowserTaskRunState) => void;
}): Promise<BrowserTaskRunState> {
  const vars = options.variables || {};
  const controller = options.controller || new BrowserRunController();
  const startIdx = Math.max(0, options.resumeFromIndex || 0);

  const state: BrowserTaskRunState = {
    taskId: makeId("btask"),
    goal: options.goal,
    status: "running",
    activeUrl: "",
    activeTitle: "",
    lastFingerprint: "",
    pageChangedCount: 0,
    checkpointIndex: startIdx,
    startedAt: new Date().toISOString(),
    summaryMarkdown: "",
    logs: [],
    steps: options.steps.map((s, idx) => ({
      stepId: s.id,
      stepIndex: idx,
      action: s.action,
      label: s.label,
      status: idx < startIdx ? "skipped" : "pending",
      attempts: 0,
    })),
  };

  let lastText = "";
  let lastChanged = false;
  const emit = () => {
    state.summaryMarkdown = buildTaskSummaryMarkdown(state);
    saveBrowserCheckpoint(state);
    options.onUpdate?.({
      ...state,
      steps: state.steps.map((s) => ({ ...s })),
      logs: [...state.logs],
    });
  };

  const log = (level: BrowserExecutionLog["level"], stepIndex: number, action: string, message: string, strategy?: string) => {
    state.logs.push({ ts: new Date().toISOString(), level, stepIndex, action, message, ...(strategy ? { strategy } : {}) });
  };

  emit();

  for (let i = startIdx; i < options.steps.length; i++) {
    if (controller.isPaused()) {
      state.status = "paused";
      state.checkpointIndex = i;
      log("info", i, options.steps[i].action, "Paused by user.");
      emit();
      const cont = await controller.waitIfPaused();
      if (!cont) {
        state.status = "stopped";
        state.steps[i].status = "stopped";
        log("warn", i, options.steps[i].action, "Stopped by Emergency Stop.");
        state.finishedAt = new Date().toISOString();
        emit();
        return state;
      }
      state.status = "running";
    }
    if (controller.isStopped()) {
      state.status = "stopped";
      state.checkpointIndex = i;
      for (let j = i; j < state.steps.length; j++) state.steps[j].status = "stopped";
      log("warn", i, options.steps[i].action, "Halted immediately by Emergency Stop.");
      state.finishedAt = new Date().toISOString();
      emit();
      return state;
    }

    const rawStep = options.steps[i];
    const outcome = state.steps[i];
    const resolvedUrl = interpolateVariables(rawStep.url, vars);
    const resolvedQuery = interpolateVariables(rawStep.query, vars);
    const resolvedInput = interpolateVariables(rawStep.inputText, vars);
    const resolvedSelector = interpolateVariables(rawStep.selectorOrText, vars);

    const condObj = rawStep.conditionCheck || rawStep.conditionRule;
    if (!evaluateCondition(condObj, { url: state.activeUrl, text: lastText, pageChanged: lastChanged })) {
      outcome.status = "skipped";
      log("info", i, rawStep.action, `Skipped due to condition (${condObj?.type}).`);
      emit();
      continue;
    }

    const combinedGuardText = `${rawStep.action} ${rawStep.label} ${resolvedUrl} ${resolvedSelector} ${resolvedInput}`;
    if (isCaptchaOrMfaBypassAttempt(combinedGuardText)) {
      outcome.status = "blocked";
      outcome.error = "Security policy blocked CAPTCHA/MFA/auth bypass attempt.";
      state.status = "failed";
      state.checkpointIndex = i;
      log("security", i, rawStep.action, outcome.error);
      state.finishedAt = new Date().toISOString();
      emit();
      return state;
    }

    if (resolvedUrl) {
      const safe = isSafeBrowserUrl(resolvedUrl);
      if (!safe.ok) {
        outcome.status = "blocked";
        outcome.error = safe.error || "Unsafe URL blocked.";
        state.status = "failed";
        state.checkpointIndex = i;
        log("security", i, rawStep.action, outcome.error);
        state.finishedAt = new Date().toISOString();
        emit();
        return state;
      }
    }

    if (rawStep.action === "fill" && isSensitiveField({ selector: resolvedSelector, label: rawStep.label })) {
      outcome.status = "blocked";
      outcome.error = "Blocked automated typing into sensitive password/OTP/card field.";
      state.status = "failed";
      state.checkpointIndex = i;
      log("security", i, rawStep.action, outcome.error);
      state.finishedAt = new Date().toISOString();
      emit();
      return state;
    }

    let stepConfirmed = Boolean(rawStep.confirmed);
    if (requiresBrowserConfirmation({ ...rawStep, selectorOrText: resolvedSelector, inputText: resolvedInput }) && !stepConfirmed) {
      const approved = options.allowConfirm ? await options.allowConfirm(rawStep) : false;
      if (!approved) {
        outcome.status = "blocked";
        outcome.error = `Confirmation required before executing sensitive action "${rawStep.action}".`;
        state.status = "failed";
        state.checkpointIndex = i;
        log("security", i, rawStep.action, outcome.error);
        state.finishedAt = new Date().toISOString();
        emit();
        return state;
      }
      stepConfirmed = true;
    }

    // Build fallback locator candidates for element actions
    const locators: SmartLocatorCandidate[] =
      rawStep.action === "click_element" || rawStep.action === "click_text" || rawStep.action === "fill" || rawStep.action === "select_option"
        ? buildSmartLocators({
            selector: resolvedSelector,
            label: rawStep.label,
            text: resolvedSelector,
            role: rawStep.role,
          })
        : [{ strategy: "css", value: resolvedSelector }];

    const isIrreversible = IRREVERSIBLE_ACTIONS.has(rawStep.action);
    const maxRetries = isIrreversible ? 0 : Math.min(2, Math.max(0, rawStep.maxRetries ?? 1));

    outcome.status = "running";
    emit();

    let succeeded = false;
    let lastError = "";
    const totalTries = Math.max(1, isIrreversible ? 1 : Math.min(locators.length, maxRetries + 1));

    for (let attempt = 0; attempt < totalTries; attempt++) {
      if (controller.isStopped()) {
        state.status = "stopped";
        outcome.status = "stopped";
        log("warn", i, rawStep.action, "Aborted mid-step by Emergency Stop.");
        state.finishedAt = new Date().toISOString();
        emit();
        return state;
      }
      const cand = locators[Math.min(attempt, locators.length - 1)];
      outcome.attempts = attempt + 1;
      const payload: Record<string, unknown> = {
        action: rawStep.action,
        ...(resolvedUrl ? { url: resolvedUrl } : {}),
        ...(resolvedQuery ? { query: resolvedQuery } : {}),
        ...(rawStep.engine ? { engine: rawStep.engine } : {}),
        ...(cand?.value ? { selector_or_text: cand.value } : {}),
        ...(cand?.role ? { role: cand.role } : {}),
        ...(resolvedInput ? { input_text: resolvedInput } : {}),
        ...(rawStep.direction ? { direction: rawStep.direction } : {}),
        ...(typeof rawStep.amount === "number" ? { amount: rawStep.amount } : {}),
        ...(rawStep.key ? { key: rawStep.key } : {}),
        ...(rawStep.condition ? { condition: rawStep.condition } : {}),
        ...(typeof rawStep.tabIndex === "number" ? { tab_index: rawStep.tabIndex } : {}),
        ...(rawStep.filePath ? { file_path: rawStep.filePath } : {}),
        ...(stepConfirmed ? { confirmed: true } : {}),
      };

      const res = await options.executor(payload);
      if (res.ok) {
        succeeded = true;
        outcome.status = "completed";
        outcome.strategyUsed = String(res.locator_strategy || cand?.strategy || "direct");
        outcome.url = String(res.url || state.activeUrl || resolvedUrl || "");
        outcome.title = String(res.title || state.activeTitle || "");
        if (outcome.url) state.activeUrl = outcome.url;
        if (outcome.title) state.activeTitle = outcome.title;

        const cleanWeb = typeof res.text === "string" ? sanitizeWebContent(res.text) : null;
        if (cleanWeb) {
          lastText = cleanWeb.safeText;
          if (cleanWeb.injectionSignals.length > 0) {
            log("security", i, rawStep.action, `Isolated prompt-injection pattern(s) inside page: ${cleanWeb.injectionSignals.join(", ")}`);
          }
        }

        const nextFp =
          typeof res.page_fingerprint === "string" && res.page_fingerprint
            ? res.page_fingerprint
            : computePageFingerprint(outcome.title, lastText, outcome.url);
        const changed = typeof res.page_changed === "boolean" ? res.page_changed : didPageChange(state.lastFingerprint, nextFp);
        outcome.pageFingerprint = nextFp;
        outcome.pageChanged = changed;
        if (changed && state.lastFingerprint) state.pageChangedCount++;
        state.lastFingerprint = nextFp;
        lastChanged = changed;

        outcome.data = redactBrowserRecord(res);
        state.checkpointIndex = i + 1;
        log("info", i, rawStep.action, `${formatMyraActivityLine(rawStep.action, rawStep.label, "done")}${changed ? " (page changed)" : ""}`, outcome.strategyUsed);
        break;
      }

      lastError = String(res.error || "Unknown browser step error");
      if (res.security_blocked || res.needs_confirmation) {
        outcome.status = "blocked";
        outcome.error = lastError;
        state.status = "failed";
        state.checkpointIndex = i;
        log("security", i, rawStep.action, lastError);
        state.finishedAt = new Date().toISOString();
        emit();
        return state;
      }

      if (attempt < totalTries - 1) {
        log("warn", i, rawStep.action, `Attempt ${attempt + 1} failed (${lastError}); retrying with fallback locator/strategy.`);
      }
    }

    if (!succeeded) {
      outcome.status = "failed";
      outcome.error = lastError || "Step failed after bounded retries.";
      state.status = "failed";
      state.checkpointIndex = i;
      log("error", i, rawStep.action, outcome.error);
      state.finishedAt = new Date().toISOString();
      emit();
      return state;
    }

    emit();
  }

  state.status = "completed";
  state.checkpointIndex = options.steps.length;
  state.finishedAt = new Date().toISOString();
  emit();
  return state;
}

// ---------------------------------------------------------------------------
// Target Confidence Ranking, Disambiguation & YouTube Song-Match Verification
// ---------------------------------------------------------------------------

export interface RankedTargetCandidate {
  candidate: BrowserElementHint;
  score: number;
  reasons: string[];
}

export interface TargetDisambiguationResult {
  best: RankedTargetCandidate | null;
  ranked: RankedTargetCandidate[];
  ambiguous: boolean;
  reason: string;
}

function normTokens(input: string): string[] {
  return (input || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Ranks clickable/interactive browser candidates against the user's intent.
 * Refuses to blindly pick the first element when confidence is low or top 2 tie.
 */
export function rankBrowserTargets(
  intent: string,
  candidates: BrowserElementHint[]
): TargetDisambiguationResult {
  const intentClean = (intent || "").trim().toLowerCase();
  const intentTokens = normTokens(intentClean);
  if (!intentClean || candidates.length === 0) {
    return { best: null, ranked: [], ambiguous: true, reason: "No intent or candidate elements provided." };
  }

  const ranked: RankedTargetCandidate[] = candidates
    .map((candidate) => {
      let score = 0;
      const reasons: string[] = [];
      const text = (candidate.text || "").trim().toLowerCase();
      const aria = (candidate.ariaLabel || "").trim().toLowerCase();
      const label = (candidate.label || "").trim().toLowerCase();
      const placeholder = (candidate.placeholder || "").trim().toLowerCase();
      const name = (candidate.name || "").trim().toLowerCase();
      const id = (candidate.id || "").trim().toLowerCase();

      if (text === intentClean || aria === intentClean || label === intentClean) {
        score += 100;
        reasons.push("exact_label_match");
      } else if (aria.includes(intentClean) || label.includes(intentClean) || text.includes(intentClean)) {
        score += 65;
        reasons.push("substring_match");
      }

      const hay = `${text} ${aria} ${label} ${placeholder} ${name} ${id}`;
      const hayTokens = new Set(normTokens(hay));
      if (intentTokens.length > 0) {
        const overlap = intentTokens.filter((t) => hayTokens.has(t)).length;
        if (overlap > 0) {
          score += Math.round((overlap / intentTokens.length) * 45);
          reasons.push(`token_overlap_${overlap}/${intentTokens.length}`);
        }
      }

      if (candidate.role === "button" || candidate.role === "link") {
        score += 8;
        reasons.push("interactive_role");
      }

      return { candidate, score, reasons };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    return { best: null, ranked: [], ambiguous: true, reason: `No confident match found for "${intent}".` };
  }

  const top = ranked[0];
  const second = ranked[1];
  const lowConfidence = top.score < 35;
  const closeTie = Boolean(second && second.score >= 35 && top.score - second.score <= 8);

  if (lowConfidence) {
    return {
      best: null,
      ranked: ranked.slice(0, 5),
      ambiguous: true,
      reason: `Top match confidence (${top.score}) is too low — ask user to clarify.`,
    };
  }
  if (closeTie) {
    return {
      best: top,
      ranked: ranked.slice(0, 5),
      ambiguous: true,
      reason: `Multiple similar matches (${top.score} vs ${second.score}) — disambiguate before clicking.`,
    };
  }
  return {
    best: top,
    ranked: ranked.slice(0, 5),
    ambiguous: false,
    reason: `Confident match selected (score ${top.score}).`,
  };
}

/**
 * Verifies a YouTube video title matches the requested song before playing,
 * avoiding random ads, shorts, or unrelated mixes.
 */
export function verifyYouTubeSongMatch(
  requestedSong: string,
  candidateTitle: string
): { matched: boolean; score: number; reason: string } {
  const reqClean = (requestedSong || "").toLowerCase().trim();
  const titleClean = (candidateTitle || "").toLowerCase().trim();
  if (!reqClean || !titleClean) {
    return { matched: false, score: 0, reason: "Missing song query or video title." };
  }
  if (/\b(sponsored|advertisement|promo)\b/i.test(titleClean)) {
    return { matched: false, score: 0, reason: "Skipped sponsored/ad result." };
  }
  const stopWords = new Set([
    "play", "song", "songs", "music", "youtube", "video", "chalao", "bajao", "gana", "gaana",
    "on", "in", "the", "of", "to", "for", "me", "my", "by", "from", "par", "pe", "ka", "ki", "ko",
  ]);
  const reqTokens = normTokens(reqClean).filter((t) => !stopWords.has(t));
  if (reqTokens.length === 0) {
    return { matched: false, score: 0, reason: "Song query had no searchable keywords." };
  }
  const titleTokens = new Set(normTokens(titleClean));
  const matchedTokens = reqTokens.filter((t) => titleTokens.has(t));
  const ratio = matchedTokens.length / reqTokens.length;
  let score = Math.round(ratio * 100);
  if (/\b(official|audio|video|lyrics)\b/i.test(titleClean)) score = Math.min(100, score + 10);
  if (/\b(#shorts|shorts|reaction|review)\b/i.test(titleClean) && !reqClean.includes("reaction") && !reqClean.includes("short")) {
    score = Math.max(0, score - 25);
  }
  const matched = ratio >= 0.6 && score >= 60;
  return {
    matched,
    score,
    reason: matched
      ? `Title matched ${matchedTokens.length}/${reqTokens.length} song keywords (score ${score}).`
      : `Low song match (${matchedTokens.length}/${reqTokens.length} keywords, score ${score}) — verify before playing.`,
  };
}

