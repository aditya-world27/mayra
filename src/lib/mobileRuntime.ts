import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Preferences } from "@capacitor/preferences";
import { StatusBar, Style } from "@capacitor/status-bar";
import { MobileDeviceSettings, MobilePerformancePreset, VoiceModelId, YouTubeTrack } from "../types/mayra";

const STORAGE_KEY = "mayra_mobile_device_settings_v1";
const MOBILE_TOKEN_PREF_KEY = "mayra_mobile_session_token_v1";

// Env-driven API URL (set VITE_API_BASE_URL in production builds; never hardcode localhost in production)
const ENV_SERVER_URL =
  typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL
    ? String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/+$/, "")
    : "";

export const DEFAULT_HOSTED_SERVER_URL = ENV_SERVER_URL;

let mobileSessionTokenMemory: string | null = null;

export async function setMobileSessionToken(token: string | null): Promise<void> {
  mobileSessionTokenMemory = token ? token.trim() : null;
  if (!isCapacitorNative()) return;
  try {
    if (mobileSessionTokenMemory) {
      await Preferences.set({ key: MOBILE_TOKEN_PREF_KEY, value: mobileSessionTokenMemory });
    } else {
      await Preferences.remove({ key: MOBILE_TOKEN_PREF_KEY });
    }
  } catch {
    // ignore native Preferences error
  }
}

export async function loadMobileSessionToken(): Promise<string | null> {
  if (mobileSessionTokenMemory) return mobileSessionTokenMemory;
  if (!isCapacitorNative()) return null;
  try {
    const res = await Preferences.get({ key: MOBILE_TOKEN_PREF_KEY });
    mobileSessionTokenMemory = res.value ? res.value.trim() : null;
    return mobileSessionTokenMemory;
  } catch {
    return null;
  }
}

export function getMobileSessionTokenMemory(): string | null {
  return mobileSessionTokenMemory;
}

const DEFAULT_SETTINGS: MobileDeviceSettings = {
  geminiApiKey: "",
  groqApiKey: "",
  serverBaseUrl: "",
  performancePreset: "auto",
};

function readSyncFallback(): MobileDeviceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<MobileDeviceSettings>;
    return {
      geminiApiKey: typeof parsed.geminiApiKey === "string" ? parsed.geminiApiKey : "",
      groqApiKey: typeof parsed.groqApiKey === "string" ? parsed.groqApiKey : "",
      serverBaseUrl: normalizeServerUrl(parsed.serverBaseUrl || ""),
      performancePreset: parsed.performancePreset || "auto",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let cachedSettings: MobileDeviceSettings =
  typeof window !== "undefined" ? readSyncFallback() : { ...DEFAULT_SETTINGS };

const listeners = new Set<(s: MobileDeviceSettings) => void>();
let fetchBridgeInstalled = false;

export function normalizeServerUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isCapacitorAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}

export function isMobileTouchViewport(): boolean {
  if (typeof window === "undefined") return false;
  if (isCapacitorNative()) return true;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const narrow = window.innerWidth < 900;
  const androidUa = /Android/i.test(navigator.userAgent || "");
  return narrow || (coarse && window.innerWidth < 1100) || androidUa;
}

export function getMobileDeviceSettings(): MobileDeviceSettings {
  return cachedSettings;
}

export function hasConfiguredServer(): boolean {
  if (!isCapacitorNative()) return true;
  return Boolean(normalizeServerUrl(cachedSettings.serverBaseUrl));
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!isCapacitorNative()) return path;
  const base = normalizeServerUrl(cachedSettings.serverBaseUrl);
  if (!base) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function notifyAll() {
  applyMobilePerformanceDomClass();
  for (const fn of listeners) {
    try {
      fn(cachedSettings);
    } catch {
      // Ignore subscriber error
    }
  }
}

export function subscribeMobileDeviceSettings(
  cb: (s: MobileDeviceSettings) => void
): () => void {
  listeners.add(cb);
  cb(cachedSettings);
  return () => {
    listeners.delete(cb);
  };
}

export async function initMobileRuntime(): Promise<MobileDeviceSettings> {
  if (typeof window === "undefined") return cachedSettings;

  installCapacitorFetchBridge();
  await loadMobileSessionToken().catch(() => null);

  try {
    const res = await Preferences.get({ key: STORAGE_KEY });
    if (res.value) {
      const parsed = JSON.parse(res.value) as Partial<MobileDeviceSettings>;
      cachedSettings = {
        geminiApiKey: typeof parsed.geminiApiKey === "string" ? parsed.geminiApiKey : cachedSettings.geminiApiKey,
        groqApiKey: typeof parsed.groqApiKey === "string" ? parsed.groqApiKey : cachedSettings.groqApiKey,
        serverBaseUrl: normalizeServerUrl(parsed.serverBaseUrl ?? cachedSettings.serverBaseUrl),
        performancePreset: parsed.performancePreset || cachedSettings.performancePreset || "auto",
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSettings));
      } catch {
        // Ignore storage error
      }
      notifyAll();
    } else if (
      cachedSettings.geminiApiKey ||
      cachedSettings.groqApiKey ||
      cachedSettings.serverBaseUrl
    ) {
      await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(cachedSettings) });
    }
  } catch {
    // Fallback to sync localStorage cache
  }

  applyMobilePerformanceDomClass();
  return cachedSettings;
}

export async function saveMobileDeviceSettings(
  patch: Partial<MobileDeviceSettings>
): Promise<MobileDeviceSettings> {
  cachedSettings = {
    ...cachedSettings,
    ...patch,
    geminiApiKey:
      patch.geminiApiKey !== undefined ? patch.geminiApiKey.trim() : cachedSettings.geminiApiKey,
    groqApiKey:
      patch.groqApiKey !== undefined ? patch.groqApiKey.trim() : cachedSettings.groqApiKey,
    serverBaseUrl:
      patch.serverBaseUrl !== undefined
        ? normalizeServerUrl(patch.serverBaseUrl)
        : cachedSettings.serverBaseUrl,
  };

  const serialized = JSON.stringify(cachedSettings);
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota error
  }
  try {
    await Preferences.set({ key: STORAGE_KEY, value: serialized });
  } catch {
    // Ignore Preferences fallback in browser
  }
  notifyAll();
  return cachedSettings;
}

export interface ResolvedMobilePerfProfile {
  isNative: boolean;
  isMobile: boolean;
  preset: MobilePerformancePreset;
  shouldUsePerfClass: boolean;
  effectiveQuality: "low" | "medium" | "high";
  maxDpr: number;
  enableShadows: boolean;
  idleFps: number;
  activeFps: number;
  force2dFallback: boolean;
}

export function resolveMobilePerfProfile(
  preset: MobilePerformancePreset = cachedSettings.performancePreset
): ResolvedMobilePerfProfile {
  const isNative = isCapacitorNative();
  const isMobile = isMobileTouchViewport();

  if (preset === "battery_2d") {
    return {
      isNative,
      isMobile,
      preset,
      shouldUsePerfClass: true,
      effectiveQuality: "low",
      maxDpr: 1,
      enableShadows: false,
      idleFps: 15,
      activeFps: 24,
      force2dFallback: true,
    };
  }

  if (preset === "high") {
    return {
      isNative,
      isMobile,
      preset,
      shouldUsePerfClass: isNative,
      effectiveQuality: "high",
      maxDpr: isMobile ? 1.5 : 2,
      enableShadows: !isMobile,
      idleFps: 30,
      activeFps: 60,
      force2dFallback: false,
    };
  }

  if (preset === "balanced" || (preset === "auto" && (isNative || isMobile))) {
    return {
      isNative,
      isMobile,
      preset,
      shouldUsePerfClass: true,
      effectiveQuality: "low",
      maxDpr: isNative ? 1.0 : 1.15,
      enableShadows: false,
      idleFps: isNative ? 15 : 20,
      activeFps: isNative ? 24 : 28,
      force2dFallback: false,
    };
  }

  return {
    isNative,
    isMobile,
    preset,
    shouldUsePerfClass: false,
    effectiveQuality: "medium",
    maxDpr: 1.5,
    enableShadows: true,
    idleFps: 30,
    activeFps: 30,
    force2dFallback: false,
  };
}

export function applyMobilePerformanceDomClass(): void {
  if (typeof document === "undefined") return;
  const profile = resolveMobilePerfProfile(cachedSettings.performancePreset);
  document.documentElement.classList.toggle("mobile-perf", profile.shouldUsePerfClass);
  document.documentElement.classList.toggle("capacitor-native", profile.isNative);
}

export function installCapacitorFetchBridge(): void {
  if (typeof window === "undefined" || fetchBridgeInstalled) return;
  if (!isCapacitorNative()) return;
  fetchBridgeInstalled = true;

  const originalFetch = window.fetch.bind(window);
  let refreshInFlight: Promise<boolean> | null = null;

  const buildHeaders = (init?: RequestInit): Headers => {
    const headers = new Headers(init?.headers || undefined);
    if (!headers.has("X-Mayra-Client")) {
      headers.set("X-Mayra-Client", isCapacitorAndroid() ? "android" : "mobile");
    }
    if (mobileSessionTokenMemory && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${mobileSessionTokenMemory}`);
    }
    return headers;
  };

  const tryRefresh = async (base: string): Promise<boolean> => {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      try {
        const res = await originalFetch(`${base}/api/auth/refresh`, {
          method: "POST",
          mode: "cors",
          credentials: "include",
          headers: buildHeaders(),
        });
        if (!res.ok) return false;
        const json = (await res.json()) as { sessionToken?: string };
        if (json.sessionToken) {
          await setMobileSessionToken(json.sessionToken);
        }
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  };

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (typeof input === "string" && input.startsWith("/api/")) {
      const base = normalizeServerUrl(cachedSettings.serverBaseUrl || ENV_SERVER_URL);
      if (base) {
        const reqInit: RequestInit = {
          ...init,
          mode: "cors",
          credentials: "include",
          headers: buildHeaders(init),
        };
        const res = await originalFetch(`${base}${input}`, reqInit);
        if (
          res.status === 401 &&
          input !== "/api/auth/refresh" &&
          input !== "/api/auth/login" &&
          input !== "/api/auth/register" &&
          input !== "/api/auth/logout"
        ) {
          const refreshed = await tryRefresh(base);
          if (refreshed) {
            return originalFetch(`${base}${input}`, {
              ...reqInit,
              headers: buildHeaders(init),
            });
          }
        }
        return res;
      }
      return new Response(
        JSON.stringify({
          error: "Standalone Android mode (set VITE_API_BASE_URL or Server URL in Settings).",
          standaloneMode: true,
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
    return originalFetch(input, init);
  };
}

export async function syncAndroidStatusBar(isLight: boolean, bgHex?: string): Promise<void> {
  if (!isCapacitorAndroid()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark });
    if (bgHex && /^#[0-9a-f]{6}$/i.test(bgHex)) {
      await StatusBar.setBackgroundColor({ color: bgHex });
    }
  } catch {
    // Ignore when status bar plugin is unavailable
  }
}

export async function triggerHapticTap(): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Ignore haptic error
  }
}

interface MayraAndroidNativeBridge {
  isAvailable?: () => boolean;
  isTtsReady?: () => boolean;
  hasMicPermission?: () => boolean;
  requestMicPermission?: () => void;
  speak?: (text: string, langTag: string, rate: number, pitch: number, volume: number) => boolean;
  speakWithPersona?: (
    text: string,
    langTag: string,
    rate: number,
    pitch: number,
    volume: number,
    voiceModel: string
  ) => boolean;
  stopSpeaking?: () => void;
  openApp?: (appName: string) => boolean;
  openUri?: (uriString: string) => boolean;
  controlMedia?: (command: string) => boolean;
  searchYouTubeAsync?: (reqId: string, query: string) => void;
  isSpeechRecognitionAvailable?: () => boolean;
  startListening?: (langTag: string) => boolean;
  stopListening?: () => void;
  cancelListening?: () => void;
}

function getNativeBridge(): MayraAndroidNativeBridge | null {
  if (typeof window === "undefined") return null;
  const b = (window as unknown as { MayraNativeBridge?: MayraAndroidNativeBridge }).MayraNativeBridge;
  if (!b || typeof b.isAvailable !== "function") return null;
  try {
    return b.isAvailable() ? b : null;
  } catch {
    return null;
  }
}

export function hasNativeAndroidTts(): boolean {
  const b = getNativeBridge();
  return Boolean(b && (typeof b.speakWithPersona === "function" || typeof b.speak === "function"));
}

export function speakWithNativeAndroidTts(params: {
  text: string;
  langTag: string;
  rate: number;
  pitch: number;
  volume: number;
  voiceModel?: VoiceModelId;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): boolean {
  const b = getNativeBridge();
  if (!b || (typeof b.speakWithPersona !== "function" && typeof b.speak !== "function")) {
    return false;
  }

  const win = window as unknown as {
    __mayraNativeTtsEvent?: (ev: string) => void;
  };
  win.__mayraNativeTtsEvent = (ev: string) => {
    if (ev === "start") params.onStart?.();
    else if (ev === "done") params.onEnd?.();
    else if (ev === "error") params.onError?.();
  };

  try {
    const started =
      typeof b.speakWithPersona === "function"
        ? b.speakWithPersona(
            params.text,
            params.langTag,
            params.rate,
            params.pitch,
            params.volume,
            params.voiceModel || "english_girl"
          )
        : b.speak!(params.text, params.langTag, params.rate, params.pitch, params.volume);
    if (started) {
      params.onStart?.();
    }
    return started;
  } catch {
    return false;
  }
}

export function stopNativeAndroidTts(): void {
  const b = getNativeBridge();
  if (!b || typeof b.stopSpeaking !== "function") return;
  try {
    b.stopSpeaking();
  } catch {}
}

export function hasNativeAndroidStt(): boolean {
  const b = getNativeBridge();
  if (!b || typeof b.isSpeechRecognitionAvailable !== "function") return false;
  try {
    return Boolean(b.isSpeechRecognitionAvailable());
  } catch {
    return false;
  }
}

export function hasNativeMicPermission(): boolean {
  const b = getNativeBridge();
  if (!b || typeof b.hasMicPermission !== "function") return true;
  try {
    return Boolean(b.hasMicPermission());
  } catch {
    return false;
  }
}

export function requestNativeMicPermission(): void {
  const b = getNativeBridge();
  if (!b || typeof b.requestMicPermission !== "function") return;
  try {
    b.requestMicPermission();
  } catch {}
}

export function requestNativeMicPermissionAsync(): Promise<boolean> {
  if (!isCapacitorAndroid() || hasNativeMicPermission()) {
    return Promise.resolve(true);
  }
  const b = getNativeBridge();
  if (!b || typeof b.requestMicPermission !== "function") {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    const win = window as unknown as {
      __mayraNativeSttEvent?: (ev: string, payload: string) => void;
    };
    const prevHandler = win.__mayraNativeSttEvent;
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        win.__mayraNativeSttEvent = prevHandler;
        resolve(hasNativeMicPermission());
      }
    }, 15000);

    win.__mayraNativeSttEvent = (ev: string, payload: string) => {
      if (ev === "permission_granted" || ev === "permission_denied") {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          win.__mayraNativeSttEvent = prevHandler;
          resolve(ev === "permission_granted");
          return;
        }
      }
      prevHandler?.(ev, payload);
    };

    try {
      b.requestMicPermission?.();
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        win.__mayraNativeSttEvent = prevHandler;
        resolve(false);
      }
    }
  });
}

export function startNativeAndroidStt(params: {
  langTag: string;
  onReady?: () => void;
  onPartial?: (text: string) => void;
  onResult?: (text: string) => void;
  onLevel?: (level: number) => void;
  onError?: (code: string) => void;
  onEnd?: () => void;
  onPermissionResult?: (granted: boolean) => void;
}): boolean {
  const b = getNativeBridge();
  if (!b || typeof b.startListening !== "function") return false;

  const win = window as unknown as {
    __mayraNativeSttEvent?: (ev: string, payload: string) => void;
  };
  win.__mayraNativeSttEvent = (ev: string, payload: string) => {
    if (ev === "ready") params.onReady?.();
    else if (ev === "partial") params.onPartial?.(payload);
    else if (ev === "result") params.onResult?.(payload);
    else if (ev === "rms") {
      const n = Number(payload);
      if (Number.isFinite(n)) params.onLevel?.(n);
    } else if (ev === "error") params.onError?.(payload);
    else if (ev === "end") params.onEnd?.();
    else if (ev === "permission_granted") params.onPermissionResult?.(true);
    else if (ev === "permission_denied") params.onPermissionResult?.(false);
  };

  try {
    return Boolean(b.startListening(params.langTag));
  } catch {
    return false;
  }
}

export function stopNativeAndroidStt(cancel = false): void {
  const b = getNativeBridge();
  if (!b) return;
  try {
    if (cancel && typeof b.cancelListening === "function") {
      b.cancelListening();
    } else if (typeof b.stopListening === "function") {
      b.stopListening();
    }
  } catch {}
}

export function openAndroidApp(appName: string): boolean {
  const b = getNativeBridge();
  if (!b || typeof b.openApp !== "function") return false;
  try {
    return Boolean(b.openApp(appName));
  } catch {
    return false;
  }
}

export function openAndroidUri(uri: string): boolean {
  const b = getNativeBridge();
  if (b && typeof b.openUri === "function") {
    try {
      return Boolean(b.openUri(uri));
    } catch {
      return false;
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.open(uri, "_blank", "noopener,noreferrer");
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function controlAndroidMedia(command: string): boolean {
  const b = getNativeBridge();
  if (!b || typeof b.controlMedia !== "function") return false;
  try {
    return Boolean(b.controlMedia(command));
  } catch {
    return false;
  }
}

const pendingNativeAsync = new Map<string, (json: string) => void>();

export function searchYouTubeOnAndroidNative(query: string): Promise<{
  tracks: YouTubeTrack[];
  searchUrl: string;
}> {
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const b = getNativeBridge();
  if (!b || typeof b.searchYouTubeAsync !== "function") {
    return Promise.resolve({ tracks: [], searchUrl });
  }

  const win = window as unknown as {
    __mayraNativeAsyncResult?: (reqId: string, json: string) => void;
  };
  if (!win.__mayraNativeAsyncResult) {
    win.__mayraNativeAsyncResult = (reqId: string, json: string) => {
      const cb = pendingNativeAsync.get(reqId);
      if (cb) {
        pendingNativeAsync.delete(reqId);
        cb(json);
      }
    };
  }

  return new Promise((resolve) => {
    const reqId = `yt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const timer = window.setTimeout(() => {
      pendingNativeAsync.delete(reqId);
      resolve({ tracks: [], searchUrl });
    }, 6500);

    pendingNativeAsync.set(reqId, (jsonStr) => {
      window.clearTimeout(timer);
      try {
        const parsed = JSON.parse(jsonStr) as {
          tracks?: YouTubeTrack[];
          searchUrl?: string;
        };
        resolve({
          tracks: Array.isArray(parsed.tracks) ? parsed.tracks : [],
          searchUrl: parsed.searchUrl || searchUrl,
        });
      } catch {
        resolve({ tracks: [], searchUrl });
      }
    });

    try {
      b.searchYouTubeAsync?.(reqId, query);
    } catch {
      window.clearTimeout(timer);
      pendingNativeAsync.delete(reqId);
      resolve({ tracks: [], searchUrl });
    }
  });
}

