/** Isolated types & privacy-first defaults for MAYRA Visual Desktop Intelligence. */

export type VisualFeatureKey =
  | "visual_cursor"
  | "screen_overlay"
  | "screen_vision"
  | "ocr"
  | "visual_explanation"
  | "pc_automation"
  | "wake_word"
  | "mini_hud"
  | "cursor_animation"
  | "screen_privacy_mode";

export type VisualFeatureFlags = Record<VisualFeatureKey, boolean>;

export const VISUAL_SETTINGS_STORAGE_KEY = "mayra.visual_intelligence.settings.v1";

/** Privacy-first defaults: Vision, OCR, Automation & Wake Word are strictly OFF by default. */
export const DEFAULT_VISUAL_SETTINGS: VisualFeatureFlags = {
  visual_cursor: false,
  screen_overlay: false,
  screen_vision: false,
  ocr: false,
  visual_explanation: true,
  pc_automation: false,
  wake_word: false,
  mini_hud: false,
  cursor_animation: true,
  screen_privacy_mode: true,
};

export interface VisualFeatureMeta {
  key: VisualFeatureKey;
  label: string;
  description: string;
  permissionNote: string;
  requiresLocalHelper?: boolean;
  privacySensitive?: boolean;
}

export const VISUAL_FEATURE_CATALOG: VisualFeatureMeta[] = [
  {
    key: "visual_cursor",
    label: "Visual AI Cursor",
    description: "Independent animated AI pointer that highlights elements without moving your mouse.",
    permissionNote: "Overlay display only (does not take mouse control)",
  },
  {
    key: "screen_overlay",
    label: "Screen Overlay",
    description: "Transparent click-through highlight layer for rectangles, arrows, circles, and labels.",
    permissionNote: "Requires local PyQt6 helper for OS-wide overlay; works in-app immediately",
    requiresLocalHelper: true,
  },
  {
    key: "screen_vision",
    label: "Screen Vision",
    description: "Reads active window structure and visible UI context only when explicitly enabled.",
    permissionNote: "Screen capture permission required (OFF by default)",
    requiresLocalHelper: true,
    privacySensitive: true,
  },
  {
    key: "ocr",
    label: "OCR Text Reading",
    description: "Extracts visible on-screen text locally via Tesseract with confidence filtering.",
    permissionNote: "Requires local Tesseract + Screen Vision enabled",
    requiresLocalHelper: true,
    privacySensitive: true,
  },
  {
    key: "visual_explanation",
    label: "Visual Explanation Cards",
    description: "Displays floating summary cards with facts, specs, comparisons, and source links.",
    permissionNote: "In-app rendering; no external uploads",
  },
  {
    key: "pc_automation",
    label: "PC Automation",
    description: "Executes safe voice commands (apps, scrolling, windows, media) with confirmation gates.",
    permissionNote: "Accessibility / input permission required (OFF by default)",
    requiresLocalHelper: true,
    privacySensitive: true,
  },
  {
    key: "wake_word",
    label: "Wake Word",
    description: "Optional hands-free activation ('Hey Mayra') reusing the existing microphone hub.",
    permissionNote: "Microphone permission required (OFF by default)",
    requiresLocalHelper: true,
    privacySensitive: true,
  },
  {
    key: "mini_hud",
    label: "Mini HUD",
    description: "Compact floating system status HUD toggled anytime with Ctrl + Alt + H.",
    permissionNote: "Shows honest 'Unavailable' for sensors not exposed by the browser/helper",
  },
  {
    key: "cursor_animation",
    label: "Cursor Animation",
    description: "Enables smooth curved easing, soft glow ring, and short motion trail for the AI cursor.",
    permissionNote: "Lightweight GPU-composited transforms",
  },
  {
    key: "screen_privacy_mode",
    label: "Screen Privacy Mode",
    description: "Blocks any automatic screenshot upload to external providers and clears temp captures.",
    permissionNote: "Recommended ON — enforces local-only inspection",
  },
];

export interface CursorState {
  visible: boolean;
  x: number;
  y: number;
  label: string;
  glowColor?: string;
}

export interface OverlayShape {
  kind: "rect" | "circle" | "arrow";
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  cx?: number;
  cy?: number;
  radius?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  label?: string;
  color?: string;
}

export interface ExplanationCardData {
  id: string;
  title: string;
  summary: string;
  facts?: string[];
  specs?: Array<{ label: string; value: string }>;
  comparison?: Array<{ name: string; value: string }>;
  sources?: Array<{ label: string; url: string }>;
}

export interface HonestSystemMetrics {
  cpuPercent: number | "Unavailable";
  ramPercent: number | "Unavailable";
  diskPercent: number | "Unavailable";
  diskFreeGb: number | "Unavailable";
  gpuPercent: number | "Unavailable";
  gpuTempC: number | "Unavailable";
  cpuTempC: number | "Unavailable";
  networkStatus: string;
  helperConnected: boolean;
  displaySession: string;
}

export interface ParsedVoiceIntent {
  intent: string;
  action: string;
  target: string;
  confidence: number;
  safety: "allow" | "confirm" | "blocked";
  reason?: string;
}
