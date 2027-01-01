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
  /** Multi-layer atmospheric background (radial light pools + base tone) */
  canvasBackground?: string;
  /** Backdrop blur radius applied to frosted panels/cards */
  surfaceBlur?: string;
  /** Subtle top-edge specular highlight for glass realism */
  cardHighlight?: string;
  /** Subtle film grain overlay opacity (0..0.06) */
  grainOpacity?: number;
  /** Optional editorial display font stack for headings */
  displayFont?: string;
  /** Primary button surface, text, border & restrained shadow */
  btnBg?: string;
  btnText?: string;
  btnBorder?: string;
  btnShadow?: string;
  /** Ambient lighting tint (subtle moving glow orb) */
  ambientGlow?: string;
  /** Card shadow tuned for light vs dark realism */
  cardShadow?: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  badgeColor: string;
  defaultCover: string;
  /** Design group for the Settings Theme Switcher */
  group?: "featured" | "classic";
  /** Optional mood label e.g. "Dark Glass", "Editorial Light" */
  mood?: string;
  /** Optional default mode when user switches to this theme for the first time */
  preferredMode?: "dark" | "light";
  /** Optional reference preview image from user attachments */
  previewImage?: string;
  /** Optional reference attribution label */
  inspirationLabel?: string;
  dark: ThemePalette;
  light: ThemePalette;
}

export const ALL_THEME_IDS: ThemeId[] = [
  "velvet-sphere",
  "aurora-glass",
  "ivory-editorial",
  "midnight-obsidian",
  "oceanic-studio",
  "noola-sanctuary",
  "serenya-botanical",
  "obsidian-luxe",
  "studio-dusk",
  "dark-dev",
  "enterprise",
  "sakura",
  "ethical-hacker",
  "haunted",
];

export const FEATURED_THEME_IDS: ThemeId[] = [
  "velvet-sphere",
  "aurora-glass",
  "ivory-editorial",
  "midnight-obsidian",
  "oceanic-studio",
  "noola-sanctuary",
  "serenya-botanical",
];

export const CLASSIC_THEME_IDS: ThemeId[] = [
  "obsidian-luxe",
  "studio-dusk",
  "dark-dev",
  "enterprise",
  "sakura",
  "ethical-hacker",
  "haunted",
];

export const COVER_GALLERY = [
  {
    id: "velvet-cosmic-sphere",
    label: "Velvet Cosmic Sphere",
    url: "/src/assets/images/mayra_cosmic_sphere_1798810811668.jpg",
  },
  {
    id: "botnest-mist-ridge",
    label: "Misty Alpine Ridge",
    url: "/src/assets/images/mayra_botnest_mist_1798810812195.jpg",
  },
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
  "velvet-sphere": {
    id: "velvet-sphere",
    name: "Velvet Sphere",
    subtitle: "Obsidian plum canvas, luminous rose-violet horizon, ivory ink & satin controls",
    badgeColor: "#EC4899",
    group: "featured",
    mood: "Signature Flagship",
    preferredMode: "dark",
    previewImage: "/src/assets/images/mayra_cosmic_sphere_1798810811668.jpg",
    inspirationLabel: "Assessor · Stardog · BotNest fusion",
    defaultCover: "/src/assets/images/mayra_cosmic_sphere_1798810811668.jpg",
    dark: {
      bgCanvas: "#07050B",
      bgPanel: "rgba(15, 11, 21, 0.78)",
      bgCard: "rgba(21, 16, 29, 0.70)",
      bgInput: "rgba(11, 8, 16, 0.88)",
      borderColor: "rgba(255, 255, 255, 0.095)",
      hoverColor: "rgba(236, 72, 153, 0.10)",
      textPrimary: "#F8F6FA",
      textMuted: "#9F96AA",
      accentPrimary: "#EC4899",
      accentSecondary: "#A855F7",
      accentSoft: "rgba(236, 72, 153, 0.14)",
      heroOverlay:
        "linear-gradient(180deg, rgba(7,5,11,0.34) 0%, rgba(7,5,11,0.58) 60%, rgba(7,5,11,0.92) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 68% 54% at 50% 6%, rgba(168, 85, 247, 0.18), transparent 62%), radial-gradient(ellipse 52% 42% at 88% 82%, rgba(236, 72, 153, 0.11), transparent 65%), radial-gradient(ellipse 46% 38% at 10% 88%, rgba(56, 189, 248, 0.07), transparent 65%), #07050B",
      surfaceBlur: "22px",
      cardHighlight: "rgba(255, 255, 255, 0.11)",
      grainOpacity: 0.028,
      displayFont: "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
      btnBg: "linear-gradient(135deg, #EC4899 0%, #C026D3 58%, #7C3AED 100%)",
      btnText: "#FFFFFF",
      btnBorder: "rgba(255, 255, 255, 0.24)",
      btnShadow: "0 10px 26px -10px rgba(236, 72, 153, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
      ambientGlow: "rgba(192, 38, 211, 0.14)",
      cardShadow: "0 20px 52px -28px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
    },
    light: {
      bgCanvas: "#F3F4F8",
      bgPanel: "rgba(255, 255, 255, 0.86)",
      bgCard: "rgba(255, 255, 255, 0.94)",
      bgInput: "#FFFFFF",
      borderColor: "rgba(15, 13, 22, 0.09)",
      hoverColor: "rgba(219, 39, 119, 0.06)",
      textPrimary: "#110E17",
      textMuted: "#5E586B",
      accentPrimary: "#DB2777",
      accentSecondary: "#7C3AED",
      accentSoft: "rgba(219, 39, 119, 0.09)",
      heroOverlay:
        "linear-gradient(180deg, rgba(12,9,18,0.44) 0%, rgba(12,9,18,0.68) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 62% 48% at 18% 8%, rgba(196, 181, 253, 0.34), transparent 62%), radial-gradient(ellipse 56% 48% at 86% 18%, rgba(251, 207, 232, 0.36), transparent 62%), radial-gradient(ellipse 60% 48% at 50% 96%, rgba(186, 230, 253, 0.28), transparent 64%), #F3F4F8",
      surfaceBlur: "20px",
      cardHighlight: "rgba(255, 255, 255, 0.96)",
      grainOpacity: 0.015,
      displayFont: "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
      btnBg: "#110E17",
      btnText: "#FAF9FC",
      btnBorder: "rgba(255, 255, 255, 0.14)",
      btnShadow: "0 10px 24px -12px rgba(17, 14, 23, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
      ambientGlow: "rgba(168, 85, 247, 0.10)",
      cardShadow: "0 14px 36px -22px rgba(17, 14, 23, 0.16), inset 0 1px 0 rgba(255, 255, 255, 1)",
    },
  },
  "aurora-glass": {
    id: "aurora-glass",
    name: "Aurora Glass",
    subtitle: "Frosted slate-blue studio glass, cool cyan light & precision hairlines",
    badgeColor: "#87B0E6",
    group: "featured",
    mood: "Studio Dark Glass",
    preferredMode: "dark",
    previewImage: "/assets/aistudio/Screenshot_2026-12-31_21_07_42_e87bd216.png",
    inspirationLabel: "Synapse Net aesthetic",
    defaultCover:
      "radial-gradient(ellipse 80% 70% at 25% 15%, rgba(135,176,230,0.22), transparent 60%), linear-gradient(135deg, #0D1117 0%, #151C28 52%, #0F1722 100%)",
    dark: {
      bgCanvas: "#0D1117",
      bgPanel: "rgba(18, 23, 32, 0.72)",
      bgCard: "rgba(24, 31, 44, 0.62)",
      bgInput: "rgba(13, 18, 26, 0.82)",
      borderColor: "rgba(190, 210, 240, 0.14)",
      hoverColor: "rgba(135, 176, 230, 0.11)",
      textPrimary: "#EEF3FA",
      textMuted: "#9BAAC0",
      accentPrimary: "#87B0E6",
      accentSecondary: "#67D2E8",
      accentSoft: "rgba(135, 176, 230, 0.14)",
      heroOverlay:
        "linear-gradient(110deg, rgba(13,17,23,0.92) 0%, rgba(21,28,40,0.68) 58%, rgba(13,17,23,0.28) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 68% 54% at 14% 10%, rgba(116, 162, 224, 0.22), transparent 62%), radial-gradient(ellipse 60% 52% at 86% 18%, rgba(91, 200, 232, 0.16), transparent 60%), radial-gradient(ellipse 70% 55% at 50% 100%, rgba(72, 92, 138, 0.18), transparent 64%), #0D1117",
      surfaceBlur: "20px",
      cardHighlight: "rgba(255, 255, 255, 0.10)",
      grainOpacity: 0.028,
      displayFont: "'Manrope', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "linear-gradient(135deg, #9CC0EE 0%, #6FA8E6 100%)",
      btnText: "#0B111C",
      btnBorder: "rgba(255, 255, 255, 0.28)",
      btnShadow: "0 8px 24px -10px rgba(135, 176, 230, 0.45)",
      ambientGlow: "rgba(116, 172, 240, 0.15)",
      cardShadow: "0 18px 42px -24px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
    },
    light: {
      bgCanvas: "#EAF0F7",
      bgPanel: "rgba(255, 255, 255, 0.76)",
      bgCard: "rgba(255, 255, 255, 0.68)",
      bgInput: "rgba(255, 255, 255, 0.9)",
      borderColor: "rgba(30, 58, 95, 0.12)",
      hoverColor: "rgba(59, 130, 246, 0.08)",
      textPrimary: "#111A29",
      textMuted: "#54657E",
      accentPrimary: "#2F6FB8",
      accentSecondary: "#0EA5C6",
      accentSoft: "rgba(47, 111, 184, 0.10)",
      heroOverlay:
        "linear-gradient(105deg, rgba(15,23,42,0.86) 0%, rgba(30,41,59,0.58) 58%, rgba(15,23,42,0.18) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 65% 50% at 15% 12%, rgba(147, 197, 253, 0.34), transparent 60%), radial-gradient(ellipse 58% 52% at 88% 22%, rgba(165, 243, 252, 0.28), transparent 62%), #EAF0F7",
      surfaceBlur: "20px",
      cardHighlight: "rgba(255, 255, 255, 0.85)",
      grainOpacity: 0.018,
      displayFont: "'Manrope', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#16263D",
      btnText: "#F8FAFC",
      btnBorder: "rgba(255, 255, 255, 0.2)",
      btnShadow: "0 10px 24px -10px rgba(22, 38, 61, 0.42)",
      ambientGlow: "rgba(96, 165, 250, 0.16)",
      cardShadow: "0 14px 36px -20px rgba(15, 35, 65, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
    },
  },
  "ivory-editorial": {
    id: "ivory-editorial",
    name: "Ivory Editorial",
    subtitle: "Warm alabaster stone, crisp white cards, blush aura & charcoal serif",
    badgeColor: "#EC7FA9",
    group: "featured",
    mood: "Editorial Light",
    preferredMode: "light",
    previewImage: "/assets/aistudio/Screenshot_2027-01-01_10_23_01_50328be6.png",
    inspirationLabel: "Halo Lab editorial aesthetic",
    defaultCover:
      "radial-gradient(ellipse 65% 60% at 62% 45%, rgba(236,127,169,0.28), transparent 65%), linear-gradient(135deg, #ECEAE6 0%, #F7F5F2 55%, #F2DFE7 100%)",
    light: {
      bgCanvas: "#EAE8E5",
      bgPanel: "rgba(255, 255, 255, 0.88)",
      bgCard: "rgba(255, 255, 255, 0.94)",
      bgInput: "#F6F4F2",
      borderColor: "rgba(24, 24, 27, 0.08)",
      hoverColor: "rgba(24, 24, 27, 0.04)",
      textPrimary: "#18181B",
      textMuted: "#686461",
      accentPrimary: "#1C191B",
      accentSecondary: "#D95F92",
      accentSoft: "rgba(217, 95, 146, 0.10)",
      heroOverlay:
        "linear-gradient(100deg, rgba(24,24,27,0.82) 0%, rgba(45,30,38,0.52) 56%, rgba(24,24,27,0.12) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 56% 48% at 78% 18%, rgba(242, 174, 200, 0.34), transparent 62%), radial-gradient(ellipse 54% 48% at 18% 84%, rgba(231, 214, 198, 0.42), transparent 64%), #EAE8E5",
      surfaceBlur: "16px",
      cardHighlight: "rgba(255, 255, 255, 0.95)",
      grainOpacity: 0.022,
      displayFont: "'Cormorant Garamond', 'Playfair Display', 'Noto Sans Devanagari', Georgia, serif",
      btnBg: "#1A191C",
      btnText: "#FAF9F7",
      btnBorder: "transparent",
      btnShadow: "0 10px 22px -12px rgba(24, 24, 27, 0.45)",
      ambientGlow: "rgba(236, 127, 169, 0.16)",
      cardShadow: "0 14px 34px -20px rgba(24, 24, 27, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)",
    },
    dark: {
      bgCanvas: "#1C191B",
      bgPanel: "rgba(34, 30, 33, 0.86)",
      bgCard: "rgba(42, 37, 40, 0.86)",
      bgInput: "#161315",
      borderColor: "rgba(245, 238, 234, 0.11)",
      hoverColor: "rgba(245, 238, 234, 0.06)",
      textPrimary: "#F6F1EE",
      textMuted: "#B7ACA8",
      accentPrimary: "#F2DCE4",
      accentSecondary: "#E384AB",
      accentSoft: "rgba(227, 132, 171, 0.14)",
      heroOverlay:
        "linear-gradient(100deg, rgba(24,20,22,0.92) 0%, rgba(42,32,38,0.68) 58%, rgba(24,20,22,0.22) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 58% 48% at 78% 16%, rgba(227, 132, 171, 0.14), transparent 64%), radial-gradient(ellipse 52% 48% at 14% 86%, rgba(196, 176, 158, 0.12), transparent 64%), #1C191B",
      surfaceBlur: "18px",
      cardHighlight: "rgba(255, 245, 240, 0.09)",
      grainOpacity: 0.03,
      displayFont: "'Cormorant Garamond', 'Playfair Display', 'Noto Sans Devanagari', Georgia, serif",
      btnBg: "#F6F1EE",
      btnText: "#1C191B",
      btnBorder: "transparent",
      btnShadow: "0 10px 24px -12px rgba(0, 0, 0, 0.55)",
      ambientGlow: "rgba(227, 132, 171, 0.10)",
      cardShadow: "0 18px 40px -24px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 245, 240, 0.07)",
    },
  },
  "midnight-obsidian": {
    id: "midnight-obsidian",
    name: "Midnight Obsidian",
    subtitle: "Deep obsidian canvas, warm amber aura, silver typography & crisp glass",
    badgeColor: "#C89566",
    group: "featured",
    mood: "Cinematic Dark",
    preferredMode: "dark",
    previewImage: "/assets/aistudio/Screenshot_2026-12-31_21_08_45_e9c8c408.png",
    inspirationLabel: "Carae assistant aesthetic",
    defaultCover:
      "radial-gradient(ellipse 68% 58% at 50% 60%, rgba(196,136,82,0.34), transparent 64%), linear-gradient(135deg, #090808 0%, #16110E 55%, #0D0B0A 100%)",
    dark: {
      bgCanvas: "#0A0909",
      bgPanel: "rgba(18, 16, 15, 0.78)",
      bgCard: "rgba(26, 23, 21, 0.64)",
      bgInput: "rgba(14, 12, 12, 0.86)",
      borderColor: "rgba(255, 255, 255, 0.10)",
      hoverColor: "rgba(255, 255, 255, 0.06)",
      textPrimary: "#F4F2EF",
      textMuted: "#9E9791",
      accentPrimary: "#F5F2EE",
      accentSecondary: "#C89566",
      accentSoft: "rgba(200, 149, 102, 0.14)",
      heroOverlay:
        "linear-gradient(108deg, rgba(10,9,9,0.94) 0%, rgba(28,20,14,0.68) 55%, rgba(10,9,9,0.28) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 56% 48% at 54% 48%, rgba(186, 128, 76, 0.22), transparent 65%), radial-gradient(ellipse 48% 42% at 15% 14%, rgba(148, 163, 184, 0.08), transparent 60%), #0A0909",
      surfaceBlur: "22px",
      cardHighlight: "rgba(255, 248, 240, 0.10)",
      grainOpacity: 0.032,
      displayFont: "'DM Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#F5F2EE",
      btnText: "#12100E",
      btnBorder: "rgba(255, 255, 255, 0.25)",
      btnShadow: "0 8px 24px -10px rgba(245, 242, 238, 0.26)",
      ambientGlow: "rgba(200, 149, 102, 0.14)",
      cardShadow: "0 20px 46px -26px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255, 248, 240, 0.08)",
    },
    light: {
      bgCanvas: "#F3F1EE",
      bgPanel: "rgba(255, 255, 255, 0.86)",
      bgCard: "rgba(255, 255, 255, 0.92)",
      bgInput: "#F8F6F3",
      borderColor: "rgba(20, 18, 16, 0.10)",
      hoverColor: "rgba(20, 18, 16, 0.04)",
      textPrimary: "#141210",
      textMuted: "#6B645D",
      accentPrimary: "#181512",
      accentSecondary: "#A77447",
      accentSoft: "rgba(167, 116, 71, 0.10)",
      heroOverlay:
        "linear-gradient(100deg, rgba(16,14,12,0.88) 0%, rgba(36,28,22,0.58) 56%, rgba(16,14,12,0.18) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 60% 48% at 75% 15%, rgba(212, 173, 134, 0.24), transparent 62%), #F3F1EE",
      surfaceBlur: "16px",
      cardHighlight: "rgba(255, 255, 255, 0.96)",
      grainOpacity: 0.02,
      displayFont: "'DM Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#181512",
      btnText: "#FAF8F5",
      btnBorder: "transparent",
      btnShadow: "0 10px 22px -12px rgba(20, 18, 16, 0.4)",
      ambientGlow: "rgba(186, 132, 82, 0.12)",
      cardShadow: "0 14px 32px -20px rgba(20, 18, 16, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)",
    },
  },
  "oceanic-studio": {
    id: "oceanic-studio",
    name: "Oceanic Studio",
    subtitle: "Layered deep marine blues, glacial cyan highlights & translucent glass",
    badgeColor: "#38BDF8",
    group: "featured",
    mood: "Marine Glass",
    preferredMode: "dark",
    defaultCover:
      "radial-gradient(ellipse 72% 60% at 22% 20%, rgba(56,189,248,0.28), transparent 60%), linear-gradient(135deg, #06131D 0%, #0B2233 52%, #0E3144 100%)",
    dark: {
      bgCanvas: "#06131D",
      bgPanel: "rgba(10, 27, 40, 0.74)",
      bgCard: "rgba(14, 36, 52, 0.62)",
      bgInput: "rgba(7, 20, 30, 0.84)",
      borderColor: "rgba(125, 211, 252, 0.16)",
      hoverColor: "rgba(56, 189, 248, 0.11)",
      textPrimary: "#ECF8FF",
      textMuted: "#8BB3C9",
      accentPrimary: "#38BDF8",
      accentSecondary: "#67E8F9",
      accentSoft: "rgba(56, 189, 248, 0.14)",
      heroOverlay:
        "linear-gradient(108deg, rgba(6,19,29,0.92) 0%, rgba(11,34,51,0.68) 56%, rgba(6,19,29,0.26) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 68% 54% at 18% 12%, rgba(56, 189, 248, 0.22), transparent 62%), radial-gradient(ellipse 60% 52% at 86% 24%, rgba(20, 184, 166, 0.18), transparent 60%), radial-gradient(ellipse 72% 52% at 50% 100%, rgba(12, 74, 110, 0.30), transparent 64%), #06131D",
      surfaceBlur: "20px",
      cardHighlight: "rgba(186, 230, 253, 0.12)",
      grainOpacity: 0.025,
      displayFont: "'Plus Jakarta Sans', 'Outfit', 'Noto Sans Devanagari', sans-serif",
      btnBg: "linear-gradient(135deg, #38BDF8 0%, #22D3EE 100%)",
      btnText: "#052030",
      btnBorder: "rgba(255, 255, 255, 0.26)",
      btnShadow: "0 8px 24px -10px rgba(56, 189, 248, 0.45)",
      ambientGlow: "rgba(34, 211, 238, 0.14)",
      cardShadow: "0 18px 44px -24px rgba(0, 12, 24, 0.78), inset 0 1px 0 rgba(186, 230, 253, 0.09)",
    },
    light: {
      bgCanvas: "#E8F4FA",
      bgPanel: "rgba(255, 255, 255, 0.78)",
      bgCard: "rgba(255, 255, 255, 0.74)",
      bgInput: "rgba(255, 255, 255, 0.94)",
      borderColor: "rgba(14, 74, 107, 0.12)",
      hoverColor: "rgba(14, 165, 233, 0.09)",
      textPrimary: "#0A2233",
      textMuted: "#44677D",
      accentPrimary: "#0284C7",
      accentSecondary: "#0D9488",
      accentSoft: "rgba(2, 132, 199, 0.10)",
      heroOverlay:
        "linear-gradient(105deg, rgba(6,24,38,0.88) 0%, rgba(12,48,70,0.58) 58%, rgba(6,24,38,0.2) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 68% 52% at 15% 10%, rgba(125, 211, 252, 0.36), transparent 60%), radial-gradient(ellipse 58% 48% at 88% 82%, rgba(153, 246, 228, 0.28), transparent 62%), #E8F4FA",
      surfaceBlur: "20px",
      cardHighlight: "rgba(255, 255, 255, 0.9)",
      grainOpacity: 0.016,
      displayFont: "'Plus Jakarta Sans', 'Outfit', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#0A334B",
      btnText: "#F0F9FF",
      btnBorder: "transparent",
      btnShadow: "0 10px 24px -10px rgba(10, 51, 75, 0.4)",
      ambientGlow: "rgba(56, 189, 248, 0.14)",
      cardShadow: "0 14px 36px -20px rgba(10, 51, 75, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
    },
  },
  "noola-sanctuary": {
    id: "noola-sanctuary",
    name: "Noola Sanctuary",
    subtitle: "Serene lavender-sky gradient, frosted white glass & calm daylight glow",
    badgeColor: "#8C92EC",
    group: "featured",
    mood: "Luminous Glass",
    preferredMode: "light",
    previewImage: "/assets/aistudio/Screenshot_2026-12-31_21_08_58_b428eb44.png",
    inspirationLabel: "Noola mindfulness aesthetic",
    defaultCover:
      "linear-gradient(135deg, #8B93EB 0%, #B8B2F0 42%, #F1D2E2 82%, #D7EBF7 100%)",
    light: {
      bgCanvas: "#EFF0FB",
      bgPanel: "rgba(255, 255, 255, 0.72)",
      bgCard: "rgba(255, 255, 255, 0.78)",
      bgInput: "rgba(255, 255, 255, 0.92)",
      borderColor: "rgba(104, 108, 186, 0.16)",
      hoverColor: "rgba(124, 130, 232, 0.10)",
      textPrimary: "#242442",
      textMuted: "#62648C",
      accentPrimary: "#6970D8",
      accentSecondary: "#B084D8",
      accentSoft: "rgba(105, 112, 216, 0.12)",
      heroOverlay:
        "linear-gradient(108deg, rgba(64,68,140,0.82) 0%, rgba(122,110,185,0.52) 56%, rgba(235,198,218,0.22) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 68% 55% at 12% 10%, rgba(139, 147, 235, 0.34), transparent 60%), radial-gradient(ellipse 60% 52% at 88% 16%, rgba(241, 200, 224, 0.42), transparent 62%), radial-gradient(ellipse 66% 52% at 50% 94%, rgba(173, 218, 245, 0.36), transparent 64%), #EFF0FB",
      surfaceBlur: "22px",
      cardHighlight: "rgba(255, 255, 255, 0.92)",
      grainOpacity: 0.015,
      displayFont: "'DM Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "linear-gradient(135deg, #6E76DC 0%, #9084E0 100%)",
      btnText: "#FFFFFF",
      btnBorder: "rgba(255, 255, 255, 0.4)",
      btnShadow: "0 10px 26px -12px rgba(105, 112, 216, 0.48)",
      ambientGlow: "rgba(162, 148, 242, 0.20)",
      cardShadow: "0 16px 38px -22px rgba(68, 70, 142, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
    },
    dark: {
      bgCanvas: "#171728",
      bgPanel: "rgba(30, 30, 52, 0.78)",
      bgCard: "rgba(37, 36, 62, 0.72)",
      bgInput: "rgba(20, 20, 36, 0.85)",
      borderColor: "rgba(186, 190, 255, 0.16)",
      hoverColor: "rgba(148, 152, 238, 0.12)",
      textPrimary: "#F0F0FA",
      textMuted: "#A6A8CC",
      accentPrimary: "#9EA5F5",
      accentSecondary: "#E3B2D4",
      accentSoft: "rgba(158, 165, 245, 0.15)",
      heroOverlay:
        "linear-gradient(108deg, rgba(23,23,40,0.92) 0%, rgba(44,40,76,0.68) 58%, rgba(23,23,40,0.28) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 64% 50% at 15% 12%, rgba(132, 138, 230, 0.22), transparent 62%), radial-gradient(ellipse 58% 48% at 88% 82%, rgba(220, 168, 206, 0.14), transparent 62%), #171728",
      surfaceBlur: "22px",
      cardHighlight: "rgba(220, 224, 255, 0.10)",
      grainOpacity: 0.025,
      displayFont: "'DM Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif",
      btnBg: "linear-gradient(135deg, #9CA3F4 0%, #C8A2DF 100%)",
      btnText: "#151526",
      btnBorder: "rgba(255, 255, 255, 0.24)",
      btnShadow: "0 8px 24px -10px rgba(158, 165, 245, 0.42)",
      ambientGlow: "rgba(148, 152, 238, 0.14)",
      cardShadow: "0 18px 42px -24px rgba(8, 8, 20, 0.78), inset 0 1px 0 rgba(220, 224, 255, 0.09)",
    },
  },
  "serenya-botanical": {
    id: "serenya-botanical",
    name: "Serenya Botanical",
    subtitle: "Warm linen cream, soft sage wash, forest-green accents & crisp editorial cards",
    badgeColor: "#25802B",
    group: "featured",
    mood: "Botanical Light",
    preferredMode: "light",
    previewImage: "/assets/aistudio/Screenshot_2026-12-31_21_08_08_b49529da.png",
    inspirationLabel: "Serenya botanical aesthetic",
    defaultCover:
      "radial-gradient(ellipse 70% 60% at 80% 15%, rgba(220,236,188,0.85), transparent 62%), linear-gradient(135deg, #F5F3E9 0%, #EBF2DF 55%, #DCEAC4 100%)",
    light: {
      bgCanvas: "#F4F2E8",
      bgPanel: "rgba(252, 251, 246, 0.88)",
      bgCard: "rgba(255, 255, 255, 0.92)",
      bgInput: "#F9F8F2",
      borderColor: "rgba(37, 110, 42, 0.12)",
      hoverColor: "rgba(37, 128, 43, 0.07)",
      textPrimary: "#182419",
      textMuted: "#556857",
      accentPrimary: "#207827",
      accentSecondary: "#6BA83F",
      accentSoft: "rgba(32, 120, 39, 0.10)",
      heroOverlay:
        "linear-gradient(102deg, rgba(20,42,22,0.86) 0%, rgba(36,78,38,0.56) 56%, rgba(20,42,22,0.16) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 64% 52% at 86% 12%, rgba(208, 232, 168, 0.56), transparent 60%), radial-gradient(ellipse 58% 48% at 12% 88%, rgba(232, 238, 198, 0.52), transparent 64%), #F4F2E8",
      surfaceBlur: "16px",
      cardHighlight: "rgba(255, 255, 255, 0.96)",
      grainOpacity: 0.02,
      displayFont: "'Plus Jakarta Sans', 'Manrope', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#1F7425",
      btnText: "#FAFCF7",
      btnBorder: "transparent",
      btnShadow: "0 10px 22px -12px rgba(31, 116, 37, 0.45)",
      ambientGlow: "rgba(134, 196, 98, 0.16)",
      cardShadow: "0 14px 34px -20px rgba(24, 48, 26, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1)",
    },
    dark: {
      bgCanvas: "#0F1610",
      bgPanel: "rgba(20, 29, 21, 0.84)",
      bgCard: "rgba(26, 38, 27, 0.78)",
      bgInput: "#0B110C",
      borderColor: "rgba(156, 208, 140, 0.15)",
      hoverColor: "rgba(116, 192, 92, 0.10)",
      textPrimary: "#EEF5EA",
      textMuted: "#9AB096",
      accentPrimary: "#7BC968",
      accentSecondary: "#B4DC8A",
      accentSoft: "rgba(123, 201, 104, 0.14)",
      heroOverlay:
        "linear-gradient(102deg, rgba(15,22,16,0.92) 0%, rgba(28,44,30,0.68) 58%, rgba(15,22,16,0.22) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 60% 50% at 84% 14%, rgba(108, 178, 86, 0.16), transparent 62%), radial-gradient(ellipse 52% 48% at 14% 88%, rgba(72, 118, 62, 0.14), transparent 62%), #0F1610",
      surfaceBlur: "18px",
      cardHighlight: "rgba(216, 240, 202, 0.08)",
      grainOpacity: 0.028,
      displayFont: "'Plus Jakarta Sans', 'Manrope', 'Noto Sans Devanagari', sans-serif",
      btnBg: "#7BC968",
      btnText: "#0E1A0E",
      btnBorder: "transparent",
      btnShadow: "0 8px 22px -10px rgba(123, 201, 104, 0.4)",
      ambientGlow: "rgba(123, 201, 104, 0.11)",
      cardShadow: "0 18px 42px -24px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(216, 240, 202, 0.07)",
    },
  },
  "studio-dusk": {
    id: "studio-dusk",
    name: "Studio Dusk",
    subtitle: "Dusty plum canvas, warm ivory controls & amber ambient glow",
    badgeColor: "#E8DCC4",
    group: "classic",
    mood: "Warm Dusk",
    preferredMode: "dark",
    inspirationLabel: "DO.er workspace aesthetic",
    defaultCover:
      "linear-gradient(135deg, #211B24 0%, #302533 48%, #473642 100%)",
    dark: {
      bgCanvas: "#211B24",
      bgPanel: "rgba(31, 25, 35, 0.88)",
      bgCard: "#2C2431",
      bgInput: "#F6F0E0",
      borderColor: "rgba(246, 240, 224, 0.14)",
      hoverColor: "rgba(246, 240, 224, 0.08)",
      textPrimary: "#F5F0EA",
      textMuted: "#B7AABF",
      accentPrimary: "#F2E6CE",
      accentSecondary: "#D9A97A",
      accentSoft: "rgba(242, 230, 206, 0.13)",
      heroOverlay:
        "linear-gradient(105deg, rgba(24,19,27,0.94) 0%, rgba(40,30,44,0.72) 55%, rgba(24,19,27,0.28) 100%)",
      canvasBackground:
        "radial-gradient(ellipse 60% 48% at 78% 12%, rgba(217, 169, 122, 0.15), transparent 65%), radial-gradient(ellipse 52% 45% at 18% 88%, rgba(162, 124, 173, 0.12), transparent 65%), #211b24",
      surfaceBlur: "16px",
      cardHighlight: "rgba(246, 240, 224, 0.08)",
      grainOpacity: 0.025,
      btnBg: "#F6F0E0",
      btnText: "#1F1923",
      btnBorder: "transparent",
      btnShadow: "0 8px 22px -10px rgba(242, 230, 206, 0.32)",
      ambientGlow: "rgba(217, 169, 122, 0.11)",
    },
    light: {
      bgCanvas: "#F1F0F6",
      bgPanel: "rgba(255, 255, 255, 0.90)",
      bgCard: "#FFFFFF",
      bgInput: "#F7F6FB",
      borderColor: "rgba(24, 24, 34, 0.09)",
      hoverColor: "rgba(24, 24, 34, 0.04)",
      textPrimary: "#181822",
      textMuted: "#646478",
      accentPrimary: "#1E1D27",
      accentSecondary: "#5B5675",
      accentSoft: "rgba(30, 29, 39, 0.08)",
      heroOverlay:
        "linear-gradient(95deg, rgba(24,24,34,0.88) 0%, rgba(24,24,34,0.58) 58%, rgba(24,24,34,0.2) 100%)",
      surfaceBlur: "14px",
      cardHighlight: "rgba(255, 255, 255, 0.96)",
      grainOpacity: 0.015,
    },
  },
  haunted: {
    id: "haunted",
    name: "Cinematic Obsidian",
    subtitle: "Refined midnight obsidian atmosphere with restrained deep crimson accents",
    badgeColor: "#9F1239",
    group: "classic",
    mood: "Hunter Dark",
    preferredMode: "dark",
    defaultCover: "/images/hunter_cinema_backdrop.jpg",
    dark: {
      bgCanvas: "#050406",
      bgPanel: "rgba(6, 5, 8, 0.24)",
      bgCard: "rgba(8, 6, 10, 0.38)",
      bgInput: "rgba(8, 6, 10, 0.48)",
      borderColor: "rgba(255, 255, 255, 0.14)",
      hoverColor: "rgba(255, 255, 255, 0.08)",
      textPrimary: "#F5F3F0",
      textMuted: "#C2BFC6",
      accentPrimary: "#BE123C",
      accentSecondary: "#64748B",
      accentSoft: "rgba(190, 18, 60, 0.22)",
      heroOverlay:
        "linear-gradient(90deg, rgba(6,5,8,0.46) 0%, rgba(6,5,8,0.20) 52%, rgba(6,5,8,0.34) 100%)",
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
  theme: "velvet-sphere",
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
  coverImage: "/src/assets/images/mayra_cosmic_sphere_1798810811668.jpg",
  borderWidth: 1,
  borderRadius: "rounded",
  radiusPx: 16,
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
  root.classList.toggle("studio-dusk-mode", studio.theme === "studio-dusk" && !studio.isLight);
  root.setAttribute("data-theme", studio.theme);
  root.setAttribute("data-mode", studio.isLight ? "light" : "dark");

  root.style.setProperty("--m-bg", palette.bgCanvas);
  root.style.setProperty("--m-canvas-bg", palette.canvasBackground || palette.bgCanvas);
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
  root.style.setProperty("--m-blur", palette.surfaceBlur || "14px");
  root.style.setProperty("--m-card-highlight", palette.cardHighlight || (studio.isLight ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.06)"));
  root.style.setProperty("--m-grain", String(palette.grainOpacity ?? 0.02));
  root.style.setProperty("--m-ambient-glow", palette.ambientGlow || "transparent");
  root.style.setProperty("--m-ease", "cubic-bezier(0.22, 1, 0.36, 1)");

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
  const computedShadow =
    shadowPct <= 0.02
      ? "none"
      : palette.cardShadow ||
        `0 ${Math.round(8 + shadowPct * 18)}px ${Math.round(18 + shadowPct * 34)}px -12px rgba(0, 0, 0, ${(studio.isLight ? 0.08 + shadowPct * 0.14 : 0.18 + shadowPct * 0.45).toFixed(2)})`;

  root.style.setProperty("--m-radius", radiusVal);
  root.style.setProperty("--m-border-w", `${studio.borderWidth || 1}px`);
  root.style.setProperty("--m-shadow", computedShadow);
  root.style.setProperty(
    "--m-font",
    `'${studio.fontFamily || "Plus Jakarta Sans"}', 'Noto Sans Devanagari', system-ui, sans-serif`
  );
  root.style.setProperty(
    "--m-display-font",
    palette.displayFont || `'${studio.fontFamily || "Plus Jakarta Sans"}', 'Noto Sans Devanagari', system-ui, sans-serif`
  );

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
    root.style.setProperty(
      "--m-btn-text",
      palette.btnText || (studio.isLight ? "#FFFFFF" : "#0a0a0d")
    );
    root.style.setProperty("--m-btn-border", "transparent");
    root.style.setProperty("--m-btn-shadow", palette.btnShadow || "0 8px 20px -10px rgba(0,0,0,0.32)");
  } else if (btnStyle === "outline") {
    root.style.setProperty("--m-btn-bg", "transparent");
    root.style.setProperty("--m-btn-text", palette.accentPrimary);
    root.style.setProperty("--m-btn-border", palette.accentPrimary);
    root.style.setProperty("--m-btn-shadow", "none");
  } else if (btnStyle === "glass") {
    root.style.setProperty("--m-btn-bg", palette.accentSoft);
    root.style.setProperty("--m-btn-text", palette.textPrimary);
    root.style.setProperty("--m-btn-border", palette.borderColor);
    root.style.setProperty("--m-btn-shadow", "inset 0 1px 0 var(--m-card-highlight)");
  } else if (palette.btnBg && !studio.customAccent) {
    root.style.setProperty("--m-btn-bg", palette.btnBg);
    root.style.setProperty("--m-btn-text", palette.btnText || (studio.isLight ? "#FFFFFF" : "#0B0E14"));
    root.style.setProperty("--m-btn-border", palette.btnBorder || "transparent");
    root.style.setProperty("--m-btn-shadow", palette.btnShadow || "0 8px 20px -10px rgba(0,0,0,0.28)");
  } else {
    root.style.setProperty("--m-btn-bg", `linear-gradient(135deg, ${palette.accentPrimary}, ${palette.accentSecondary})`);
    root.style.setProperty("--m-btn-text", studio.theme === "obsidian-luxe" && !studio.isLight ? "#09090C" : "#ffffff");
    root.style.setProperty("--m-btn-border", "transparent");
    root.style.setProperty("--m-btn-shadow", `0 8px 22px -12px ${palette.accentPrimary}`);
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
