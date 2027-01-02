export interface SyncStatusSnapshot {
  version: number;
  lastSyncedAt: string | null;
  pendingCount: number;
  state: "idle" | "syncing" | "synced" | "offline" | "conflict" | "error";
  lastError: string | null;
}

const OFFLINE_QUEUE_KEY = "mayra_workspace_offline_queue_v1";
const VERSION_CACHE_KEY = "mayra_workspace_version_v1";

export interface QueuedWorkspaceSync {
  id: string;
  queuedAt: string;
  attempts: number;
  payload: Record<string, unknown>;
}

export function readCachedWorkspaceVersion(): number | null {
  try {
    const raw = localStorage.getItem(VERSION_CACHE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
  } catch {
    return null;
  }
}

export function writeCachedWorkspaceVersion(version: number): void {
  try {
    if (Number.isFinite(version) && version >= 1) {
      localStorage.setItem(VERSION_CACHE_KEY, String(Math.floor(version)));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readOfflineSyncQueue(): QueuedWorkspaceSync[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineSyncQueue(items: QueuedWorkspaceSync[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-5)));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Coalesces workspace snapshot writes in the offline queue so a reconnect replays only the latest state.
 * Preserves explicit empty arrays (`[]`) verbatim.
 */
export function enqueueWorkspaceSync(payload: Record<string, unknown>): QueuedWorkspaceSync[] {
  const next: QueuedWorkspaceSync[] = [
    {
      id: `sync-${Date.now().toString(36)}`,
      queuedAt: new Date().toISOString(),
      attempts: 0,
      payload,
    },
  ];
  writeOfflineSyncQueue(next);
  return next;
}

export function clearOfflineSyncQueue(): void {
  try {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch {
    // ignore
  }
}

export type PushWorkspaceResult =
  | {
      status: "synced";
      version: number;
      updatedAt: string;
    }
  | {
      status: "conflict";
      currentVersion: number;
      updatedAt: string;
      serverWorkspace: Record<string, unknown>;
    }
  | {
      status: "offline";
      error: string;
    }
  | {
      status: "error";
      httpStatus: number;
      error: string;
    };

export async function pushWorkspaceSnapshot(params: {
  payload: Record<string, unknown>;
  baseVersion?: number | null;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<PushWorkspaceResult> {
  const doFetch = params.fetchImpl || fetch;
  const bodyObj: Record<string, unknown> = { ...params.payload };
  if (typeof params.baseVersion === "number" && params.baseVersion >= 1) {
    bodyObj.baseVersion = params.baseVersion;
  }

  try {
    const res = await doFetch("/api/workspace", {
      method: "PUT",
      credentials: "include",
      headers: {
        ...(params.headers || {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyObj),
    });

    if (res.status === 409) {
      const json = (await res.json()) as {
        currentVersion?: number;
        updatedAt?: string;
        serverWorkspace?: Record<string, unknown>;
      };
      const serverVersion = Number(json.currentVersion) || 1;
      writeCachedWorkspaceVersion(serverVersion);
      return {
        status: "conflict",
        currentVersion: serverVersion,
        updatedAt: json.updatedAt || new Date().toISOString(),
        serverWorkspace: json.serverWorkspace || {},
      };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        status: "error",
        httpStatus: res.status,
        error: errText.slice(0, 200) || `HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as { version?: number; updatedAt?: string };
    const nextVersion = Number(json.version) || (params.baseVersion ? params.baseVersion + 1 : 1);
    writeCachedWorkspaceVersion(nextVersion);
    clearOfflineSyncQueue();
    return {
      status: "synced",
      version: nextVersion,
      updatedAt: json.updatedAt || new Date().toISOString(),
    };
  } catch (err) {
    enqueueWorkspaceSync(params.payload);
    return {
      status: "offline",
      error: err instanceof Error ? err.message : "Network unavailable",
    };
  }
}

export async function flushOfflineWorkspaceQueue(params: {
  baseVersion?: number | null;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<PushWorkspaceResult | null> {
  const queue = readOfflineSyncQueue();
  if (queue.length === 0) return null;
  const latest = queue[queue.length - 1];
  const result = await pushWorkspaceSnapshot({
    payload: latest.payload,
    baseVersion: params.baseVersion,
    headers: params.headers,
    fetchImpl: params.fetchImpl,
  });
  if (result.status === "synced") {
    clearOfflineSyncQueue();
  }
  return result;
}

/**
 * Resolves a cloud vs local array hydration field without silently ignoring intentional empty arrays (`[]`).
 */
export function resolveSyncedArray<T>(
  cloudValue: unknown,
  fallback: T[],
  cloudInitialized: boolean
): T[] {
  if (Array.isArray(cloudValue)) {
    return cloudValue as T[];
  }
  return cloudInitialized ? fallback : fallback;
}
