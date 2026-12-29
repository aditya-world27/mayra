import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import type { WebSocket } from "ws";
import { db } from "../src/db/index.ts";
import { agentPairings } from "../src/db/schema.ts";
import { hashToken } from "./security.ts";

interface ConnectedCompanion {
  userId: number;
  pairingId: number;
  deviceName: string;
  ws: WebSocket;
  pending: Map<string, { resolve: (val: unknown) => void; timer: NodeJS.Timeout }>;
}

const activeCompanions = new Map<number, ConnectedCompanion>();

export async function authenticateCompanionToken(rawToken: string) {
  if (!rawToken) return null;
  const rows = await db
    .select()
    .from(agentPairings)
    .where(eq(agentPairings.tokenHash, hashToken(rawToken)))
    .limit(1);
  return rows[0] || null;
}

export async function registerCompanionSocket(
  userId: number,
  pairingId: number,
  deviceName: string,
  ws: WebSocket
) {
  const prev = activeCompanions.get(userId);
  if (prev && prev.ws !== ws) {
    try {
      prev.ws.close();
    } catch {
      // Ignore
    }
  }
  const entry: ConnectedCompanion = {
    userId,
    pairingId,
    deviceName,
    ws,
    pending: new Map(),
  };
  activeCompanions.set(userId, entry);

  await db
    .update(agentPairings)
    .set({ status: "connected", lastSeenAt: new Date() })
    .where(eq(agentPairings.id, pairingId))
    .catch(() => {});

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { requestId?: string; result?: unknown; type?: string };
      if (msg.type === "heartbeat") {
        db.update(agentPairings)
          .set({ lastSeenAt: new Date(), status: "connected" })
          .where(eq(agentPairings.id, pairingId))
          .catch(() => {});
        return;
      }
      if (msg.requestId && entry.pending.has(msg.requestId)) {
        const pending = entry.pending.get(msg.requestId)!;
        clearTimeout(pending.timer);
        entry.pending.delete(msg.requestId);
        pending.resolve(msg.result);
      }
    } catch {
      // Ignore malformed agent message
    }
  });

  ws.on("close", () => {
    const cur = activeCompanions.get(userId);
    if (cur?.ws === ws) {
      for (const [, p] of cur.pending) {
        clearTimeout(p.timer);
        p.resolve({
          ok: false,
          status: "environment_restricted",
          detail: "Desktop companion disconnected.",
        });
      }
      activeCompanions.delete(userId);
    }
    db.update(agentPairings)
      .set({ status: "offline", lastSeenAt: new Date() })
      .where(eq(agentPairings.id, pairingId))
      .catch(() => {});
  });
}

export function hasConnectedCompanion(userId?: number): boolean {
  if (!userId) return false;
  const entry = activeCompanions.get(userId);
  return Boolean(entry && entry.ws.readyState === 1);
}

export async function dispatchToCompanion(
  userId: number,
  action: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: string; detail: string; data?: Record<string, unknown> } | null> {
  const entry = activeCompanions.get(userId);
  if (!entry || entry.ws.readyState !== 1) return null;

  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      entry.pending.delete(requestId);
      resolve({
        ok: false,
        status: "environment_restricted",
        detail: "Paired desktop companion timed out responding.",
      });
    }, 6000);

    entry.pending.set(requestId, {
      resolve: (val) =>
        resolve(
          (val as { ok: boolean; status: string; detail: string; data?: Record<string, unknown> }) || {
            ok: false,
            status: "error",
            detail: "Invalid companion response.",
          }
        ),
      timer,
    });

    entry.ws.send(JSON.stringify({ requestId, action, payload }));
  });
}

const SANDBOX_BLOCKED_SEGMENTS = new Set([".ssh", ".gnupg", ".aws", ".kube", ".env"]);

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

/**
 * Strictly confined per-user workspace root for public cloud users (prevents accessing server host files or symlink escapes).
 */
export function resolveUserSandboxPath(userId: number, rawTarget = "."): {
  ok: boolean;
  root: string;
  resolved?: string;
  error?: string;
} {
  const root = path.resolve(process.cwd(), "data", "workspaces", `user_${userId}`);
  fs.mkdirSync(root, { recursive: true });
  const realRoot = fs.realpathSync(root);
  const clean = String(rawTarget || ".").trim().replace(/^~/, ".").replace(/^\/+/, "");
  const resolved = path.resolve(realRoot, clean || ".");
  const realResolved = resolveRealOrNearestAncestor(resolved);
  const insideLexical = resolved === realRoot || resolved.startsWith(realRoot + path.sep);
  const insideReal = realResolved === realRoot || realResolved.startsWith(realRoot + path.sep);
  if (!insideLexical || !insideReal) {
    return {
      ok: false,
      root: realRoot,
      error: "Access outside your isolated user workspace (including symlink escape) is not permitted.",
    };
  }
  if (
    resolved.split(path.sep).some((p) => SANDBOX_BLOCKED_SEGMENTS.has(p)) ||
    realResolved.split(path.sep).some((p) => SANDBOX_BLOCKED_SEGMENTS.has(p))
  ) {
    return {
      ok: false,
      root: realRoot,
      error: "Access to sensitive hidden directories (.ssh, .gnupg, .env) is blocked.",
    };
  }
  return { ok: true, root: realRoot, resolved: realResolved };
}

interface UiSyncPeer {
  ws: WebSocket;
  clientType: "browser" | "companion";
}

const uiSyncPeers = new Map<number, Set<UiSyncPeer>>();
const ALLOWED_SYNC_TYPES = new Set([
  "character_command",
  "character_config",
  "voice_phase",
  "preview_slot",
  "request_voice_start",
  "request_voice_stop",
  "request_stop_speaking",
  "open_dashboard_page",
  "chat_turn",
]);

export function broadcastUiSync(
  userId: number,
  event: Record<string, unknown>,
  excludeWs?: WebSocket
): void {
  const peers = uiSyncPeers.get(userId);
  if (!peers || peers.size === 0) return;
  const serialized = JSON.stringify(event);
  for (const peer of peers) {
    if (peer.ws === excludeWs) continue;
    if (peer.ws.readyState === 1) {
      try {
        peer.ws.send(serialized);
      } catch {
        // Ignore broken peer write
      }
    }
  }
}

export function registerUiSyncSocket(
  userId: number,
  clientType: "browser" | "companion",
  ws: WebSocket
): void {
  let peers = uiSyncPeers.get(userId);
  if (!peers) {
    peers = new Set();
    uiSyncPeers.set(userId, peers);
  }
  const selfPeer: UiSyncPeer = { ws, clientType };
  peers.add(selfPeer);

  const notifyPresence = () => {
    const active = uiSyncPeers.get(userId);
    const companionCount = active
      ? Array.from(active).filter((p) => p.clientType === "companion" && p.ws.readyState === 1).length
      : 0;
    const browserCount = active
      ? Array.from(active).filter((p) => p.clientType === "browser" && p.ws.readyState === 1).length
      : 0;
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ type: "sync_ready", clientType, companionCount, browserCount }));
    }
    broadcastUiSync(userId, { type: "sync_presence", companionCount, browserCount }, ws);
  };

  notifyPresence();

  ws.on("message", (raw) => {
    try {
      const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
      if (!parsed || typeof parsed !== "object") return;
      if (parsed.type === "ping") {
        if (ws.readyState === 1) ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
        return;
      }
      if (typeof parsed.type === "string" && ALLOWED_SYNC_TYPES.has(parsed.type)) {
        broadcastUiSync(userId, parsed, ws);
      }
    } catch {
      // Ignore malformed sync payload
    }
  });

  const cleanup = () => {
    const set = uiSyncPeers.get(userId);
    if (!set) return;
    set.delete(selfPeer);
    if (set.size === 0) {
      uiSyncPeers.delete(userId);
    } else {
      const companionCount = Array.from(set).filter(
        (p) => p.clientType === "companion" && p.ws.readyState === 1
      ).length;
      const browserCount = Array.from(set).filter(
        (p) => p.clientType === "browser" && p.ws.readyState === 1
      ).length;
      broadcastUiSync(userId, { type: "sync_presence", companionCount, browserCount });
    }
  };

  ws.on("close", cleanup);
  ws.on("error", cleanup);
}

