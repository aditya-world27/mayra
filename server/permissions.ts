import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export type PermissionKey =
  | "microphone"
  | "camera"
  | "contacts"
  | "screen_capture"
  | "accessibility"
  | "browser_control"
  | "file_access"
  | "application_control"
  | "notifications";

export type PermissionStatus = "granted" | "denied" | "prompt";

/**
 * 3-Level Persistent Permission Policy:
 * - Level 1 (always_allow): Safe read-only status, app switch, normal mouse/keyboard, browser nav.
 * - Level 2 (configurable): File create/edit/move/rename, ordinary terminal commands, user processes, normal settings.
 * - Level 3 (require_confirm): Destructive/permanent delete, sudo/root, system config, package install/remove, restart/shutdown. NEVER auto-bypassed.
 */
export type PermissionLevel = 1 | 2 | 3;
export type PermissionLevelName = "always_allow" | "configurable" | "require_confirm";
export type PermissionDecision = "allow" | "confirm" | "deny";

export interface PermissionClassification {
  actionKey: string;
  level: PermissionLevel;
  levelName: PermissionLevelName;
  category: PermissionKey | "system_power" | "terminal" | "process" | "security";
  reason: string;
  neverBypass: boolean;
}

export interface PolicyRuleEntry {
  decision: PermissionDecision;
  level: 1 | 2;
  updatedAt: string;
  note?: string;
}

export interface EmergencyStopState {
  active: boolean;
  reason: string | null;
  updatedAt: string | null;
}

export interface PermissionPolicyState {
  version: number;
  level2DefaultDecision: PermissionDecision;
  emergencyStop: EmergencyStopState;
  rules: Record<string, PolicyRuleEntry>;
  updatedAt: string;
}

export interface PermissionAuditEntry {
  id: string;
  ts: string;
  action: string;
  level: PermissionLevel;
  decision: PermissionDecision;
  allowed: boolean;
  source: string;
  detail: string;
  userId?: number | null;
}

export interface AuthorizationResult {
  allowed: boolean;
  requiresConfirmation: boolean;
  decision: PermissionDecision;
  level: PermissionLevel;
  levelName: PermissionLevelName;
  actionKey: string;
  reason: string;
  emergencyStopped?: boolean;
}

export interface PermissionEntry {
  key: PermissionKey;
  label: string;
  description: string;
  officialMechanism: string;
  status: PermissionStatus;
  updatedAt: string;
}

export interface OsCapabilities {
  platform: string;
  hasGuiDisplay: boolean;
  tools: Record<string, boolean>;
}

const DEFAULT_PERMISSIONS: PermissionEntry[] = [
  {
    key: "microphone",
    label: "Microphone",
    description:
      "Required for Hindi, English, and Japanese voice commands and hands-free Voice Orb HUD conversations.",
    officialMechanism: "Browser Web Speech & MediaDevices getUserMedia API",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "camera",
    label: "Camera",
    description:
      "Required when you ask MAYRA to inspect documents, objects, or faces through your webcam.",
    officialMechanism: "Browser MediaDevices getUserMedia video API",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "contacts",
    label: "Contacts",
    description:
      "Required to look up saved names/numbers (and trusted status) before opening or sending WhatsApp messages.",
    officialMechanism: "MAYRA Saved Contacts Directory & Confirmation Guard",
    status: "granted",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "screen_capture",
    label: "Screen Capture",
    description:
      "Required so MAYRA Screen Vision can take screenshots, read on-screen text with OCR, and locate UI buttons.",
    officialMechanism: "Browser getDisplayMedia API / OS screenshot utility (scrot/import)",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "accessibility",
    label: "Accessibility (Keyboard & Mouse)",
    description:
      "Required to type text, scroll pages, click screen coordinates, switch windows, and automate desktop UI.",
    officialMechanism: "Linux X11/Wayland Accessibility (xdotool / wmctrl) / OS UI Automation",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "browser_control",
    label: "Browser Control",
    description:
      "Required to open websites, read webpage contents, summarize search results, and control YouTube playback.",
    officialMechanism: "Server HTTP Reader + YouTube IFrame API + Desktop xdg-open",
    status: "granted",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "file_access",
    label: "File Access",
    description:
      "Required to list folders, read documents, or save written emails/notes inside your approved workspace or home folders.",
    officialMechanism: "Scoped OS Filesystem APIs with directory confinement",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "application_control",
    label: "Application & System Control",
    description:
      "Required to launch or close installed apps (Chrome, VS Code, Terminal), adjust system volume, and control media.",
    officialMechanism: "OS Process Launcher + PulseAudio/ALSA + MPRIS playerctl",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "notifications",
    label: "Notifications",
    description:
      "Required to alert you when multi-step tasks finish, reminders fire, or WhatsApp confirmations are waiting.",
    officialMechanism: "Browser Notification API & OS notify-send",
    status: "prompt",
    updatedAt: new Date().toISOString(),
  },
];

const DATA_DIR = path.resolve(process.cwd(), "data");
const PERMS_FILE = path.join(DATA_DIR, "permissions.json");
const POLICY_FILE = path.join(DATA_DIR, "permission_policy.json");
const AUDIT_FILE = path.join(DATA_DIR, "permission_audit.jsonl");
const MAX_AUDIT_LINES = 500;
const MAX_AUDIT_BYTES = 512 * 1024;

// Pattern guards for Level 3 explicit-confirmation actions (NEVER auto-bypassed)
const LEVEL3_ACTION_RE =
  /(permanent_delete|delete_permanent|rm_rf|wipe|format|shred|mkfs|fdisk|parted|sudo|su_exec|pkexec|root_exec|system_config|package_install|package_remove|apt_install|apt_remove|dpkg|restart|reboot|shutdown|poweroff|halt|kill_system|sigkill|passwd|firewall|iptables|ufw|chmod_recursive|chown_recursive|account_delete|purchase|payment|checkout|place_order|send_email|send_message)/i;

const LEVEL3_COMMAND_RE =
  /(?:^|[\s;&|])(sudo|su|pkexec|rm\s+-[^\n]*r|rmdir|unlink|shred|mkfs|fdisk|parted|wipefs|dd\s+if=|apt(-get)?\s+(install|remove|purge|upgrade|full-upgrade|dist-upgrade)|dpkg\s+-(i|r|P)|pip3?\s+(install|uninstall)|npm\s+(install|uninstall)\s+-g|shutdown|reboot|poweroff|halt|init\s+[06]|systemctl\s+(enable|disable|mask|stop|restart|start|reboot|poweroff)|chmod\s+-R|chown\s+-R|iptables|ufw|passwd|useradd|userdel|usermod)(?:\s|$)/i;

const SYSTEM_CONFIG_PATH_RE =
  /^\/(etc|usr|bin|sbin|lib|lib64|boot|root|var\/lib|var\/log|proc|sys|dev)(\/|$)/;

const LEVEL2_ACTION_RE =
  /(file_write|file_create|file_edit|file_move|file_rename|file_organize|file_mkdir|write_file|move_path|organize_dir|terminal_exec|run_shell|shell|process_terminate|process_kill|display_brightness|xfce_setting|wallpaper|desktop_setting|volume_set|close_app|delete_trash|system_sleep|sleep)/i;

const LEVEL1_CONTROL_ACTIONS = new Set([
  "emergency_stop",
  "stop",
  "cancel",
  "resume",
  "read_status",
  "health_check",
  "system_telemetry",
  "system_stats",
  "system_capabilities",
  "network_diagnostics",
  "list_processes",
  "list_displays",
  "list_windows",
  "search_apps",
  "open_app",
  "focus_window",
  "switch_window",
  "mouse_move",
  "mouse_click",
  "scroll",
  "press_key",
  "type_text",
  "file_list",
  "file_read",
  "file_search",
  "browser_navigate",
  "browser_open",
  "browser_read",
  "browser_search",
  "routine_run",
  "notify",
  "media_control",
  "volume_read",
  "screen_lock",
]);

function redactSecrets(raw: string): string {
  return String(raw || "")
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, "Bearer [REDACTED]")
    .replace(/(X-Mayra-Token|api[_-]?key|token|secret|password|passwd)(\s*[:=]\s*)["']?[^\s"',;}]+/gi, "$1$2[REDACTED]")
    .replace(/sk-[A-Za-z0-9_\-]{16,}/g, "sk-[REDACTED]")
    .replace(/AIza[A-Za-z0-9_\-]{20,}/g, "AIza[REDACTED]")
    .replace(/gsk_[A-Za-z0-9_\-]{16,}/g, "gsk_[REDACTED]")
    .slice(0, 480);
}

function defaultPolicyState(): PermissionPolicyState {
  const now = new Date().toISOString();
  return {
    version: 1,
    level2DefaultDecision: "confirm",
    emergencyStop: {
      active: false,
      reason: null,
      updatedAt: null,
    },
    rules: {},
    updatedAt: now,
  };
}

export function classifyActionPermissionLevel(
  action: string,
  context?: {
    command?: string;
    targetPath?: string;
    pid?: number;
    signal?: string;
    ownedByCurrentUser?: boolean;
    role?: string;
  }
): PermissionClassification {
  const norm = String(action || "unknown").trim().toLowerCase().replace(/^\/+/, "").replace(/\//g, "_");
  const cmd = String(context?.command || "");
  const targetPath = String(context?.targetPath || "").trim();

  // Level 3 — Explicit confirmation ALWAYS required (never auto-bypassed)
  if (
    LEVEL3_ACTION_RE.test(norm) ||
    (cmd && LEVEL3_COMMAND_RE.test(cmd)) ||
    (targetPath && SYSTEM_CONFIG_PATH_RE.test(path.resolve(targetPath))) ||
    (typeof context?.pid === "number" && (context.pid <= 2 || context.ownedByCurrentUser === false)) ||
    context?.signal === "SIGKILL"
  ) {
    let reason = "High-impact, destructive, or privileged action requires explicit user confirmation.";
    let category: PermissionClassification["category"] = "security";
    if (/(restart|reboot|shutdown|poweroff|halt)/.test(norm) || /\b(shutdown|reboot|poweroff|halt)\b/i.test(cmd)) {
      category = "system_power";
      reason = "System restart or shutdown requires explicit user confirmation.";
    } else if (/(sudo|su|pkexec|root)/.test(norm) || /\b(sudo|su|pkexec)\b/i.test(cmd)) {
      category = "security";
      reason = "Privileged (sudo/root) operations never bypass Linux authentication or user confirmation.";
    } else if (/(package|apt|dpkg|pip|npm)/.test(norm) || /\b(apt|dpkg|pip|npm\s+install\s+-g)\b/i.test(cmd)) {
      category = "terminal";
      reason = "Installing or removing packages requires explicit user confirmation.";
    } else if (typeof context?.pid === "number" && (context.pid <= 2 || context.ownedByCurrentUser === false || context.signal === "SIGKILL")) {
      category = "process";
      reason = "Terminating system, non-owned, or forced (SIGKILL) processes requires explicit confirmation.";
    }
    return {
      actionKey: norm,
      level: 3,
      levelName: "require_confirm",
      category,
      reason,
      neverBypass: true,
    };
  }

  // Level 1 — Safe always-allow defaults
  if (LEVEL1_CONTROL_ACTIONS.has(norm)) {
    const category: PermissionClassification["category"] = norm.startsWith("browser_")
      ? "browser_control"
      : norm.startsWith("file_")
        ? "file_access"
        : /(mouse|scroll|key|type_text)/.test(norm)
          ? "accessibility"
          : norm === "notify"
            ? "notifications"
            : "application_control";
    return {
      actionKey: norm,
      level: 1,
      levelName: "always_allow",
      category,
      reason: "Routine read-only, navigation, or safe desktop interaction allowed by default policy.",
      neverBypass: false,
    };
  }

  // Level 2 — Configurable (user can allow persistently, confirm each time, or deny)
  if (LEVEL2_ACTION_RE.test(norm)) {
    const category: PermissionClassification["category"] = /(terminal|shell)/.test(norm)
      ? "terminal"
      : /(process_)/.test(norm)
        ? "process"
        : /(file_|write_file|move_path|organize_dir|delete_trash)/.test(norm)
          ? "file_access"
          : "application_control";
    return {
      actionKey: norm,
      level: 2,
      levelName: "configurable",
      category,
      reason: "Configurable desktop/file/terminal operation governed by your persistent permission policy.",
      neverBypass: false,
    };
  }

  // Default unknown mutating actions conservatively to Level 2 (configurable)
  return {
    actionKey: norm,
    level: 2,
    levelName: "configurable",
    category: "application_control",
    reason: "Unclassified action defaults to Level 2 configurable policy.",
    neverBypass: false,
  };
}

export class PermissionManager {
  private entries: Map<PermissionKey, PermissionEntry> = new Map();
  private policy: PermissionPolicyState = defaultPolicyState();

  constructor() {
    this.load();
    this.loadPolicy();
  }

  private load() {
    for (const def of DEFAULT_PERMISSIONS) {
      this.entries.set(def.key, { ...def });
    }
    try {
      if (fs.existsSync(PERMS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(PERMS_FILE, "utf-8"));
        if (Array.isArray(raw)) {
          for (const item of raw) {
            if (item?.key && this.entries.has(item.key)) {
              const existing = this.entries.get(item.key)!;
              if (item.status === "granted" || item.status === "denied" || item.status === "prompt") {
                this.entries.set(item.key, {
                  ...existing,
                  status: item.status,
                  updatedAt: item.updatedAt || existing.updatedAt,
                });
              }
            }
          }
        }
      }
    } catch {
      // Keep defaults if file cannot be parsed
    }
  }

  private save() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(PERMS_FILE, JSON.stringify(this.list(), null, 2), { encoding: "utf-8", mode: 0o600 });
    } catch {
      // Non-fatal in read-only runtimes
    }
  }

  private loadPolicy() {
    try {
      if (!fs.existsSync(POLICY_FILE)) {
        this.policy = defaultPolicyState();
        return;
      }
      const parsed = JSON.parse(fs.readFileSync(POLICY_FILE, "utf-8")) as Partial<PermissionPolicyState>;
      const level2Def = parsed.level2DefaultDecision;
      const rules: Record<string, PolicyRuleEntry> = {};
      if (parsed.rules && typeof parsed.rules === "object") {
        for (const [k, v] of Object.entries(parsed.rules)) {
          if (!v || typeof v !== "object") continue;
          const classification = classifyActionPermissionLevel(k);
          // Enforce invariant: Level 3 actions can NEVER be persisted as "allow"
          if (classification.neverBypass && v.decision === "allow") continue;
          if (v.decision === "allow" || v.decision === "confirm" || v.decision === "deny") {
            rules[classification.actionKey] = {
              decision: v.decision,
              level: classification.level === 1 ? 1 : 2,
              updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : new Date().toISOString(),
              note: typeof v.note === "string" ? v.note.slice(0, 160) : undefined,
            };
          }
        }
      }
      this.policy = {
        version: 1,
        level2DefaultDecision:
          level2Def === "allow" || level2Def === "confirm" || level2Def === "deny" ? level2Def : "confirm",
        emergencyStop: {
          active: Boolean(parsed.emergencyStop?.active),
          reason: typeof parsed.emergencyStop?.reason === "string" ? parsed.emergencyStop.reason : null,
          updatedAt:
            typeof parsed.emergencyStop?.updatedAt === "string" ? parsed.emergencyStop.updatedAt : null,
        },
        rules,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      };
    } catch {
      this.policy = defaultPolicyState();
    }
  }

  private savePolicy() {
    try {
      this.policy.updatedAt = new Date().toISOString();
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(POLICY_FILE, JSON.stringify(this.policy, null, 2), { encoding: "utf-8", mode: 0o600 });
    } catch {
      // Non-fatal in read-only runtimes
    }
  }

  list(): PermissionEntry[] {
    return DEFAULT_PERMISSIONS.map((d) => this.entries.get(d.key) || d);
  }

  get(key: PermissionKey): PermissionEntry | undefined {
    return this.entries.get(key);
  }

  isGranted(key: PermissionKey): boolean {
    return this.entries.get(key)?.status === "granted";
  }

  setStatus(key: PermissionKey, status: PermissionStatus): PermissionEntry | null {
    const existing = this.entries.get(key);
    if (!existing) return null;
    const updated: PermissionEntry = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.entries.set(key, updated);
    this.save();
    return updated;
  }

  check(key: PermissionKey): { allowed: boolean; entry: PermissionEntry; reason?: string } {
    const entry = this.entries.get(key) || DEFAULT_PERMISSIONS.find((d) => d.key === key)!;
    if (entry.status === "granted") {
      return { allowed: true, entry };
    }
    return {
      allowed: false,
      entry,
      reason:
        entry.status === "denied"
          ? `${entry.label} permission was explicitly denied. Re-enable it in Integrations -> Permission Manager if needed.`
          : `${entry.label} permission has not been granted yet. Please approve it in Integrations -> Permission Manager (${entry.description}).`,
    };
  }

  // ---- 3-Level Persistent Policy & Audit Log ----

  getPolicySnapshot(): PermissionPolicyState {
    return {
      ...this.policy,
      emergencyStop: { ...this.policy.emergencyStop },
      rules: Object.fromEntries(Object.entries(this.policy.rules).map(([k, v]) => [k, { ...v }])),
    };
  }

  isEmergencyStopped(): boolean {
    return this.policy.emergencyStop.active;
  }

  setEmergencyStop(active: boolean, reason?: string, userId?: number | null): EmergencyStopState {
    this.policy.emergencyStop = {
      active: Boolean(active),
      reason: active ? (reason || "Emergency stop activated.").slice(0, 200) : null,
      updatedAt: new Date().toISOString(),
    };
    this.savePolicy();
    this.recordPermissionAudit({
      action: active ? "emergency_stop_engaged" : "emergency_stop_released",
      level: 1,
      decision: "allow",
      allowed: true,
      source: "policy",
      detail: this.policy.emergencyStop.reason || "Emergency stop released.",
      userId,
    });
    return { ...this.policy.emergencyStop };
  }

  setLevel2Default(decision: PermissionDecision, userId?: number | null): PermissionPolicyState {
    if (decision !== "allow" && decision !== "confirm" && decision !== "deny") {
      throw new Error("Invalid decision. Must be allow, confirm, or deny.");
    }
    this.policy.level2DefaultDecision = decision;
    this.savePolicy();
    this.recordPermissionAudit({
      action: "policy_level2_default_updated",
      level: 2,
      decision,
      allowed: true,
      source: "policy",
      detail: `Level 2 default decision set to ${decision}.`,
      userId,
    });
    return this.getPolicySnapshot();
  }

  grantPolicyRule(
    actionKey: string,
    note?: string,
    userId?: number | null
  ): { ok: boolean; error?: string; rule?: PolicyRuleEntry } {
    const classification = classifyActionPermissionLevel(actionKey);
    if (classification.neverBypass || classification.level === 3) {
      this.recordPermissionAudit({
        action: classification.actionKey,
        level: 3,
        decision: "deny",
        allowed: false,
        source: "policy",
        detail: "Refused persistent Always Allow grant for Level 3 explicit-confirmation action.",
        userId,
      });
      return {
        ok: false,
        error: `Action "${classification.actionKey}" is Level 3 (Require Explicit Confirmation) and cannot be permanently auto-allowed.`,
      };
    }
    const rule: PolicyRuleEntry = {
      decision: "allow",
      level: classification.level === 1 ? 1 : 2,
      updatedAt: new Date().toISOString(),
      note: note ? redactSecrets(note).slice(0, 160) : undefined,
    };
    this.policy.rules[classification.actionKey] = rule;
    this.savePolicy();
    this.recordPermissionAudit({
      action: `grant_rule:${classification.actionKey}`,
      level: classification.level,
      decision: "allow",
      allowed: true,
      source: "policy",
      detail: rule.note || `Granted persistent allow rule for ${classification.actionKey}.`,
      userId,
    });
    return { ok: true, rule };
  }

  revokePolicyRule(
    actionKey: string,
    userId?: number | null
  ): { ok: boolean; revoked: boolean; actionKey: string } {
    const classification = classifyActionPermissionLevel(actionKey);
    const existed = Object.prototype.hasOwnProperty.call(this.policy.rules, classification.actionKey);
    if (existed) {
      delete this.policy.rules[classification.actionKey];
      this.savePolicy();
    }
    this.recordPermissionAudit({
      action: `revoke_rule:${classification.actionKey}`,
      level: classification.level,
      decision: "deny",
      allowed: true,
      source: "policy",
      detail: existed
        ? `Revoked persistent rule for ${classification.actionKey}.`
        : `Revocation requested for ${classification.actionKey} (no custom rule present).`,
      userId,
    });
    return { ok: true, revoked: existed, actionKey: classification.actionKey };
  }

  setPolicyRuleDecision(
    actionKey: string,
    decision: PermissionDecision,
    note?: string,
    userId?: number | null
  ): { ok: boolean; error?: string; rule?: PolicyRuleEntry } {
    if (decision === "allow") {
      return this.grantPolicyRule(actionKey, note, userId);
    }
    const classification = classifyActionPermissionLevel(actionKey);
    if (classification.level === 3 && decision === "confirm") {
      // Level 3 already requires confirm by invariant
      return {
        ok: true,
        rule: {
          decision: "confirm",
          level: 2,
          updatedAt: new Date().toISOString(),
          note: "Level 3 always requires explicit confirmation.",
        },
      };
    }
    const rule: PolicyRuleEntry = {
      decision,
      level: classification.level === 1 ? 1 : 2,
      updatedAt: new Date().toISOString(),
      note: note ? redactSecrets(note).slice(0, 160) : undefined,
    };
    this.policy.rules[classification.actionKey] = rule;
    this.savePolicy();
    this.recordPermissionAudit({
      action: `set_rule:${classification.actionKey}`,
      level: classification.level,
      decision,
      allowed: true,
      source: "policy",
      detail: `Rule decision set to ${decision}.`,
      userId,
    });
    return { ok: true, rule };
  }

  authorizeAction(
    action: string,
    context?: {
      command?: string;
      targetPath?: string;
      pid?: number;
      signal?: string;
      ownedByCurrentUser?: boolean;
      confirmed?: boolean;
      source?: string;
      userId?: number | null;
      skipAudit?: boolean;
    }
  ): AuthorizationResult {
    const classification = classifyActionPermissionLevel(action, context);
    const source = context?.source || "backend";

    // Always allow stop/cancel/resume/read-only diagnostics even during emergency stop
    const isEmergencySafe =
      classification.actionKey === "emergency_stop" ||
      classification.actionKey === "stop" ||
      classification.actionKey === "cancel" ||
      classification.actionKey === "resume" ||
      classification.actionKey === "read_status" ||
      classification.actionKey === "health_check";

    if (this.policy.emergencyStop.active && !isEmergencySafe) {
      const reason =
        this.policy.emergencyStop.reason ||
        "Emergency stop is active. Resume permission policy before running actions.";
      if (!context?.skipAudit) {
        this.recordPermissionAudit({
          action: classification.actionKey,
          level: classification.level,
          decision: "deny",
          allowed: false,
          source,
          detail: `Blocked by emergency stop: ${reason}`,
          userId: context?.userId,
        });
      }
      return {
        allowed: false,
        requiresConfirmation: false,
        decision: "deny",
        level: classification.level,
        levelName: classification.levelName,
        actionKey: classification.actionKey,
        reason,
        emergencyStopped: true,
      };
    }

    // Level 3 NEVER bypasses confirmation
    if (classification.level === 3 || classification.neverBypass) {
      const explicitOk = context?.confirmed === true;
      const result: AuthorizationResult = {
        allowed: explicitOk,
        requiresConfirmation: !explicitOk,
        decision: explicitOk ? "allow" : "confirm",
        level: 3,
        levelName: "require_confirm",
        actionKey: classification.actionKey,
        reason: explicitOk
          ? "Explicitly confirmed by user for Level 3 operation."
          : classification.reason,
      };
      if (!context?.skipAudit) {
        this.recordPermissionAudit({
          action: classification.actionKey,
          level: 3,
          decision: result.decision,
          allowed: result.allowed,
          source,
          detail: redactSecrets(context?.command || context?.targetPath || result.reason),
          userId: context?.userId,
        });
      }
      return result;
    }

    // Per-action rule override (works for both Level 1 revocations and Level 2 persistent grants)
    const rule = this.policy.rules[classification.actionKey];
    let effectiveDecision: PermissionDecision =
      rule?.decision ?? (classification.level === 1 ? "allow" : this.policy.level2DefaultDecision);

    if (effectiveDecision === "confirm" && context?.confirmed === true) {
      effectiveDecision = "allow";
    }

    const result: AuthorizationResult = {
      allowed: effectiveDecision === "allow",
      requiresConfirmation: effectiveDecision === "confirm",
      decision: effectiveDecision,
      level: classification.level,
      levelName: classification.levelName,
      actionKey: classification.actionKey,
      reason:
        effectiveDecision === "allow"
          ? rule?.decision === "allow"
            ? "Allowed by persistent user rule."
            : context?.confirmed
              ? "Approved by user confirmation."
              : classification.reason
          : effectiveDecision === "deny"
            ? `Action "${classification.actionKey}" is denied by your permission policy.`
            : `Action "${classification.actionKey}" requires confirmation under Level ${classification.level} policy.`,
    };

    if (!context?.skipAudit) {
      this.recordPermissionAudit({
        action: classification.actionKey,
        level: classification.level,
        decision: result.decision,
        allowed: result.allowed,
        source,
        detail: redactSecrets(context?.command || context?.targetPath || result.reason),
        userId: context?.userId,
      });
    }
    return result;
  }

  recordPermissionAudit(entry: Omit<PermissionAuditEntry, "id" | "ts">): void {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const rec: PermissionAuditEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ts: new Date().toISOString(),
        action: redactSecrets(entry.action).slice(0, 120),
        level: entry.level,
        decision: entry.decision,
        allowed: Boolean(entry.allowed),
        source: String(entry.source || "backend").slice(0, 40),
        detail: redactSecrets(entry.detail),
        userId: entry.userId ?? null,
      };
      fs.appendFileSync(AUDIT_FILE, JSON.stringify(rec) + "\n", { encoding: "utf-8", mode: 0o600 });

      // Bound audit log size cleanly
      const stat = fs.statSync(AUDIT_FILE);
      if (stat.size > MAX_AUDIT_BYTES) {
        const lines = fs
          .readFileSync(AUDIT_FILE, "utf-8")
          .trim()
          .split("\n")
          .slice(-Math.floor(MAX_AUDIT_LINES / 2));
        fs.writeFileSync(AUDIT_FILE, lines.join("\n") + "\n", { encoding: "utf-8", mode: 0o600 });
      }
    } catch {
      // Never break request flow if audit file cannot be written
    }
  }

  listAuditLog(limit = 100): PermissionAuditEntry[] {
    const safeLimit = Math.max(1, Math.min(MAX_AUDIT_LINES, Math.floor(limit || 100)));
    try {
      if (!fs.existsSync(AUDIT_FILE)) return [];
      const lines = fs.readFileSync(AUDIT_FILE, "utf-8").trim().split("\n").filter(Boolean);
      const out: PermissionAuditEntry[] = [];
      for (let i = lines.length - 1; i >= 0 && out.length < safeLimit; i -= 1) {
        try {
          out.push(JSON.parse(lines[i]) as PermissionAuditEntry);
        } catch {
          // Skip malformed line
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  clearAuditLog(): void {
    try {
      if (fs.existsSync(AUDIT_FILE)) {
        fs.writeFileSync(AUDIT_FILE, "", { encoding: "utf-8", mode: 0o600 });
      }
    } catch {
      // Non-fatal
    }
  }
}

async function hasBinary(bin: string): Promise<boolean> {
  const cmd = process.platform === "win32" ? "where" : "which";
  try {
    await execFileAsync(cmd, [bin], { timeout: 1500 });
    return true;
  } catch {
    return false;
  }
}

const CAPABILITIES_CACHE_TTL_MS = 60_000;
let cachedCapabilities: { value: OsCapabilities; expiresAt: number } | null = null;
let inflightCapabilities: Promise<OsCapabilities> | null = null;

export function invalidateOsCapabilitiesCache(): void {
  cachedCapabilities = null;
}

export async function detectOsCapabilities(forceRefresh = false): Promise<OsCapabilities> {
  const now = Date.now();
  if (!forceRefresh && cachedCapabilities && cachedCapabilities.expiresAt > now) {
    return cachedCapabilities.value;
  }
  if (!forceRefresh && inflightCapabilities) {
    return inflightCapabilities;
  }

  const probe = (async (): Promise<OsCapabilities> => {
    const hasGuiDisplay =
      process.platform === "win32" ||
      process.platform === "darwin" ||
      Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY);

    const bins = [
      "xdg-open",
      "xdotool",
      "wmctrl",
      "wpctl",
      "pactl",
      "amixer",
      "playerctl",
      "scrot",
      "import",
      "tesseract",
      "notify-send",
      "google-chrome",
      "chromium",
      "firefox",
      "code",
      "xrandr",
      "brightnessctl",
      "loginctl",
      "xfce4-screensaver-command",
      "xflock4",
    ];

    const results = await Promise.all(bins.map(async (b) => [b, await hasBinary(b)] as const));
    const value: OsCapabilities = {
      platform: process.platform,
      hasGuiDisplay,
      tools: Object.fromEntries(results),
    };
    cachedCapabilities = { value, expiresAt: Date.now() + CAPABILITIES_CACHE_TTL_MS };
    return value;
  })();

  inflightCapabilities = probe;
  try {
    return await probe;
  } finally {
    if (inflightCapabilities === probe) {
      inflightCapabilities = null;
    }
  }
}

export interface PermissionChecker {
  list(): PermissionEntry[];
  get(key: PermissionKey): PermissionEntry | undefined;
  check(key: PermissionKey): { allowed: boolean; entry: PermissionEntry; reason?: string };
}

export function buildPermissionCheckerFromList(entries: PermissionEntry[]): PermissionChecker {
  const map = new Map<PermissionKey, PermissionEntry>();
  for (const def of DEFAULT_PERMISSIONS) {
    map.set(def.key, { ...def });
  }
  for (const item of entries) {
    if (item?.key && map.has(item.key)) {
      map.set(item.key, { ...item });
    }
  }
  return {
    list: () => DEFAULT_PERMISSIONS.map((d) => map.get(d.key) || d),
    get: (key) => map.get(key),
    check: (key) => {
      const entry = map.get(key) || DEFAULT_PERMISSIONS.find((d) => d.key === key)!;
      if (entry.status === "granted") {
        return { allowed: true, entry };
      }
      return {
        allowed: false,
        entry,
        reason:
          entry.status === "denied"
            ? `${entry.label} permission was explicitly denied. Re-enable it in Settings -> Permissions if needed.`
            : `${entry.label} permission has not been granted yet. Please approve it in Settings -> Permissions (${entry.description}).`,
      };
    },
  };
}

export async function resolveUserPermissionChecker(
  userId?: number | null
): Promise<PermissionChecker> {
  if (!userId) {
    return permissionManager;
  }
  try {
    const [{ db }, { userSettings }, { eq }] = await Promise.all([
      import("../src/db/index.ts"),
      import("../src/db/schema.ts"),
      import("drizzle-orm"),
    ]);
    const rows = await db
      .select({ permissionsJson: userSettings.permissionsJson })
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    const saved = rows[0]?.permissionsJson;
    if (Array.isArray(saved) && saved.length > 0) {
      const merged = DEFAULT_PERMISSIONS.map((def) => {
        const hit = saved.find((p) => String(p?.key) === def.key);
        const st = hit?.status;
        if (st === "granted" || st === "denied" || st === "prompt") {
          return {
            ...def,
            status: st as PermissionStatus,
            updatedAt: String(hit?.updatedAt || def.updatedAt),
          };
        }
        return { ...def };
      });
      return buildPermissionCheckerFromList(merged);
    }
  } catch {
    // Fallback cleanly to default isolated checklist when DB unavailable
  }
  return buildPermissionCheckerFromList(DEFAULT_PERMISSIONS.map((d) => ({ ...d })));
}

export const permissionManager = new PermissionManager();
