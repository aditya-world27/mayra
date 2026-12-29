export type HandsFreeAutomationId =
  | "morning_routine"
  | "focus_mode"
  | "night_mode"
  | "lock_screen"
  | "mute_audio"
  | "unmute_audio"
  | "capture_screen"
  | "media_control"
  | "quick_note"
  | "theme_switch"
  | "privacy_panic";

export interface HandsFreeAutomationSpec {
  id: Exclude<HandsFreeAutomationId, "unmute_audio">;
  title: string;
  hindiTitle: string;
  commandExample: string;
  triggerKeywords: string[];
  description: string;
  requiresHelper: boolean;
}

export const HANDS_FREE_AUTOMATIONS: HandsFreeAutomationSpec[] = [
  {
    id: "morning_routine",
    title: "Morning Routine Mode",
    hindiTitle: "Subah ka Briefing Mode",
    commandExample: "Good morning mode",
    triggerKeywords: ["good morning mode", "morning routine", "subah ka mode", "daily briefing"],
    description:
      "Speaks a fresh time-aware greeting with India & Japan live time and opens your Dashboard summary with zero clicks.",
    requiresHelper: false,
  },
  {
    id: "focus_mode",
    title: "Focus / Deep Work Mode",
    hindiTitle: "Padhai / Focus Mode",
    commandExample: "Focus mode on",
    triggerKeywords: ["focus mode on", "padhai mode", "deep work mode", "study mode on"],
    description:
      "Switches directly to clean Chat focus view, enables quiet notifications, and starts a focused deep-work session cue.",
    requiresHelper: false,
  },
  {
    id: "night_mode",
    title: "Night Wind-Down Mode",
    hindiTitle: "Raat ka Calm Mode",
    commandExample: "Night mode",
    triggerKeywords: ["night mode", "raat ka mode", "sleep mode vibe", "good night mode"],
    description:
      "Switches to a calm dark theme, enables quiet alert behavior, lowers speaker level cue, and says a relaxing sign-off.",
    requiresHelper: false,
  },
  {
    id: "lock_screen",
    title: "Hands-Free Screen Lock",
    hindiTitle: "Turant Screen Lock",
    commandExample: "Screen lock karo",
    triggerKeywords: ["lock desktop", "lock screen", "screen lock karo", "pc lock karo"],
    description:
      "Immediately locks your Kali Linux (loginctl/xflock4/xdg-screensaver) or Windows desktop via local Desktop Helper.",
    requiresHelper: true,
  },
  {
    id: "mute_audio",
    title: "Instant Mute / Unmute",
    hindiTitle: "Awaz Band / Chalu",
    commandExample: "Mute karo / Unmute karo",
    triggerKeywords: ["mute karo", "awaz band karo", "mute audio", "unmute karo", "awaz chalu karo"],
    description:
      "Instantly mutes or unmutes both MAYRA's voice speaker and your desktop system audio (when Desktop Helper is connected).",
    requiresHelper: false,
  },
  {
    id: "capture_screen",
    title: "Smart Screen Capture",
    hindiTitle: "Hands-Free Screenshot",
    commandExample: "Screenshot lo",
    triggerKeywords: ["screenshot lo", "take screenshot", "screen capture karo", "read my screen"],
    description:
      "Captures your current screen context via the local Desktop Helper without touching menus or keyboard shortcuts.",
    requiresHelper: true,
  },
  {
    id: "media_control",
    title: "Hands-Free Media Control",
    hindiTitle: "Music Play / Pause / Next",
    commandExample: "Song pause karo / Agla gana",
    triggerKeywords: ["song pause karo", "pause music", "play music", "agla gana", "next song", "pichla gana"],
    description:
      "Controls active desktop media playback (play/pause, next track, previous track) directly by voice or text.",
    requiresHelper: true,
  },
  {
    id: "quick_note",
    title: "Quick Note to Memory",
    hindiTitle: "Bolkar Note / Memory Save",
    commandExample: "Note likho: Kal 9 baje Java test hai",
    triggerKeywords: ["note likho:", "yaad rakho:", "save note:", "remember this:"],
    description:
      "Saves any spoken or typed reminder straight into your Memory Vault immediately — zero clicks and zero API wait.",
    requiresHelper: false,
  },
  {
    id: "theme_switch",
    title: "Instant Theme Switch",
    hindiTitle: "Theme Turant Badlo",
    commandExample: "Dark mode karo / Sakura theme lagao",
    triggerKeywords: ["dark mode karo", "light mode karo", "sakura theme lagao", "switch theme"],
    description:
      "Switches between dark (Obsidian) and light (Sakura) themes right away by voice/chat without opening Settings.",
    requiresHelper: false,
  },
  {
    id: "privacy_panic",
    title: "Emergency Privacy Panic",
    hindiTitle: "Stealth / Privacy Mode",
    commandExample: "Privacy mode",
    triggerKeywords: ["privacy mode", "stealth mode", "sab chhupao", "panic mute"],
    description:
      "Immediately stops AI speech, mutes mic & speaker, exits active voice mode, and enters quiet standby with one command.",
    requiresHelper: false,
  },
];

export type ParsedHandsFreeCommand =
  | { id: "morning_routine" }
  | { id: "focus_mode" }
  | { id: "night_mode" }
  | { id: "lock_screen" }
  | { id: "mute_audio" }
  | { id: "unmute_audio" }
  | { id: "capture_screen" }
  | { id: "media_control"; action: "play_pause" | "next" | "prev" }
  | { id: "quick_note"; note: string }
  | { id: "theme_switch"; target: "dark" | "light" }
  | { id: "privacy_panic" };

export function parseHandsFreeCommand(raw: string): ParsedHandsFreeCommand | null {
  const text = raw.trim();
  if (!text) return null;

  // Quick note / memory save
  const noteMatch = text.match(/^(?:note\s+likho|yaad\s+rakho|save\s+note|remember\s+this)\s*[:\-]\s*(.+)$/i);
  if (noteMatch && noteMatch[1].trim().length >= 2) {
    return { id: "quick_note", note: noteMatch[1].trim() };
  }

  // Morning routine
  if (/^(?:good\s+morning\s+mode|morning\s+routine|subah\s+ka\s+mode|daily\s+briefing)$/i.test(text)) {
    return { id: "morning_routine" };
  }

  // Focus mode
  if (/^(?:focus\s+mode(?:\s+on)?|padhai\s+mode(?:\s+on)?|deep\s+work\s+mode|study\s+mode(?:\s+on)?)$/i.test(text)) {
    return { id: "focus_mode" };
  }

  // Night wind-down
  if (/^(?:night\s+mode(?:\s+on)?|raat\s+ka\s+mode|good\s+night\s+mode|sleep\s+mode\s+vibe)$/i.test(text)) {
    return { id: "night_mode" };
  }

  // Lock screen
  if (/^(?:lock\s+(?:my\s+)?(?:desktop|screen|pc|laptop|computer)|(?:desktop|screen|pc|laptop)\s*(?:ko\s*)?lock\s*(?:karo|kar\s*do)?)$/i.test(text)) {
    return { id: "lock_screen" };
  }

  // Mute / Unmute
  if (/^(?:mute(?:\s+audio|\s+karo|\s+kar\s*do)?|awaz\s+band(?:\s+karo|\s+kar\s*do)?|sound\s+off)$/i.test(text)) {
    return { id: "mute_audio" };
  }
  if (/^(?:unmute(?:\s+audio|\s+karo|\s+kar\s*do)?|awaz\s+chalu(?:\s+karo|\s+kar\s*do)?|sound\s+on)$/i.test(text)) {
    return { id: "unmute_audio" };
  }

  // Screenshot / screen capture
  if (/^(?:take\s+(?:a\s+)?screenshot|screenshot\s*(?:lo|le\s*lo|karo)?|screen\s+capture(?:\s+karo)?|read\s+my\s+screen)$/i.test(text)) {
    return { id: "capture_screen" };
  }

  // Media control
  if (/^(?:next\s+song|next\s+track|agla\s+gana|skip\s+song)$/i.test(text)) {
    return { id: "media_control", action: "next" };
  }
  if (/^(?:previous\s+song|prev\s+song|pichla\s+gana|previous\s+track)$/i.test(text)) {
    return { id: "media_control", action: "prev" };
  }
  if (/^(?:pause\s+(?:song|music|media)|play\s+(?:song|music|media)|song\s+(?:pause|play)\s*(?:karo)?|gana\s+(?:roko|chalu\s+karo))$/i.test(text)) {
    return { id: "media_control", action: "play_pause" };
  }

  // Theme switch
  if (/^(?:dark\s+mode(?:\s+karo|\s+lagao|\s+on)?|obsidian\s+theme(?:\s+lagao)?)$/i.test(text)) {
    return { id: "theme_switch", target: "dark" };
  }
  if (/^(?:light\s+mode(?:\s+karo|\s+lagao|\s+on)?|sakura\s+theme(?:\s+lagao)?)$/i.test(text)) {
    return { id: "theme_switch", target: "light" };
  }

  // Privacy panic
  if (/^(?:privacy\s+mode|stealth\s+mode|sab\s+chhupao|panic\s+mute|hide\s+everything)$/i.test(text)) {
    return { id: "privacy_panic" };
  }

  return null;
}
