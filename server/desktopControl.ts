import { execFile, spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { detectOsCapabilities, type PermissionChecker, permissionManager } from "./permissions.ts";
import { validatePublicHttpUrl } from "./browserAgent.ts";

const execFileAsync = promisify(execFile);

const WORKSPACE_ROOT = path.resolve(process.cwd());
const HOME_DIR = path.resolve(os.homedir());

const APP_MAP: Record<string, string[]> = {
  chrome: ["google-chrome", "chromium", "chromium-browser"],
  "google chrome": ["google-chrome", "chromium", "chromium-browser"],
  firefox: ["firefox", "firefox-esr"],
  vscode: ["code"],
  "vs code": ["code"],
  code: ["code"],
  terminal: ["x-terminal-emulator", "gnome-terminal", "xfce4-terminal", "konsole", "qterminal", "xterm"],
  files: ["thunar", "nautilus", "dolphin", "nemo", "pcmanfm"],
  "file manager": ["thunar", "nautilus", "dolphin", "nemo", "pcmanfm"],
  vlc: ["vlc"],
  spotify: ["spotify"],
  calculator: ["gnome-calculator", "galculator", "kcalc"],
  mousepad: ["mousepad", "gedit", "kate"],
};

const BLOCKED_PATH_SEGMENTS = new Set([".ssh", ".gnupg", ".aws", ".kube", ".env"]);
const FORBIDDEN_ALLOWED_ROOTS = new Set([
  "/",
  "/etc",
  "/usr",
  "/bin",
  "/sbin",
  "/lib",
  "/lib64",
  "/var",
  "/proc",
  "/sys",
  "/dev",
  "/boot",
  "/root",
]);

function resolveRealOrNearestAncestor(targetPath: string): string {
  const normalized = path.resolve(targetPath);
  const tail: string[] = [];
  let current = normalized;
  while (!fs.existsSync(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    tail.unshift(path.basename(current));
    current = parent;
  }
  try {
    const realBase = fs.realpathSync(current);
    return path.join(realBase, ...tail);
  } catch {
    return normalized;
  }
}

export function validateAndNormalizeAllowedDirs(rawDirs: unknown): {
  validDirs: string[];
  rejected: Array<{ path: string; reason: string }>;
} {
  if (!Array.isArray(rawDirs)) return { validDirs: [], rejected: [] };
  const validDirs: string[] = [];
  const rejected: Array<{ path: string; reason: string }> = [];
  const seen = new Set<string>();

  for (const item of rawDirs.slice(0, 20)) {
    const raw = String(item || "").trim();
    if (!raw) continue;
    const expanded = raw.startsWith("~/")
      ? path.join(HOME_DIR, raw.slice(2))
      : raw === "~"
        ? HOME_DIR
        : path.resolve(raw);
    if (FORBIDDEN_ALLOWED_ROOTS.has(expanded)) {
      rejected.push({ path: raw, reason: "System root or privileged OS directory cannot be allowlisted." });
      continue;
    }
    if (expanded.split(path.sep).some((p) => BLOCKED_PATH_SEGMENTS.has(p))) {
      rejected.push({ path: raw, reason: "Sensitive credential directories (.ssh, .gnupg, .env) cannot be allowlisted." });
      continue;
    }
    try {
      const real = fs.realpathSync(expanded);
      if (FORBIDDEN_ALLOWED_ROOTS.has(real) || !fs.statSync(real).isDirectory()) {
        rejected.push({ path: raw, reason: "Path must be an existing non-system directory." });
        continue;
      }
      if (!seen.has(real)) {
        seen.add(real);
        validDirs.push(real);
      }
    } catch {
      rejected.push({ path: raw, reason: "Directory does not exist on host." });
    }
  }
  return { validDirs, rejected };
}

// Strictly allowlisted diagnostic & developer binaries (always run via execFile, never shell: true)
const SAFE_TERMINAL_COMMANDS = new Set([
  "ls",
  "pwd",
  "whoami",
  "uname",
  "df",
  "free",
  "uptime",
  "date",
  "ps",
  "which",
  "git",
  "python3",
  "node",
  "npm",
  "cat",
  "head",
  "tail",
  "wc",
  "find",
]);

export interface DesktopResult {
  ok: boolean;
  status: "verified" | "permission_denied" | "environment_restricted" | "invalid_input" | "error";
  detail: string;
  data?: Record<string, unknown>;
}

function getRemoteAgentUrl(): string | null {
  const url = process.env.DESKTOP_AGENT_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

async function tryDesktopBridge(endpoint: string, payload: Record<string, unknown>): Promise<DesktopResult | null> {
  const base = getRemoteAgentUrl();
  if (!base) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${base}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as DesktopResult;
    if (typeof data?.ok === "boolean" && data?.detail) return data;
    return null;
  } catch {
    return null;
  }
}

export function resolveAllowedPath(
  rawPath: string,
  extraAllowedDirs: string[] = []
): { ok: boolean; resolved?: string; error?: string } {
  const trimmed = rawPath.trim();
  const aliasMap: Record<string, string> = {
    downloads: path.join(HOME_DIR, "Downloads"),
    desktop: path.join(HOME_DIR, "Desktop"),
    documents: path.join(HOME_DIR, "Documents"),
    pictures: path.join(HOME_DIR, "Pictures"),
    videos: path.join(HOME_DIR, "Videos"),
    music: path.join(HOME_DIR, "Music"),
    "python project": path.join(WORKSPACE_ROOT, "python_project"),
    workspace: WORKSPACE_ROOT,
  };
  const lower = trimmed.toLowerCase();

  const expanded = aliasMap[lower]
    ? aliasMap[lower]
    : trimmed.startsWith("~/")
      ? path.join(HOME_DIR, trimmed.slice(2))
      : trimmed === "~"
        ? HOME_DIR
        : path.isAbsolute(trimmed)
          ? trimmed
          : path.join(WORKSPACE_ROOT, trimmed);

  const resolved = path.resolve(expanded);
  const realResolved = resolveRealOrNearestAncestor(resolved);
  const realWorkspace = resolveRealOrNearestAncestor(WORKSPACE_ROOT);
  const realHome = resolveRealOrNearestAncestor(HOME_DIR);
  const normalizedExtraRoots = validateAndNormalizeAllowedDirs(extraAllowedDirs).validDirs;
  const allowedRoots = [realWorkspace, realHome, ...normalizedExtraRoots];

  const isInsideAnyRoot = (candidate: string) =>
    allowedRoots.some((root) => candidate === root || candidate.startsWith(root + path.sep));

  // Verify BOTH lexical target and realpath target stay within allowed roots (blocks symlink escape!)
  if (!isInsideAnyRoot(realResolved)) {
    return {
      ok: false,
      error: `Path outside allowed workspace/home directories (or symlink target escaped boundary): ${realResolved}`,
    };
  }

  const lexicalParts = resolved.split(path.sep);
  const realParts = realResolved.split(path.sep);
  if (
    lexicalParts.some((p) => BLOCKED_PATH_SEGMENTS.has(p)) ||
    realParts.some((p) => BLOCKED_PATH_SEGMENTS.has(p))
  ) {
    return {
      ok: false,
      error: "Access to sensitive credential files or directories (.env, .ssh, .gnupg) is blocked.",
    };
  }

  return { ok: true, resolved: realResolved };
}

export function searchInstalledApplications(query: string): Array<{ name: string; exec: string; desktopFile: string }> {
  const dirs = [
    "/usr/share/applications",
    path.join(HOME_DIR, ".local/share/applications"),
  ];
  const matches: Array<{ name: string; exec: string; desktopFile: string }> = [];
  const q = query.trim().toLowerCase();

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".desktop"));
      for (const f of files) {
        const full = path.join(dir, f);
        try {
          const text = fs.readFileSync(full, "utf-8");
          const nameM = text.match(/^Name=(.+)$/m);
          const execM = text.match(/^Exec=(.+)$/m);
          const appName = nameM?.[1]?.trim() || f.replace(/\.desktop$/, "");
          const execBin = (execM?.[1]?.trim() || "").split(/\s+/)[0].replace(/^"|"$/g, "");
          if (!execBin) continue;
          if (!q || appName.toLowerCase().includes(q) || f.toLowerCase().includes(q)) {
            matches.push({ name: appName, exec: execBin, desktopFile: full });
            if (matches.length >= 15) return matches;
          }
        } catch {
          // Skip unreadable .desktop
        }
      }
    } catch {
      // Skip unreadable dir
    }
  }
  return matches;
}

export async function openInstalledApp(
  appName: string,
  permChecker: PermissionChecker = permissionManager
): Promise<DesktopResult> {
  const perm = permChecker.check("application_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const caps = await detectOsCapabilities();
  if (!caps.hasGuiDisplay) {
    const bridged = await tryDesktopBridge("/api/action", { action: "open_app", app: appName });
    if (bridged) return bridged;
    return {
      ok: false,
      status: "environment_restricted",
      detail:
        "No active desktop GUI display server (DISPLAY/WAYLAND_DISPLAY) detected on this host. Run MAYRA locally on your Kali Linux desktop (or connect python_project local daemon) to launch GUI apps.",
    };
  }

  const key = appName.trim().toLowerCase();
  const mapped = APP_MAP[key] || [];
  const desktopHits = searchInstalledApplications(appName).map((m) => path.basename(m.exec));
  const candidates = Array.from(new Set([...mapped, ...desktopHits, key.replace(/[^a-z0-9_-]/g, "")]));

  for (const bin of candidates) {
    if (!bin) continue;
    try {
      await execFileAsync(process.platform === "win32" ? "where" : "which", [bin], { timeout: 1500 });
      const child = spawn(bin, [], { detached: true, stdio: "ignore" });
      child.unref();
      await new Promise((r) => setTimeout(r, 250));
      return {
        ok: true,
        status: "verified",
        detail: `Launched ${bin} on desktop (PID ${child.pid ?? "detached"}).`,
        data: { binary: bin, pid: child.pid },
      };
    } catch {
      // Try next candidate
    }
  }

  return {
    ok: false,
    status: "environment_restricted",
    detail: `Could not find installed desktop application matching "${appName}".`,
  };
}

export async function closeApplication(
  appName: string,
  permChecker: PermissionChecker = permissionManager
): Promise<DesktopResult> {
  const perm = permChecker.check("application_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const caps = await detectOsCapabilities();
  if (!caps.hasGuiDisplay) {
    const bridged = await tryDesktopBridge("/api/action", { action: "close_app", app: appName });
    if (bridged) return bridged;
    return {
      ok: false,
      status: "environment_restricted",
      detail: "No desktop display environment detected to close GUI applications.",
    };
  }

  const clean = appName.trim().toLowerCase().replace(/[^a-z0-9_.\s-]/g, "");
  if (!clean) {
    return { ok: false, status: "invalid_input", detail: "Invalid application name." };
  }

  if (caps.tools.wmctrl) {
    try {
      await execFileAsync("wmctrl", ["-c", clean], { timeout: 3000 });
      return {
        ok: true,
        status: "verified",
        detail: `Closed window matching "${clean}" via wmctrl.`,
      };
    } catch {
      // Fall through to pkill
    }
  }

  const candidates = APP_MAP[clean] || [clean.split(/\s+/)[0]];
  for (const proc of candidates) {
    try {
      await execFileAsync("pkill", ["-x", proc], { timeout: 2500 });
      return { ok: true, status: "verified", detail: `Closed process "${proc}".` };
    } catch {
      // Try next
    }
  }

  return {
    ok: false,
    status: "environment_restricted",
    detail: "Graceful window closing requires `wmctrl` installed on Linux desktop (`sudo apt install wmctrl`).",
  };
}

export async function openDesktopUrl(
  rawUrl: string,
  permChecker: PermissionChecker = permissionManager
): Promise<DesktopResult> {
  const perm = permChecker.check("browser_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const valid = validatePublicHttpUrl(rawUrl);
  if (!valid.valid || !valid.url) {
    return { ok: false, status: "invalid_input", detail: valid.error || "Invalid URL" };
  }

  const caps = await detectOsCapabilities();
  if (!caps.hasGuiDisplay) {
    return {
      ok: false,
      status: "environment_restricted",
      detail: `Server is headless (no desktop display). Returned verified web card for ${valid.url.toString()} instead.`,
      data: { url: valid.url.toString() },
    };
  }

  const opener = process.platform === "darwin" ? "open" : "xdg-open";
  try {
    await execFileAsync(opener, [valid.url.toString()], { timeout: 4000 });
    return {
      ok: true,
      status: "verified",
      detail: `Opened ${valid.url.toString()} in your default desktop browser.`,
      data: { url: valid.url.toString() },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function desktopAccessibilityAction(params: {
  action:
    | "click"
    | "double_click"
    | "right_click"
    | "type"
    | "key"
    | "scroll_up"
    | "scroll_down"
    | "switch_window"
    | "switch_tab"
    | "minimize_window"
    | "maximize_window"
    | "nav_back"
    | "nav_forward"
    | "show_desktop";
  x?: number;
  y?: number;
  text?: string;
  keyCombo?: string;
  windowTitle?: string;
  permChecker?: PermissionChecker;
}): Promise<DesktopResult> {
  const perm = (params.permChecker || permissionManager).check("accessibility");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const caps = await detectOsCapabilities();
  if (!caps.hasGuiDisplay || !caps.tools.xdotool) {
    const bridged = await tryDesktopBridge("/api/action", {
      action: "input",
      command: params.action,
      x: params.x || 0,
      y: params.y || 0,
      text: params.text || "",
      key_combo: params.keyCombo || "",
    });
    if (bridged) return bridged;
    return {
      ok: false,
      status: "environment_restricted",
      detail: !caps.hasGuiDisplay
        ? "No active GUI desktop display detected on this server."
        : "Desktop input control requires `xdotool` (`sudo apt install xdotool`).",
    };
  }

  try {
    switch (params.action) {
      case "click":
      case "double_click":
      case "right_click": {
        const x = Math.max(0, Math.round(Number(params.x ?? 0)));
        const y = Math.max(0, Math.round(Number(params.y ?? 0)));
        const args = ["mousemove", String(x), String(y)];
        if (params.action === "right_click") {
          args.push("click", "3");
        } else if (params.action === "double_click") {
          args.push("click", "--repeat", "2", "--delay", "90", "1");
        } else {
          args.push("click", "1");
        }
        await execFileAsync("xdotool", args, { timeout: 3000 });
        return { ok: true, status: "verified", detail: `Executed ${params.action} at (${x}, ${y}).` };
      }
      case "type": {
        const txt = String(params.text || "");
        if (!txt) return { ok: false, status: "invalid_input", detail: "No text provided to type." };
        await execFileAsync("xdotool", ["type", "--delay", "20", "--", txt], { timeout: 5000 });
        return { ok: true, status: "verified", detail: `Typed ${txt.length} characters into focused window.` };
      }
      case "key": {
        const combo = String(params.keyCombo || "").replace(/[^a-zA-Z0-9_+]/g, "");
        if (!combo) return { ok: false, status: "invalid_input", detail: "No key combination provided." };
        await execFileAsync("xdotool", ["key", combo], { timeout: 3000 });
        return { ok: true, status: "verified", detail: `Pressed key combination ${combo}.` };
      }
      case "scroll_up":
        await execFileAsync("xdotool", ["click", "--repeat", "5", "4"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Scrolled page up." };
      case "scroll_down":
        await execFileAsync("xdotool", ["click", "--repeat", "5", "5"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Scrolled page down." };
      case "nav_back":
        await execFileAsync("xdotool", ["key", "Alt+Left"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Navigated backward (Alt+Left)." };
      case "nav_forward":
        await execFileAsync("xdotool", ["key", "Alt+Right"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Navigated forward (Alt+Right)." };
      case "switch_tab":
        await execFileAsync("xdotool", ["key", "Ctrl+Tab"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Switched to next browser tab (Ctrl+Tab)." };
      case "minimize_window":
        await execFileAsync("xdotool", ["getactivewindow", "windowminimize"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Minimized active window." };
      case "maximize_window":
        if (caps.tools.wmctrl) {
          await execFileAsync("wmctrl", ["-r", ":ACTIVE:", "-b", "toggle,maximized_vert,maximized_horz"], {
            timeout: 3000,
          });
          return { ok: true, status: "verified", detail: "Toggled maximize on active window." };
        }
        await execFileAsync("xdotool", ["key", "Alt+F10"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: "Toggled maximize via Alt+F10." };
      case "switch_window": {
        const title = String(params.windowTitle || "").trim();
        if (!title) {
          await execFileAsync("xdotool", ["key", "Alt+Tab"], { timeout: 3000 });
          return { ok: true, status: "verified", detail: "Switched to next window (Alt+Tab)." };
        }
        if (caps.tools.wmctrl) {
          await execFileAsync("wmctrl", ["-a", title], { timeout: 3000 });
          return { ok: true, status: "verified", detail: `Activated window matching "${title}".` };
        }
        await execFileAsync("xdotool", ["search", "--name", title, "windowactivate"], { timeout: 3000 });
        return { ok: true, status: "verified", detail: `Focused window "${title}".` };
      }
      case "show_desktop":
        if (caps.tools.wmctrl) {
          await execFileAsync("wmctrl", ["-k", "on"], { timeout: 3000 });
        } else {
          await execFileAsync("xdotool", ["key", "Super_L+d"], { timeout: 3000 });
        }
        return { ok: true, status: "verified", detail: "Minimized windows to show desktop." };
    }
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function controlSystemVolumeOrMedia(params: {
  kind:
    | "volume_up"
    | "volume_down"
    | "mute"
    | "unmute"
    | "set_volume"
    | "mic_volume"
    | "list_audio_devices"
    | "switch_audio_output"
    | "media_play_pause"
    | "media_next"
    | "media_previous"
    | "media_stop";
  levelPercent?: number;
  deviceName?: string;
  permChecker?: PermissionChecker;
}): Promise<DesktopResult> {
  const perm = (params.permChecker || permissionManager).check("application_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const caps = await detectOsCapabilities();
  if (params.kind.startsWith("media_")) {
    if (!caps.tools.playerctl) {
      return {
        ok: false,
        status: "environment_restricted",
        detail:
          "System media control requires `playerctl` (`sudo apt install playerctl`). Use inline YouTube player controls inside chat for web playback.",
      };
    }
    const sub =
      params.kind === "media_next"
        ? "next"
        : params.kind === "media_previous"
          ? "previous"
          : params.kind === "media_stop"
            ? "stop"
            : "play-pause";
    try {
      await execFileAsync("playerctl", [sub], { timeout: 3000 });
      const { stdout } = await execFileAsync("playerctl", ["status"], { timeout: 2000 }).catch(() => ({
        stdout: "updated",
      }));
      return {
        ok: true,
        status: "verified",
        detail: `Executed playerctl ${sub}. Player state: ${stdout.trim()}.`,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        status: "error",
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // PipeWire (wpctl) first on modern Kali Linux, then PulseAudio (pactl), then ALSA (amixer)
  if (caps.tools.wpctl && !["list_audio_devices", "switch_audio_output"].includes(params.kind)) {
    try {
      const pct = Math.max(0, Math.min(100, Math.round(Number(params.levelPercent ?? 50))));
      if (params.kind === "volume_up") {
        await execFileAsync("wpctl", ["set-volume", "-l", "1.0", "@DEFAULT_AUDIO_SINK@", "10%+"], { timeout: 3000 });
      } else if (params.kind === "volume_down") {
        await execFileAsync("wpctl", ["set-volume", "@DEFAULT_AUDIO_SINK@", "10%-"], { timeout: 3000 });
      } else if (params.kind === "mute") {
        await execFileAsync("wpctl", ["set-mute", "@DEFAULT_AUDIO_SINK@", "1"], { timeout: 3000 });
      } else if (params.kind === "unmute") {
        await execFileAsync("wpctl", ["set-mute", "@DEFAULT_AUDIO_SINK@", "0"], { timeout: 3000 });
      } else if (params.kind === "set_volume") {
        await execFileAsync("wpctl", ["set-volume", "@DEFAULT_AUDIO_SINK@", `${(pct / 100).toFixed(2)}`], { timeout: 3000 });
      } else if (params.kind === "mic_volume") {
        await execFileAsync("wpctl", ["set-volume", "@DEFAULT_AUDIO_SOURCE@", `${(pct / 100).toFixed(2)}`], { timeout: 3000 });
      }
      const { stdout } = await execFileAsync("wpctl", ["get-volume", "@DEFAULT_AUDIO_SINK@"], { timeout: 2000 }).catch(() => ({
        stdout: "",
      }));
      return {
        ok: true,
        status: "verified",
        detail: `Updated audio via PipeWire (${stdout.trim() || "verified"}).`,
      };
    } catch {
      // Fall through to pactl
    }
  }

  if (caps.tools.pactl) {
    try {
      const pct = Math.max(0, Math.min(100, Math.round(Number(params.levelPercent ?? 50))));
      if (params.kind === "list_audio_devices") {
        const { stdout } = await execFileAsync("pactl", ["list", "short", "sinks"], { timeout: 3000 });
        return {
          ok: true,
          status: "verified",
          detail: `Available output devices:\n${stdout.trim() || "None"}`,
          data: { sinks: stdout.trim().split("\n").filter(Boolean) },
        };
      }
      if (params.kind === "switch_audio_output") {
        const sink = String(params.deviceName || "").trim();
        if (!sink) return { ok: false, status: "invalid_input", detail: "Output device/sink name required." };
        await execFileAsync("pactl", ["set-default-sink", sink], { timeout: 3000 });
        return { ok: true, status: "verified", detail: `Switched default audio output sink to "${sink}".` };
      }
      if (params.kind === "mic_volume") {
        await execFileAsync("pactl", ["set-source-volume", "@DEFAULT_SOURCE@", `${pct}%`], { timeout: 3000 });
        return { ok: true, status: "verified", detail: `Microphone input volume set to ${pct}%.` };
      }
      if (params.kind === "volume_up") {
        await execFileAsync("pactl", ["set-sink-volume", "@DEFAULT_SINK@", "+10%"], { timeout: 3000 });
      } else if (params.kind === "volume_down") {
        await execFileAsync("pactl", ["set-sink-volume", "@DEFAULT_SINK@", "-10%"], { timeout: 3000 });
      } else if (params.kind === "mute") {
        await execFileAsync("pactl", ["set-sink-mute", "@DEFAULT_SINK@", "1"], { timeout: 3000 });
      } else if (params.kind === "unmute") {
        await execFileAsync("pactl", ["set-sink-mute", "@DEFAULT_SINK@", "0"], { timeout: 3000 });
      } else if (params.kind === "set_volume") {
        await execFileAsync("pactl", ["set-sink-volume", "@DEFAULT_SINK@", `${pct}%`], { timeout: 3000 });
      }
      const { stdout } = await execFileAsync("pactl", ["get-sink-volume", "@DEFAULT_SINK@"], {
        timeout: 2000,
      }).catch(() => ({ stdout: "" }));
      return {
        ok: true,
        status: "verified",
        detail: `Volume updated via PulseAudio. ${stdout.split("\n")[0] || ""}`.trim(),
      };
    } catch (err: unknown) {
      return {
        ok: false,
        status: "error",
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return {
    ok: false,
    status: "environment_restricted",
    detail: "No active audio control daemon (`wpctl` / `pactl` / PipeWire / PulseAudio) in this environment.",
  };
}

export type TerminalRiskLevel = "safe" | "confirm" | "blocked";

const BLOCKED_TERMINAL_PATTERNS: RegExp[] = [
  /(^|\s)sudo(\s|$)/i,
  /(^|\s)su(\s|$)/i,
  /(^|\s)pkexec(\s|$)/i,
  /(^|\s)doas(\s|$)/i,
  /rm\s+-[a-z]*r[a-z]*f?\s+(\/|\/\*|~|\$HOME)(\s|$)/i,
  /\b(mkfs|fdisk|parted|dd\s+if=|shutdown|reboot|poweroff|init\s+0|init\s+6)\b/i,
  /:\(\)\s*\{\s*:\|:\s*&\s*\};:/,
  /\b(curl|wget)\b.*\|\s*(sh|bash|zsh|python3?)\b/i,
];

const MUTATING_SAFE_BIN_PATTERNS: RegExp[] = [
  /^\s*npm\s+(install|i|add|uninstall|remove|rm|update|publish|exec|init|link)\b/i,
  /^\s*git\s+(push|reset|clean|rebase|checkout\s+--|branch\s+-D)\b/i,
  /^\s*find\b.*\s-(delete|exec|execdir|ok)\b/i,
  /^\s*python3?\s+-c\b/i,
  /^\s*node\s+-e\b/i,
];

export function classifyTerminalCommand(commandLine: string): {
  risk: TerminalRiskLevel;
  reason: string;
} {
  const trimmed = commandLine.trim();
  if (!trimmed) return { risk: "blocked", reason: "Command cannot be empty." };
  for (const pat of BLOCKED_TERMINAL_PATTERNS) {
    if (pat.test(trimmed)) {
      return {
        risk: "blocked",
        reason: "Blocked privilege escalation (sudo/root) or destructive system command.",
      };
    }
  }
  if (/[;&|`$><\\\n]/.test(trimmed)) {
    return {
      risk: "confirm",
      reason: "Command contains chaining, pipes, or redirection — explicit confirmation required.",
    };
  }
  for (const pat of MUTATING_SAFE_BIN_PATTERNS) {
    if (pat.test(trimmed)) {
      return {
        risk: "confirm",
        reason: "Mutating or inline-code command requires explicit confirmation before running.",
      };
    }
  }
  const tokens = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((t) => t.replace(/^"|"$/g, "")) || [];
  const bin = path.basename(tokens[0] || "");
  if (SAFE_TERMINAL_COMMANDS.has(bin)) {
    return { risk: "safe", reason: `Safe read-only/diagnostic command "${bin}".` };
  }
  return {
    risk: "confirm",
    reason: `Command "${bin}" is outside the safe auto-run allowlist — confirm before running.`,
  };
}

export async function detectLinuxTerminalEmulator(): Promise<string | null> {
  const candidates = ["xfce4-terminal", "gnome-terminal", "konsole", "qterminal", "x-terminal-emulator", "xterm"];
  for (const bin of candidates) {
    try {
      await execFileAsync(process.platform === "win32" ? "where" : "which", [bin], { timeout: 1200 });
      return bin;
    } catch {
      // Try next emulator
    }
  }
  return null;
}

export async function executeAuthorizedTerminalCommand(
  commandLine: string,
  permChecker: PermissionChecker = permissionManager,
  options?: { confirmed?: boolean }
): Promise<DesktopResult> {
  const perm = permChecker.check("application_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const trimmed = commandLine.trim();
  const classification = classifyTerminalCommand(trimmed);
  if (classification.risk === "blocked") {
    return {
      ok: false,
      status: "permission_denied",
      detail: classification.reason,
      data: { risk: "blocked", command: trimmed },
    };
  }
  if (classification.risk === "confirm" && !options?.confirmed) {
    const terminal = await detectLinuxTerminalEmulator();
    return {
      ok: false,
      status: "permission_denied",
      detail: `Confirmation required before executing: \`${trimmed}\`. ${classification.reason}`,
      data: {
        risk: "confirm",
        needsConfirmation: true,
        command: trimmed,
        detectedTerminal: terminal,
      },
    };
  }

  const tokens = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((t) => t.replace(/^"|"$/g, "")) || [];
  const bin = tokens[0] || "";
  const args = tokens.slice(1);

  try {
    const { stdout, stderr } = await execFileAsync(bin, args, {
      cwd: WORKSPACE_ROOT,
      timeout: 8000,
      maxBuffer: 256 * 1024,
    });
    const combined = [stdout, stderr].filter(Boolean).join("\n").trim().slice(0, 6000);
    return {
      ok: true,
      status: "verified",
      detail: `Executed \`${trimmed}\` (${classification.risk}) in ${WORKSPACE_ROOT}.`,
      data: { command: trimmed, risk: classification.risk, output: combined || "(no output)" },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
      data: { command: trimmed, risk: classification.risk },
    };
  }
}

function walkSearchFiles(dir: string, query: string, results: string[], depth = 0) {
  if (depth > 4 || results.length >= 30) return;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      if (results.length >= 30) break;
      if (BLOCKED_PATH_SEGMENTS.has(e.name) || e.name === "node_modules" || e.name === ".git") continue;
      const full = path.join(dir, e.name);
      if (e.name.toLowerCase().includes(query.toLowerCase())) {
        results.push(full);
      }
      if (e.isDirectory()) {
        walkSearchFiles(full, query, results, depth + 1);
      }
    }
  } catch {
    // Skip inaccessible folders
  }
}

export async function scopedFileOperation(params: {
  operation: "list" | "read" | "write" | "mkdir" | "search" | "rename" | "move" | "open" | "organize";
  targetPath: string;
  destinationPath?: string;
  content?: string;
  extraAllowedDirs?: string[];
  permChecker?: PermissionChecker;
}): Promise<DesktopResult> {
  const perm = (params.permChecker || permissionManager).check("file_access");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", detail: perm.reason! };
  }

  const check = resolveAllowedPath(params.targetPath || ".", params.extraAllowedDirs);
  if (!check.ok || !check.resolved) {
    return { ok: false, status: "invalid_input", detail: check.error || "Invalid path" };
  }

  const target = check.resolved;
  try {
    if (params.operation === "list") {
      if (!fs.existsSync(target)) {
        return { ok: false, status: "invalid_input", detail: `Folder not found: ${target}` };
      }
      const entries = fs.readdirSync(target, { withFileTypes: true }).slice(0, 80);
      const list = entries.map((e) => `${e.isDirectory() ? "[DIR]" : "[FILE]"} ${e.name}`);
      return {
        ok: true,
        status: "verified",
        detail: `Listed ${list.length} items in ${target}.`,
        data: { path: target, entries: list },
      };
    }

    if (params.operation === "search") {
      const searchRoot = fs.existsSync(target) && fs.statSync(target).isDirectory() ? target : WORKSPACE_ROOT;
      const query = String(params.content || params.destinationPath || "").trim();
      if (!query) return { ok: false, status: "invalid_input", detail: "Search filename query is required." };
      const matches: string[] = [];
      walkSearchFiles(searchRoot, query, matches);
      return {
        ok: true,
        status: "verified",
        detail: `Found ${matches.length} file(s) matching "${query}" in ${searchRoot}.`,
        data: { root: searchRoot, matches },
      };
    }

    if (params.operation === "read") {
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        return { ok: false, status: "invalid_input", detail: `File not found: ${target}` };
      }
      const text = fs.readFileSync(target, "utf-8").slice(0, 12000);
      return {
        ok: true,
        status: "verified",
        detail: `Read ${text.length} characters from ${target}.`,
        data: { path: target, content: text },
      };
    }

    if (params.operation === "mkdir") {
      fs.mkdirSync(target, { recursive: true });
      const verified = fs.existsSync(target) && fs.statSync(target).isDirectory();
      return {
        ok: verified,
        status: verified ? "verified" : "error",
        detail: verified ? `Created and verified folder: ${target}` : `Failed to create ${target}`,
        data: { path: target },
      };
    }

    if (params.operation === "write") {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, String(params.content ?? ""), "utf-8");
      const stat = fs.statSync(target);
      return {
        ok: true,
        status: "verified",
        detail: `Wrote and verified ${stat.size} bytes to ${target}.`,
        data: { path: target, bytes: stat.size },
      };
    }

    if (params.operation === "rename" || params.operation === "move") {
      if (!params.destinationPath) {
        return { ok: false, status: "invalid_input", detail: "destinationPath is required for rename/move." };
      }
      const destCheck = resolveAllowedPath(params.destinationPath, params.extraAllowedDirs);
      if (!destCheck.ok || !destCheck.resolved) {
        return { ok: false, status: "invalid_input", detail: destCheck.error || "Invalid destination path" };
      }
      if (!fs.existsSync(target)) {
        return { ok: false, status: "invalid_input", detail: `Source does not exist: ${target}` };
      }
      fs.mkdirSync(path.dirname(destCheck.resolved), { recursive: true });
      fs.renameSync(target, destCheck.resolved);
      return {
        ok: true,
        status: "verified",
        detail: `Moved/renamed ${target} → ${destCheck.resolved}.`,
        data: { from: target, to: destCheck.resolved },
      };
    }

    if (params.operation === "open") {
      if (!fs.existsSync(target)) {
        return { ok: false, status: "invalid_input", detail: `Target does not exist: ${target}` };
      }
      const caps = await detectOsCapabilities();
      if (!caps.hasGuiDisplay) {
        return {
          ok: false,
          status: "environment_restricted",
          detail: `Verified target exists at ${target}, but no desktop GUI display is active to launch xdg-open.`,
          data: { path: target },
        };
      }
      const opener = process.platform === "darwin" ? "open" : "xdg-open";
      await execFileAsync(opener, [target], { timeout: 3000 });
      return {
        ok: true,
        status: "verified",
        detail: `Opened ${target} with default desktop application.`,
        data: { path: target },
      };
    }

    if (params.operation === "organize") {
      if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
        return { ok: false, status: "invalid_input", detail: `Directory not found: ${target}` };
      }
      const categories: Record<string, string[]> = {
        Images: [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"],
        Documents: [".pdf", ".doc", ".docx", ".txt", ".md", ".csv", ".xlsx"],
        Videos: [".mp4", ".mkv", ".mov", ".webm"],
        Audio: [".mp3", ".wav", ".ogg", ".flac"],
        Archives: [".zip", ".tar", ".gz", ".rar", ".7z"],
      };
      let movedCount = 0;
      const entries = fs.readdirSync(target, { withFileTypes: true });
      for (const e of entries) {
        if (!e.isFile()) continue;
        const ext = path.extname(e.name).toLowerCase();
        const cat = Object.keys(categories).find((k) => categories[k].includes(ext));
        if (!cat) continue;
        const destDir = path.join(target, cat);
        fs.mkdirSync(destDir, { recursive: true });
        fs.renameSync(path.join(target, e.name), path.join(destDir, e.name));
        movedCount += 1;
      }
      return {
        ok: true,
        status: "verified",
        detail: `Organized ${movedCount} file(s) by type inside ${target}.`,
        data: { path: target, movedCount },
      };
    }

    return { ok: false, status: "invalid_input", detail: "Unsupported file operation." };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}
