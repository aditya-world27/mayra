import { VoicePhase } from "../types/mayra";

export type CompanionSyncEvent =
  | { type: "voice_phase"; phase: VoicePhase; statusText?: string; _origin?: string }
  | { type: "request_voice_start"; _origin?: string }
  | { type: "request_voice_stop"; _origin?: string }
  | { type: "request_stop_speaking"; _origin?: string }
  | { type: "open_dashboard_page"; page: string; settingsTab?: string; _origin?: string }
  | {
      type: "chat_turn";
      role: "user" | "assistant";
      text: string;
      timestamp: string;
      _origin?: string;
    };

export type CompanionBridgeConnectionState =
  | "connected"
  | "reconnecting"
  | "unauthenticated"
  | "disconnected";

export interface MayraDesktopBridge {
  isElectron: boolean;
  getBootstrap?: () => Promise<{ baseUrl: string; pairingToken: string; platform: string }>;
  getWindowState: () => Promise<{
    x: number;
    y: number;
    width: number;
    height: number;
    alwaysOnTop: boolean;
    clickThrough: boolean;
    minimized: boolean;
    visible: boolean;
    displayId?: number;
  }>;
  moveWindow: (dx: number, dy: number) => void;
  resizeWindow?: (dw: number, dh: number) => void;
  setBounds: (bounds: { x?: number; y?: number; width?: number; height?: number }) => Promise<void>;
  getScreenArea?: () => Promise<{
    x: number;
    y: number;
    width: number;
    height: number;
    workArea: { x: number; y: number; width: number; height: number };
  }>;
  setPosition?: (pos: { x: number; y: number; savePrevious?: boolean; persist?: boolean }) => Promise<void>;
  getPreviousPosition?: () => Promise<{ x: number; y: number } | null>;
  getDisplays: () => Promise<Array<{ id: number; label: string; bounds: { x: number; y: number; width: number; height: number } }>>;
  moveToDisplay: (displayId: number) => Promise<void>;
  setAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  setClickThrough: (flag: boolean) => Promise<boolean>;
  minimize: () => void;
  hide: () => void;
  restore: () => void;
  openMainDashboard: (query?: string) => void;
  sendSync: (event: CompanionSyncEvent) => void;
  onSync: (cb: (event: CompanionSyncEvent) => void) => () => void;
}

declare global {
  interface Window {
    mayraDesktop?: MayraDesktopBridge;
  }
}

const CHANNEL_NAME = "mayra_companion_sync_v1";
const WINDOW_ORIGIN_ID = `win-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

let activeSyncWs: WebSocket | null = null;
let syncReconnectTimer: number | null = null;
let syncHeartbeatTimer: number | null = null;
let syncClientType: "browser" | "companion" = "browser";
let syncStopped = true;
let syncAttempts = 0;
let currentBridgeState: CompanionBridgeConnectionState = "disconnected";
let activePeersCount = { companionCount: 0, browserCount: 0 };

const syncEventListeners = new Set<(ev: CompanionSyncEvent) => void>();
const connectionListeners = new Set<
  (state: CompanionBridgeConnectionState, peers: { companionCount: number; browserCount: number }) => void
>();

function emitConnectionState(next: CompanionBridgeConnectionState) {
  currentBridgeState = next;
  for (const fn of connectionListeners) {
    try {
      fn(next, activePeersCount);
    } catch {
      // Ignore subscriber error
    }
  }
}

function dispatchIncomingEvent(raw: unknown) {
  if (!raw || typeof raw !== "object") return;
  const frame = raw as Record<string, unknown>;
  if (frame.type === "sync_ready" || frame.type === "sync_presence") {
    activePeersCount = {
      companionCount: Number(frame.companionCount ?? activePeersCount.companionCount),
      browserCount: Number(frame.browserCount ?? activePeersCount.browserCount),
    };
    emitConnectionState("connected");
    return;
  }
  const ev = raw as CompanionSyncEvent;
  if (ev._origin && ev._origin === WINDOW_ORIGIN_ID) return;
  for (const fn of syncEventListeners) {
    try {
      fn(ev);
    } catch {
      // Ignore subscriber error
    }
  }
}

export function isElectronCompanion(): boolean {
  return Boolean(typeof window !== "undefined" && window.mayraDesktop?.isElectron);
}

export function subscribeCompanionConnection(
  cb: (
    state: CompanionBridgeConnectionState,
    peers: { companionCount: number; browserCount: number }
  ) => void
): () => void {
  connectionListeners.add(cb);
  cb(currentBridgeState, activePeersCount);
  return () => {
    connectionListeners.delete(cb);
  };
}

export function connectCompanionSyncSocket(clientType: "browser" | "companion"): () => void {
  if (typeof window === "undefined") return () => {};
  syncClientType = clientType;
  syncStopped = false;

  const clearTimers = () => {
    if (syncReconnectTimer !== null) {
      window.clearTimeout(syncReconnectTimer);
      syncReconnectTimer = null;
    }
    if (syncHeartbeatTimer !== null) {
      window.clearInterval(syncHeartbeatTimer);
      syncHeartbeatTimer = null;
    }
  };

  const openSocket = () => {
    if (syncStopped) return;
    if (activeSyncWs && (activeSyncWs.readyState === WebSocket.OPEN || activeSyncWs.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/ws/companion-sync?clientType=${encodeURIComponent(syncClientType)}`;
    try {
      const ws = new WebSocket(wsUrl);
      activeSyncWs = ws;

      ws.onopen = () => {
        syncAttempts = 0;
        emitConnectionState("connected");
        clearTimers();
        syncHeartbeatTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: "ping" }));
            } catch {
              // Ignore
            }
          }
        }, 20000);
      };

      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(String(msg.data || "{}"));
          if (data?.type === "error" && /Authentication required/i.test(String(data.error || ""))) {
            emitConnectionState("unauthenticated");
            return;
          }
          if (data?.type === "pong") return;
          dispatchIncomingEvent(data);
        } catch {
          // Ignore invalid JSON frame
        }
      };

      ws.onclose = () => {
        clearTimers();
        if (activeSyncWs === ws) activeSyncWs = null;
        if (syncStopped) {
          emitConnectionState("disconnected");
          return;
        }
        if (currentBridgeState !== "unauthenticated") {
          emitConnectionState("reconnecting");
        }
        const delayMs = Math.min(8000, 1200 * Math.pow(1.5, Math.min(5, syncAttempts)));
        syncAttempts += 1;
        syncReconnectTimer = window.setTimeout(openSocket, delayMs);
      };

      ws.onerror = () => {
        // Close handler handles backoff reconnect cleanly
      };
    } catch {
      emitConnectionState("reconnecting");
      syncReconnectTimer = window.setTimeout(openSocket, 2500);
    }
  };

  const onOnline = () => {
    syncAttempts = 0;
    openSocket();
  };
  const onOffline = () => {
    emitConnectionState("reconnecting");
  };
  const onUnload = () => {
    syncStopped = true;
    clearTimers();
    try {
      activeSyncWs?.close();
    } catch {
      // Ignore
    }
  };

  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  window.addEventListener("beforeunload", onUnload);
  openSocket();

  return () => {
    syncStopped = true;
    clearTimers();
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("beforeunload", onUnload);
    try {
      activeSyncWs?.close();
    } catch {
      // Ignore
    }
    activeSyncWs = null;
  };
}

export function broadcastCompanionEvent(ev: CompanionSyncEvent): void {
  if (typeof window === "undefined") return;
  const tagged: CompanionSyncEvent = { ...ev, _origin: WINDOW_ORIGIN_ID };
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(tagged);
      ch.close();
    }
  } catch {
    // Ignore channel failures
  }
  try {
    if (activeSyncWs && activeSyncWs.readyState === WebSocket.OPEN) {
      activeSyncWs.send(JSON.stringify(tagged));
    }
  } catch {
    // Ignore WebSocket send failure
  }
  try {
    window.mayraDesktop?.sendSync(tagged);
  } catch {
    // Ignore IPC errors outside Electron
  }
}

export function subscribeCompanionEvents(cb: (ev: CompanionSyncEvent) => void): () => void {
  if (typeof window === "undefined") return () => {};
  syncEventListeners.add(cb);

  let ch: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (msg) => {
      if (msg.data && typeof msg.data === "object") {
        const tagged = msg.data as CompanionSyncEvent;
        if (tagged._origin === WINDOW_ORIGIN_ID) return;
        cb(tagged);
      }
    };
  }
  const unsubElectron = window.mayraDesktop?.onSync ? window.mayraDesktop.onSync(cb) : undefined;
  return () => {
    syncEventListeners.delete(cb);
    ch?.close();
    unsubElectron?.();
  };
}

