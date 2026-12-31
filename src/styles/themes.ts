import {
  CustomColorPreset,
  DashboardWidgetConfig,
  HackerAccentId,
  StudioConfig,
  ThemeId,
} from "../types/mayra";

export interface ThemePalette {
  bgCanvas: string;
  bgPanel: string;
  bgCard: string;
  bgInput: string;
  borderColor: string;
  hoverColor: string;
  textPrimary: string;
  textMuted: string;
  accentPrimary: string;
  accentSecondary: string;
  accentSoft: string;
  heroOverlay: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  badgeColor: string;
  defaultCover: string;
  dark: ThemePalette;
  light: ThemePalette;
}

export const COVER_GALLERY = [
  {
    id: "obsidian-sanctuary",
    label: "Midnight Rain Command Sanctuary",
    url: "/images/hero_sanctuary_banner.jpg",
  },
  {
    id: "obsidian-gold",
    label: "Obsidian Champagne Gold",
    url: "linear-gradient(135deg, #09090c 0%, #181612 55%, #2b2313 100%)",
  },
  {
    id: "moonlit-torii",
    label: "Moonlit Torii Lakeside",
    url: "/src/assets/images/hero_moonlit_torii_1795274032291.jpg",
  },
  {
    id: "developer-grid",
    label: "GitHub Carbon Matrix",
    url: "linear-gradient(135deg, #0d1117 0%, #161b22 48%, #0f2942 100%)",
  },
  {
    id: "hacker-terminal",
    label: "Cyber Operations Grid",
    url: "linear-gradient(135deg, #070b0d 0%, #170a12 52%, #051d14 100%)",
  },
  {
    id: "enterprise-slate",
    label: "Architectural Silver Horizon",
    url: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #334155 100%)",
  },
];

export const DEFAULT_COLOR_PRESETS: CustomColorPreset[] = [
  {
    id: "obsidian-gold",
    name: "Obsidian Gold",
    bg: "#09090C",
    card: "#141419",
    text: "#FAF6EB",
    muted: "#B6AA8E",
    accent: "#D4AF37",
    accent2: "#F3E5AB",
    border: "rgba(212, 175, 55, 0.28)",
  },
  {
    id: "royal-amber",
    name: "Noir Amber",
    bg: "#070709",
    card: "#121110",
    text: "#FDF8EC",
    muted: "#A89B7C",
    accent: "#F59E0B",
    accent2: "#FDE68A",
    border: "rgba(245, 158, 11, 0.28)",
  },
  {
    id: "cyber-matrix",
    name: "Cyber Matrix",
    bg: "#07090C",
    card: "#10151C",
    text: "#E6FFF2",
    muted: "#8FA89B",
    accent: "#FF3B5C",
    accent2: "#00E676",
    border: "rgba(0, 230, 118, 0.28)",
  },
  {
    id: "sakura-dusk",
    name: "Sakura Dusk",
    bg: "#14081D",
    card: "#241236",
    text: "#FFF1F7",
    muted: "#D8B4CC",
    accent: "#F472B6",
    accent2: "#C084FC",
    border: "rgba(244, 114, 182, 0.32)",
  },
];

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  {
    id: "w-hero",
    kind: "hero",
    title: "Command Hero Banner",
    subtitle: "Greeting, quick actions, and live KPI strip",
    visible: true,
    order: 0,
    colSpan: 4,
    heightPx: 290,
    minHeightPx: 220,
    maxHeightPx: 540,
  },
  {
    id: "w-sections-hub",
    kind: "sections_hub",
    title: "10-Section Command Deck",
    subtitle: "Direct launchpad to every MAYRA AI module",
    visible: true,
    order: 1,
    colSpan: 4,
    heightPx: 260,
    minHeightPx: 180,
    maxHeightPx: 520,
  },
  {
    id: "w-myday",
    kind: "my_day",
    title: "My Day & Routines",
    subtitle: "Today's tasks, reminders & completion streak",
    targetPage: "myday",
    iconKey: "CalendarCheck",
    visible: true,
    order: 3,
    colSpan: 2,
    heightPx: 270,
    minHeightPx: 160,
    maxHeightPx: 460,
  },
  {
    id: "w-goals",
    kind: "goals_snapshot",
    title: "Goals & Roadmap",
    subtitle: "Career & personal milestone progress",
    targetPage: "goals",
    iconKey: "Target",
    visible: true,
    order: 3,
    colSpan: 2,
    heightPx: 230,
    minHeightPx: 160,
    maxHeightPx: 460,
  },
  {
    id: "w-pomodoro",
    kind: "pomodoro_mini",
    title: "Productivity & Focus",
    subtitle: "Focus timer, quick notes & agenda",
    targetPage: "productivity",
    iconKey: "Timer",
    visible: true,
    order: 4,
    colSpan: 2,
    heightPx: 210,
    minHeightPx: 150,
    maxHeightPx: 420,
  },
  {
    id: "w-linux",
    kind: "linux_telemetry",
    title: "Linux Desktop Center",
    subtitle: "CPU, RAM, disk, audio & system control",
    targetPage: "linux",
    iconKey: "Terminal",
    visible: true,
    order: 5,
    colSpan: 2,
    heightPx: 210,
    minHeightPx: 150,
    maxHeightPx: 420,
  },
  {
    id: "w-learning",
    kind: "learning_progress",
    title: "Learning Center",
    subtitle: "Cybersecurity, Python, Japanese & B.Com",
    targetPage: "learning",
    iconKey: "GraduationCap",
    visible: true,
    order: 6,
    colSpan: 2,
    heightPx: 210,
    minHeightPx: 150,
    maxHeightPx: 420,
  },
  {
    id: "w-quick",
    kind: "quick_actions",
    title: "Personal Command Center",
    subtitle: "Apps, chat, memory, automation & files",
    targetPage: "commands",
    iconKey: "Zap",
    visible: true,
    order: 7,
    colSpan: 2,
    heightPx: 210,
    minHeightPx: 150,
    maxHeightPx: 420,
  },
];

export const THEME_DEFINITIONS: Record<ThemeId, ThemeDefinition> = {
  "obsidian-luxe": {
    id: "obsidian-luxe",
    name: "Obsidian Cyan",
    subtitle: "Fast high-contrast carbon slate & electric cyan",
    badgeColor: "#38BDF8",
    defaultCover: "linear-gradient(135deg, #070b12 0%, #0d1624 55%, #0c2336 100%)",
    dark: {
      bgCanvas: "#080C12",
      bgPanel: "rgba(13, 19, 28, 0.98)",
      bgCard: "#101722",
      bgInput: "#0B1018",
      borderColor: "rgba(56, 189, 248, 0.22)",
      hoverColor: "rgba(56, 189, 248, 0.10)",
      textPrimary: "#F1F5F9",
      textMuted: "#94A3B8",
      accentPrimary: "#38BDF8",
      accentSecondary: "#818CF8",
      accentSoft: "rgba(56, 189, 248, 0.14)",
      heroOverlay:
        "linear-gradient(90deg, rgba(8,12,18,0.94) 0%, rgba(8,12,18,0.70) 60%, rgba(8,12,18,0.22) 100%)",
    },
    light: {
      bgCanvas: "#F8FAFC",
      bgPanel: "rgba(255, 255, 255, 0.98)",
      bgCard: "#FFFFFF",
      bgInput: "#F1F5F9",
      borderColor: "#CBD5E1",
      hoverColor: "rgba(2, 132, 199, 0.08)",
      textPrimary: "#0F172A",
      textMuted: "#475569",
      accentPrimary: "#0284C7",
      accentSecondary: "#4F46E5",
      accentSoft: "rgba(2, 132, 199, 0.12)",
      heroOverlay:
        "linear-gradient(90deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.58) 60%, rgba(15,23,42,0.2) 100%)",
    },
  },
  "dark-dev": {
    id: "dark-dev",
    name: "Dark Developer",
    subtitle: "GitHub-inspired charcoal workspace",
    badgeColor: "#2F81F7",
    defaultCover: "/images/hero_sanctuary_banner.jpg",
    dark: {
      bgCanvas: "#0D1117",
      bgPanel: "rgba(22, 27, 34, 0.94)",
      bgCard: "#161B22",
      bgInput: "#0D1117",
      borderColor: "#30363D",
      hoverColor: "rgba(47, 129, 247, 0.14)",
      textPrimary: "#F0F6FC",
      textMuted: "#8B949E",
      accentPrimary: "#2F81F7",
      accentSecondary: "#3FB950",
      accentSoft: "rgba(47, 129, 247, 0.16)",
      heroOverlay:
        "linear-gradient(90deg, rgba(13,17,23,0.94) 0%, rgba(13,17,23,0.72) 55%, rgba(13,17,23,0.28) 100%)",
    },
    light: {
      bgCanvas: "#F6F8FA",
      bgPanel: "rgba(255, 255, 255, 0.96)",
      bgCard: "#FFFFFF",
      bgInput: "#F6F8FA",
      borderColor: "#D0D7DE",
      hoverColor: "rgba(9, 105, 218, 0.08)",
      textPrimary: "#1F2328",
      textMuted: "#656D76",
      accentPrimary: "#0969DA",
      accentSecondary: "#1A7F37",
      accentSoft: "rgba(9, 105, 218, 0.12)",
      heroOverlay:
        "linear-gradient(90deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.58) 58%, rgba(15,23,42,0.18) 100%)",
    },
  },
  "ethical-hacker": {
    id: "ethical-hacker",
    name: "Ethical Hacker",
    subtitle: "Red+Green or Blue+Red cyber console",
    badgeColor: "#00E676",
    defaultCover: "linear-gradient(135deg, #070b0d 0%, #170a12 52%, #051d14 100%)",
    dark: {
      bgCanvas: "#07090C",
      bgPanel: "rgba(12, 16, 21, 0.94)",
      bgCard: "#10151C",
      bgInput: "#080B0F",
      borderColor: "rgba(0, 230, 118, 0.28)",
      hoverColor: "rgba(0, 230, 118, 0.12)",
      textPrimary: "#E6FFF2",
      textMuted: "#8FA89B",
      accentPrimary: "#FF3B5C",
      accentSecondary: "#00E676",
      accentSoft: "rgba(0, 230, 118, 0.14)",
      heroOverlay:
        "linear-gradient(90deg, rgba(7,9,12,0.94) 0%, rgba(7,9,12,0.72) 60%, rgba(7,9,12,0.25) 100%)",
    },
    light: {
      bgCanvas: "#F2F5F7",
      bgPanel: "rgba(255, 255, 255, 0.96)",
      bgCard: "#FFFFFF",
      bgInput: "#EDF2F5",
      borderColor: "#CBD5E1",
      hoverColor: "rgba(220, 38, 38, 0.08)",
      textPrimary: "#0F172A",
      textMuted: "#475569",
      accentPrimary: "#DC2626",
      accentSecondary: "#059669",
      accentSoft: "rgba(220, 38, 38, 0.12)",
      heroOverlay:
        "linear-gradient(90deg, rgba(7,9,12,0.9) 0%, rgba(7,9,12,0.6) 60%, rgba(7,9,12,0.2) 100%)",
    },
  },
  sakura: {
    id: "sakura",
    name: "Sakura",
    subtitle: "Japanese cherry blossom aesthetic",
    badgeColor: "#F472B6",
    defaultCover: "/images/hero_sanctuary_banner.jpg",
    dark: {
      bgCanvas: "#14081D",
      bgPanel: "rgba(28, 13, 41, 0.92)",
      bgCard: "rgba(40, 19, 58, 0.85)",
      bgInput: "#12071B",
      borderColor: "rgba(244, 114, 182, 0.32)",
      hoverColor: "rgba(244, 114, 182, 0.14)",
      textPrimary: "#FFF1F7",
      textMuted: "#D8B4CC",
      accentPrimary: "#F472B6",
      accentSecondary: "#C084FC",
      accentSoft: "rgba(244, 114, 182, 0.18)",
      heroOverlay:
        "linear-gradient(90deg, rgba(20,8,29,0.92) 0%, rgba(20,8,29,0.68) 55%, rgba(20,8,29,0.18) 100%)",
    },
    light: {
      bgCanvas: "#FFF5F8",
      bgPanel: "rgba(255, 255, 255, 0.95)",
      bgCard: "#FFFFFF",
      bgInput: "#FFF0F5",
      borderColor: "#FBCFE8",
      hoverColor: "rgba(219, 39, 119, 0.08)",
      textPrimary: "#3B0D26",
      textMuted: "#834866",
      accentPrimary: "#DB2777",
      accentSecondary: "#9333EA",
      accentSoft: "rgba(219, 39, 119, 0.12)",
      heroOverlay:
        "linear-gradient(90deg, rgba(35,10,36,0.88) 0%, rgba(35,10,36,0.55) 58%, rgba(35,10,36,0.15) 100%)",
    },
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    subtitle: "Silver, slate & executive clarity",
    badgeColor: "#3B82F6",
    defaultCover: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #334155 100%)",
    dark: {
      bgCanvas: "#0F172A",
      bgPanel: "rgba(22, 32, 50, 0.95)",
      bgCard: "#1E293B",
      bgInput: "#0F172A",
      borderColor: "#334155",
      hoverColor: "rgba(56, 189, 248, 0.14)",
      textPrimary: "#F8FAFC",
      textMuted: "#94A3B8",
      accentPrimary: "#38BDF8",
      accentSecondary: "#64748B",
      accentSoft: "rgba(56, 189, 248, 0.14)",
      heroOverlay:
        "linear-gradient(90deg, rgba(15,23,42,0.94) 0%, rgba(15,23,42,0.72) 60%, rgba(15,23,42,0.3) 100%)",
    },
    light: {
      bgCanvas: "#F1F5F9",
      bgPanel: "rgba(255, 255, 255, 0.97)",
      bgCard: "#FFFFFF",
      bgInput: "#F8FAFC",
      borderColor: "#CBD5E1",
      hoverColor: "rgba(29, 78, 216, 0.08)",
      textPrimary: "#0F172A",
      textMuted: "#475569",
      accentPrimary: "#1D4ED8",
      accentSecondary: "#475569",
      accentSoft: "rgba(29, 78, 216, 0.1)",
      heroOverlay:
        "linear-gradient(90deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.6) 60%, rgba(15,23,42,0.2) 100%)",
    },
  },
  haunted: {
    id: "haunted",
    name: "Cinematic Obsidian",
    subtitle: "Refined midnight obsidian atmosphere with restrained deep crimson accents",
    badgeColor: "#9F1239",
    defaultCover: "/images/hunter_cinema_backdrop.jpg",
    dark: {
      bgCanvas: "#07080A",
      bgPanel: "rgba(13, 15, 19, 0.94)",
      bgCard: "#101318",
      bgInput: "#0B0D11",
      borderColor: "rgba(255, 255, 255, 0.08)",
      hoverColor: "rgba(255, 255, 255, 0.05)",
      textPrimary: "#ECEBE9",
      textMuted: "#94A3B8",
      accentPrimary: "#9F1239",
      accentSecondary: "#64748B",
      accentSoft: "rgba(159, 18, 57, 0.16)",
      heroOverlay:
        "linear-gradient(90deg, rgba(7,8,10,0.94) 0%, rgba(11,13,17,0.72) 52%, rgba(7,8,10,0.22) 100%)",
    },
    light: {
      bgCanvas: "#020508",
      bgPanel: "rgba(6, 14, 18, 0.97)",
      bgCard: "#091318",
      bgInput: "#040B0F",
      borderColor: "rgba(0, 240, 210, 0.38)",
      hoverColor: "rgba(0, 240, 210, 0.14)",
      textPrimary: "#EBF9FA",
      textMuted: "#95C2C7",
      accentPrimary: "#FF1E42",
      accentSecondary: "#00F0D2",
      accentSoft: "rgba(255, 30, 66, 0.22)",
      heroOverlay:
        "linear-gradient(90deg, rgba(2,5,8,0.95) 0%, rgba(4,12,16,0.68) 48%, rgba(2,5,8,0.16) 100%)",
    },
  },
};

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  theme: "obsidian-luxe",
  isLight: false,
  hackerAccent: "red-green",
  customAccent: "",
  customGradientEnd: "",
  customBgColor: "",
  customCardColor: "",
  customTextColor: "",
  customMutedColor: "",
  customBorderColor: "",
  customHoverColor: "",
  shadowIntensity: 35,
  customColorPresets: DEFAULT_COLOR_PRESETS,
  backgroundImage: "",
  bgOpacity: 0.22,
  coverImage: "/images/hero_sanctuary_banner.jpg",
  borderWidth: 1,
  borderRadius: "rounded",
  radiusPx: 14,
  shadowDepth: "subtle",
  fontFamily: "Plus Jakarta Sans",
  fontScale: "normal",
  fontSizePx: 14,
  fontWeight: 500,
  textAlign: "left",
  headingScale: 1,
  lineHeight: 1.5,
  density: "balanced",
  cardOpacity: 1,
  cardPaddingPx: 16,
  cardMarginPx: 0,
  gridColumns: 4,
  gridGapPx: 14,
  animationsEnabled: true,
  bubbleStyle: "card",
  orbStyle: "pulse",
  orbSizePx: 64,
  compactMode: false,
  sidebarWidthPx: 256,
  headerHeightPx: 52,
  headerStyle: "glass",
  buttonSize: "md",
  buttonStyle: "gradient",
  inputStyle: "default",
  composerPaddingPx: 8,
  separatorStyle: "hairline",
  navLabelOverrides: {},
  navIconOverrides: {},
  heroHeightPx: 290,
  heroWidthPct: 100,
  heroImageMode: "full",
  heroImageFit: "cover",
  heroImagePos: "center",
  heroImageZoom: 100,
  heroImagePanX: 50,
  heroImagePanY: 50,
  heroImageOpacity: 1,
  heroOverlayOpacity: 0.72,
  heroTextSize: "lg",
  widgets: DEFAULT_DASHBOARD_WIDGETS,
  savedLayouts: [],
};

export function resolveActivePalette(studio: StudioConfig): ThemePalette {
  const def = THEME_DEFINITIONS[studio.theme] || THEME_DEFINITIONS["obsidian-luxe"];
  const base = studio.isLight ? { ...def.light } : { ...def.dark };

  if (studio.theme === "ethical-hacker") {
    const pair: Record<HackerAccentId, [string, string, string]> = studio.isLight
      ? {
          "red-green": ["#DC2626", "#059669", "rgba(220, 38, 38, 0.12)"],
          "blue-red": ["#0284C7", "#DC2626", "rgba(2, 132, 199, 0.12)"],
        }
      : {
          "red-green": ["#FF3B5C", "#00E676", "rgba(0, 230, 118, 0.16)"],
          "blue-red": ["#38BDF8", "#FF3B5C", "rgba(56, 189, 248, 0.16)"],
        };
    const [p1, p2, soft] = pair[studio.hackerAccent || "red-green"];
    base.accentPrimary = p1;
    base.accentSecondary = p2;
    base.accentSoft = soft;
    if (!studio.isLight) {
      base.borderColor =
        studio.hackerAccent === "blue-red"
          ? "rgba(56, 189, 248, 0.3)"
          : "rgba(0, 230, 118, 0.28)";
    }
  }

  if (studio.customBgColor) {
    base.bgCanvas = studio.customBgColor;
    base.bgInput = studio.customBgColor;
  }
  if (studio.customCardColor) {
    base.bgCard = studio.customCardColor;
    base.bgPanel = studio.customCardColor;
  }
  if (studio.customTextColor) base.textPrimary = studio.customTextColor;
  if (studio.customMutedColor) base.textMuted = studio.customMutedColor;
  if (studio.customBorderColor) base.borderColor = studio.customBorderColor;
  if (studio.customHoverColor) base.hoverColor = studio.customHoverColor;
  if (studio.customAccent) {
    base.accentPrimary = studio.customAccent;
    base.accentSoft = `${studio.customAccent}26`;
  }
  if (studio.customGradientEnd) {
    base.accentSecondary = studio.customGradientEnd;
  }

  return base;
}

export function applyThemeTokens(studio: StudioConfig): ThemePalette {
  const palette = resolveActivePalette(studio);
  const root = document.documentElement;

  root.classList.toggle("dark", !studio.isLight || studio.theme === "haunted");
  root.classList.toggle("haunted-mode", studio.theme === "haunted");
  root.style.setProperty("--m-bg", palette.bgCanvas);
  root.style.setProperty("--m-panel", palette.bgPanel);
  root.style.setProperty("--m-card", palette.bgCard);
  root.style.setProperty("--m-input", palette.bgInput);
  root.style.setProperty("--m-border", palette.borderColor);
  root.style.setProperty("--m-hover", palette.hoverColor);
  root.style.setProperty("--m-text", palette.textPrimary);
  root.style.setProperty("--m-muted", palette.textMuted);
  root.style.setProperty("--m-accent", palette.accentPrimary);
  root.style.setProperty("--m-accent-2", palette.accentSecondary);
  root.style.setProperty("--m-accent-soft", palette.accentSoft);
  root.style.setProperty("--m-hero-overlay", palette.heroOverlay);

  const radiusVal =
    typeof studio.radiusPx === "number" && Number.isFinite(studio.radiusPx)
      ? `${studio.radiusPx}px`
      : studio.borderRadius === "sharp"
        ? "0.5rem"
        : studio.borderRadius === "soft"
          ? "1.35rem"
          : "0.95rem";

  const shadowPct =
    typeof studio.shadowIntensity === "number"
      ? Math.max(0, Math.min(100, studio.shadowIntensity)) / 100
      : studio.shadowDepth === "none"
        ? 0
        : studio.shadowDepth === "elevated"
          ? 0.65
          : 0.35;
  const shadowVal =
    shadowPct <= 0.02
      ? "none"
      : `0 ${Math.round(8 + shadowPct * 18)}px ${Math.round(18 + shadowPct * 34)}px -12px rgba(0, 0, 0, ${(0.18 + shadowPct * 0.45).toFixed(2)})`;

  root.style.setProperty("--m-radius", radiusVal);
  root.style.setProperty("--m-border-w", `${studio.borderWidth || 1}px`);
  root.style.setProperty("--m-shadow", shadowVal);
  root.style.setProperty("--m-font", `'${studio.fontFamily || "Plus Jakarta Sans"}', system-ui, sans-serif`);

  const fontSize =
    typeof studio.fontSizePx === "number" && Number.isFinite(studio.fontSizePx)
      ? `${studio.fontSizePx}px`
      : studio.fontScale === "compact"
        ? "13px"
        : studio.fontScale === "large"
          ? "15.5px"
          : "14px";
  root.style.setProperty("--m-font-size", fontSize);
  root.style.setProperty("--m-font-weight", String(studio.fontWeight || 500));
  root.style.setProperty("--m-line-height", String(studio.lineHeight || 1.5));
  root.style.setProperty("--m-heading-scale", String(studio.headingScale || 1));
  root.style.setProperty("--m-text-align", studio.textAlign || "left");

  root.style.setProperty("--m-card-opacity", String(studio.cardOpacity ?? 1));
  root.style.setProperty("--m-card-pad", `${studio.cardPaddingPx ?? 16}px`);
  root.style.setProperty("--m-card-margin", `${studio.cardMarginPx ?? 0}px`);

  const btnSize = studio.buttonSize || "md";
  root.style.setProperty("--m-btn-pad-y", btnSize === "sm" ? "0.35rem" : btnSize === "lg" ? "0.65rem" : "0.5rem");
  root.style.setProperty("--m-btn-pad-x", btnSize === "sm" ? "0.75rem" : btnSize === "lg" ? "1.35rem" : "1rem");
  root.style.setProperty("--m-btn-font", btnSize === "sm" ? "11px" : btnSize === "lg" ? "13.5px" : "12px");
  root.style.setProperty("--m-composer-pad", `${studio.composerPaddingPx ?? 8}px`);

  const btnStyle = studio.buttonStyle || "gradient";
  if (btnStyle === "solid") {
    root.style.setProperty("--m-btn-bg", palette.accentPrimary);
    root.style.setProperty("--m-btn-text", "#0a0a0d");
    root.style.setProperty("--m-btn-border", "transparent");
  } else if (btnStyle === "outline") {
    root.style.setProperty("--m-btn-bg", "transparent");
    root.style.setProperty("--m-btn-text", palette.accentPrimary);
    root.style.setProperty("--m-btn-border", palette.accentPrimary);
  } else if (btnStyle === "glass") {
    root.style.setProperty("--m-btn-bg", palette.accentSoft);
    root.style.setProperty("--m-btn-text", palette.textPrimary);
    root.style.setProperty("--m-btn-border", palette.borderColor);
  } else {
    root.style.setProperty("--m-btn-bg", `linear-gradient(135deg, ${palette.accentPrimary}, ${palette.accentSecondary})`);
    root.style.setProperty("--m-btn-text", studio.theme === "obsidian-luxe" && !studio.isLight ? "#09090C" : "#ffffff");
    root.style.setProperty("--m-btn-border", "transparent");
  }

  root.style.setProperty(
    "--m-sep-style",
    studio.separatorStyle === "dashed"
      ? "dashed"
      : studio.separatorStyle === "none"
        ? "none"
        : "solid"
  );

  return palette;
}
