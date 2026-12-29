export type NoiseSensitivity = "strict" | "balanced" | "sensitive";
export type ContextPriorityMode = "conversation_first" | "balanced" | "action_first";

export interface MayraBrainRule {
  id: string;
  label: string;
  enabled: boolean;
  instruction: string;
}

export interface MayraBrainConfig {
  // Voice Persistence (default NEVER auto-cut!)
  voiceAutoCutEnabled: boolean;
  voiceAutoCutMinutes: number; // 0 = never
  // Human Voice Detection & PC Noise Filtering
  humanVoiceOnly: boolean;
  noiseSensitivity: NoiseSensitivity;
  ignoreEchoWhileSpeaking: boolean;
  minSpeechWords: number;
  // Conversation & Routing Intelligence
  contextPriorityMode: ContextPriorityMode;
  memoryTurnsToKeep: number;
  preventUnrequestedToolHijack: boolean;
  // Hands-Free Background & Media
  backgroundHandsFree: boolean;
  screenAwareMode: boolean;
  youtubeDirectAutoPlay: boolean;
  // Custom Brain Identity & Rules
  customPersonaNote: string;
  coreRules: MayraBrainRule[];
}

export const MAYRA_BRAIN_STORAGE_KEY = "mayra_brain_config_v1";
export const MAYRA_BRAIN_EVENT = "mayra-brain-updated";

export const DEFAULT_BRAIN_RULES: MayraBrainRule[] = [
  {
    id: "context_first",
    label: "Active Conversation Priority",
    enabled: true,
    instruction:
      "Always prioritize the active conversation topic and recent messages over one-shot keyword shortcuts. If the user asks a follow-up ('uske bad', 'usko play karo', 'is temple ke bare mein batao', 'aur batao'), resolve it from the current conversation and active screen context first.",
  },
  {
    id: "human_voice_focus",
    label: "Ignore Background Noise & Garbled Audio",
    enabled: true,
    instruction:
      "Ignore meaningless ambient sounds, PC fan hum, short static bursts, or accidental filler noises. If a transcription sounds like random background hiss or incomplete noise, politely stay quiet or ask the user to repeat instead of executing random commands.",
  },
  {
    id: "youtube_autoplay",
    label: "Direct Song Playback (Auto-Play)",
    enabled: true,
    instruction:
      "When the user genuinely asks to play a song or video, play the top matching video directly (watch URL with autoplay) instead of leaving them on a search results page.",
  },
  {
    id: "hands_free_screen",
    label: "Hands-Free Screen & Browser Guidance",
    enabled: true,
    instruction:
      "When the user refers to what is on their screen ('yahan click karo', 'ye padho', 'is temple ke bare mein batao', 'is error ko fix karo', 'yahan search karo'), immediately inspect the active window/screen context first, then perform the action or explain clearly out loud.",
  },
  {
    id: "no_unsolicited_popups",
    label: "No Unsolicited Tabs or Popups",
    enabled: true,
    instruction:
      "Never open extra browser tabs or popup windows for simple greetings ('hello', 'hi', 'hey') or conversational replies. Stay inside the current conversation.",
  },
];

export const DEFAULT_MAYRA_BRAIN_CONFIG: MayraBrainConfig = {
  voiceAutoCutEnabled: false,
  voiceAutoCutMinutes: 0,
  humanVoiceOnly: false,
  noiseSensitivity: "sensitive",
  ignoreEchoWhileSpeaking: true,
  minSpeechWords: 1,
  contextPriorityMode: "conversation_first",
  memoryTurnsToKeep: 16,
  preventUnrequestedToolHijack: true,
  backgroundHandsFree: true,
  screenAwareMode: true,
  youtubeDirectAutoPlay: true,
  customPersonaNote:
    "Think like Gemini and JARVIS: understand intent carefully, remember what we were just talking about, ignore room/PC fan noise, and act hands-free without making the user click around.",
  coreRules: DEFAULT_BRAIN_RULES,
};

export function loadMayraBrainConfig(): MayraBrainConfig {
  try {
    const raw = window.localStorage.getItem(MAYRA_BRAIN_STORAGE_KEY);
    if (!raw) return DEFAULT_MAYRA_BRAIN_CONFIG;
    const parsed = JSON.parse(raw) as Partial<MayraBrainConfig>;
    return {
      ...DEFAULT_MAYRA_BRAIN_CONFIG,
      ...parsed,
      coreRules:
        Array.isArray(parsed.coreRules) && parsed.coreRules.length > 0
          ? parsed.coreRules
          : DEFAULT_BRAIN_RULES,
    };
  } catch {
    return DEFAULT_MAYRA_BRAIN_CONFIG;
  }
}

export function saveMayraBrainConfig(next: MayraBrainConfig): void {
  try {
    window.localStorage.setItem(MAYRA_BRAIN_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(MAYRA_BRAIN_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota issues
  }
}

export function buildBrainSystemPrompt(config?: MayraBrainConfig): string {
  const cfg = config || loadMayraBrainConfig();
  const activeRules = cfg.coreRules
    .filter((r) => r.enabled)
    .map((r, i) => `${i + 1}. [${r.label}]: ${r.instruction}`);

  const lines: string[] = [
    `MAYRA BRAIN POLICY (Priority Mode: ${cfg.contextPriorityMode.replace("_", " ").toUpperCase()}):`,
  ];

  if (cfg.customPersonaNote.trim()) {
    lines.push(cfg.customPersonaNote.trim());
  }
  if (activeRules.length > 0) {
    lines.push(...activeRules);
  }
  return lines.join("\n");
}

const PHANTOM_NOISE_PATTERNS: RegExp[] = [
  /^[.\s,!?…\-_*~`'"]+$/,
  /^(?:uh+|um+|eh+|ah+|oh+|hm+|hmm+|sh+|ss+|s+|t+|k+|p+|b+|f+)[.!?,\s]*$/i,
  /^(?:thank you|thanks for watching|subscribe|you|okay|ok)?[.!?,\s]*$/i,
  /^\s*(?:[\u0900-\u097F]{1,2})\s*$/,
];

/**
 * Rejects common phantom STT outputs produced by PC fan hiss ("shhhh/sarr-sarr"),
 * mic pops, or single-syllable ambient noise bursts.
 */
export function isLikelyPhantomNoiseTranscript(
  rawText: string,
  opts?: { allowShortCommands?: boolean; lastAssistantText?: string }
): boolean {
  const text = (rawText || "").trim();
  if (!text) return true;
  if (text.length < 2) return true;

  // Reject pure symbols or repeated identical chars like "sssss", "hhhhh", "......"
  const alphaNum = text.replace(/[^a-zA-Z0-9\u0900-\u097F\u3040-\u30FF\u4E00-\u9FAF]/g, "");
  if (alphaNum.length < 2) return true;
  if (/^(.)\1{2,}$/i.test(alphaNum)) return true;

  // Allow clear short real commands like "stop", "pause", "mute", "play", "next", "hi"
  const isClearShortCmd =
    /^(?:hi|hey|hello|stop|pause|play|resume|next|back|mute|unmute|yes|no|han|haan|nahi|ruko|chup|band|kholo|batao)$/i.test(
      alphaNum
    );
  if (opts?.allowShortCommands !== false && isClearShortCmd) {
    return false;
  }

  for (const pat of PHANTOM_NOISE_PATTERNS) {
    if (pat.test(text)) return true;
  }

  // Echo suppression: reject if transcript is almost identical to what MAYRA just spoke
  if (opts?.lastAssistantText) {
    const cleanUser = text.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    const cleanAi = opts.lastAssistantText.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    if (cleanUser.length >= 8 && cleanAi.includes(cleanUser)) {
      return true;
    }
  }

  return false;
}
