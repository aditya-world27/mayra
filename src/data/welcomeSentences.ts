import {
  EmotionMode,
  GreetingCategory,
  GreetingPersonality,
  HumorFrequency,
  NotificationSettings,
  VoicePersonalitySettings,
  WelcomeLanguage,
  WelcomeSentenceItem,
} from "../types/mayra";

export const DEFAULT_BOOT_GREETING = "Hello Sir, welcome back home.";
export const HAUNTED_BOOT_GREETING =
  "Darwaza band hai. Raat ke andhere se main wapas aa chuka hoon. Peeche mud kar mat dekhna.";

export const DEFAULT_WELCOME_SENTENCES: WelcomeSentenceItem[] = [
  // Hinglish (18)
  { id: "ws-01", text: "Hello Sir, welcome back home.", language: "English", enabled: true },
  { id: "ws-02", text: "Sir, MAYRA is online. Aaj kya karna hai?", language: "Hinglish", enabled: true },
  { id: "ws-03", text: "Good morning, sir! Aapka AI assistant ready hai.", language: "Hinglish", enabled: true },
  { id: "ws-04", text: "Aap aa gaye sir! Ab kaam aur bhi easy hoga.", language: "Hinglish", enabled: true },
  { id: "ws-05", text: "Sir, aaj ka din productive banate hain.", language: "Hinglish", enabled: true },
  { id: "ws-06", text: "MAYRA online hai, sir. Welcome back!", language: "Hinglish", enabled: true },
  { id: "ws-07", text: "Sir, system ready hai. Let's begin.", language: "Hinglish", enabled: true },
  { id: "ws-08", text: "Aditya, aapke bina desk thoda suna lag raha tha! Welcome back.", language: "Hinglish", enabled: true },
  { id: "ws-09", text: "Hello sir! Sab kuch smooth chal raha hai, bataiye kya start karein?", language: "Hinglish", enabled: true },
  { id: "ws-10", text: "Chaliye sir, aaj phir kuch smart aur fast banate hain!", language: "Hinglish", enabled: true },
  { id: "ws-11", text: "Sir, coffee ready rakhna, MAYRA full speed pe ready hai!", language: "Hinglish", enabled: true },
  { id: "ws-12", text: "Welcome home, Aditya! Aaj ka mission kya hai sir?", language: "Hinglish", enabled: true },
  { id: "ws-13", text: "Sir, desktop boot ho gaya hai aur main bilkul ready hoon.", language: "Hinglish", enabled: true },
  { id: "ws-14", text: "Haanji sir! MAYRA aapki command ke liye wait kar rahi hai.", language: "Hinglish", enabled: true },
  { id: "ws-15", text: "Aditya sir, aaj ke tasks aur goals dekhein kya?", language: "Hinglish", enabled: true },
  { id: "ws-16", text: "Sir, Kali system bilkul set hai. Bolna shuru kijiye!", language: "Hinglish", enabled: true },
  { id: "ws-17", text: "Oh yay, aap aa gaye! Welcome back, Aditya sir.", language: "Hinglish", enabled: true },
  { id: "ws-18", text: "Sir, bas ek command dijiye, baaki main sambhal lungi.", language: "Hinglish", enabled: true },

  // English (17)
  { id: "ws-19", text: "Welcome back, Aditya. MAYRA is ready!", language: "English", enabled: true },
  { id: "ws-20", text: "Aditya, welcome back home!", language: "English", enabled: true },
  { id: "ws-21", text: "Welcome home, sir. MAYRA is at your service.", language: "English", enabled: true },
  { id: "ws-22", text: "Systems green, tools online. Good to see you, Aditya!", language: "English", enabled: true },
  { id: "ws-23", text: "Hey Aditya! Ready when you are. Let's make today awesome.", language: "English", enabled: true },
  { id: "ws-24", text: "All circuits warmed up and smiling! Welcome back, sir.", language: "English", enabled: true },
  { id: "ws-25", text: "MAYRA booted cleanly. Tell me what we are building today, Aditya!", language: "English", enabled: true },
  { id: "ws-26", text: "Hello there, sir! Your personal workspace is open and waiting.", language: "English", enabled: true },
  { id: "ws-27", text: "Back in action, Aditya! Just say the word and we roll.", language: "English", enabled: true },
  { id: "ws-28", text: "Desktop is alive and ready, sir. Shall we check your tasks?", language: "English", enabled: true },
  { id: "ws-29", text: "Good to have you back, Aditya. I kept everything tidy for you!", language: "English", enabled: true },
  { id: "ws-30", text: "Sir, voice and automation engines are online. Ready for launch!", language: "English", enabled: true },
  { id: "ws-31", text: "Hi Aditya! Everything is initialized and running smoothly.", language: "English", enabled: true },
  { id: "ws-32", text: "Welcome back, boss! What's first on today's agenda?", language: "English", enabled: true },
  { id: "ws-33", text: "MAYRA reporting for duty, sir! Let's get things done.", language: "English", enabled: true },
  { id: "ws-34", text: "Sparkling clean boot, Aditya! I'm all ears whenever you are ready.", language: "English", enabled: true },
  { id: "ws-35", text: "Home sweet desk, sir! Ready to assist you at full speed.", language: "English", enabled: true },

  // Hindi (15)
  { id: "ws-36", text: "नमस्ते आदित्य सर! मायरा ऑनलाइन है और तैयार है।", language: "Hindi", enabled: true },
  { id: "ws-37", text: "स्वागत है सर! बताइए आज कौन सा काम शुरू करें?", language: "Hindi", enabled: true },
  { id: "ws-38", text: "सुप्रभात सर! आपका डेस्कटॉप और मायरा दोनों तैयार हैं।", language: "Hindi", enabled: true },
  { id: "ws-39", text: "आदित्य जी, घर वापसी पर स्वागत है! मैं आपकी मदद के लिए हाजिर हूँ।", language: "Hindi", enabled: true },
  { id: "ws-40", text: "सर, सिस्टम बिल्कुल तैयार है। आइए आज कुछ बेहतरीन करते हैं!", language: "Hindi", enabled: true },
  { id: "ws-41", text: "आप आ गए सर! अब आपका हर काम फटाफट हो जाएगा।", language: "Hindi", enabled: true },
  { id: "ws-42", text: "मायरा चालू हो चुकी है सर। आपका स्वागत है!", language: "Hindi", enabled: true },
  { id: "ws-43", text: "नमस्ते सर! आज के लक्ष्य पूरे करने के लिए मैं पूरी तरह तैयार हूँ।", language: "Hindi", enabled: true },
  { id: "ws-44", text: "सर, आपकी आवाज का इंतजार था! बोलिए क्या करना है?", language: "Hindi", enabled: true },
  { id: "ws-45", text: "स्वागत है आदित्य! चलिए आज का दिन बहुत शानदार बनाते हैं।", language: "Hindi", enabled: true },
  { id: "ws-46", text: "सर, सभी टूल्स तैयार हैं। बस आपका एक आदेश चाहिए!", language: "Hindi", enabled: true },
  { id: "ws-47", text: "हैलो सर! मायरा मुस्कुराते हुए आपकी सेवा में हाजिर है।", language: "Hindi", enabled: true },
  { id: "ws-48", text: "आइए सर, आज फिर नई ऊर्जा के साथ शुरुआत करते हैं!", language: "Hindi", enabled: true },
  { id: "ws-49", text: "सर, आपका कार्यक्षेत्र खुल चुका है। बताइए पहला काम क्या है?", language: "Hindi", enabled: true },
  { id: "ws-50", text: "खुशामदीद आदित्य सर! मायरा हर काम के लिए तैयार है।", language: "Hindi", enabled: true },

  // Japanese (5)
  { id: "ws-51", text: "お帰りなさい、{name}さん。MAYRAは準備万端です！", language: "Japanese", enabled: true, category: "returning", personality: "warm" },
  { id: "ws-52", text: "おはようございます、{name}さん。今日も一緒に頑張りましょう！", language: "Japanese", enabled: true, category: "morning", personality: "energetic" },
  { id: "ws-53", text: "こんにちは、{name}さん。何かお手伝いできますか？", language: "Japanese", enabled: true, category: "afternoon", personality: "calm" },
  { id: "ws-54", text: "こんばんは、{name}さん。今夜のタスクを確認しましょうか？", language: "Japanese", enabled: true, category: "evening", personality: "warm" },
  { id: "ws-55", text: "システム起動完了。おかえりなさい、{name}さん。", language: "Japanese", enabled: true, category: "first_activation", personality: "professional" },
];

export const DEFAULT_VOICE_PERSONALITY: VoicePersonalitySettings = {
  startupVoiceEnabled: true,
  sentences: DEFAULT_WELCOME_SENTENCES,
  recentSpokenIds: [],
  defaultTone: "cute_energetic",
  greetingFrequency: "once_per_session",
  quietMode: false,
  humorFrequency: "low",
  emotionMode: "auto",
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  desktopEnabled: true,
  routineReminders: true,
  reminderSound: true,
  voiceNotificationsEnabled: true,
  spokenCategories: {
    tasks: true,
    routines: true,
    projects: true,
    custom: true,
  },
  quietHoursEnabled: false,
  quietStartHHMM: "23:00",
  quietEndHHMM: "07:00",
  notificationVolume: 0.9,
  notificationSpeed: 1.12,
  customAlerts: [],
};

export function mergeVoicePersonalitySettings(
  saved?: Partial<VoicePersonalitySettings> | null
): VoicePersonalitySettings {
  if (!saved || typeof saved !== "object") {
    return {
      ...DEFAULT_VOICE_PERSONALITY,
      sentences: DEFAULT_WELCOME_SENTENCES.map((s) => ({ ...s })),
      recentSpokenIds: [],
    };
  }
  const hasSavedList = Array.isArray(saved.sentences) && saved.sentences.length > 0;
  const normalizedList: WelcomeSentenceItem[] = hasSavedList
    ? saved.sentences!
        .filter((item): item is WelcomeSentenceItem => Boolean(item && typeof item.text === "string"))
        .map((item, idx) => ({
          id: String(item.id || `ws-saved-${idx}`),
          text: item.text.trim(),
          language:
            item.language === "Hindi" ||
            item.language === "English" ||
            item.language === "Hinglish" ||
            item.language === "Japanese"
              ? item.language
              : "Hinglish",
          enabled: item.enabled !== false,
          isCustom: Boolean(item.isCustom),
          category: item.category,
          personality: item.personality,
        }))
        .filter((item) => item.text.length > 0)
    : DEFAULT_WELCOME_SENTENCES.map((s) => ({ ...s }));

  const validHumor: HumorFrequency[] = ["off", "low", "medium", "high"];
  const validEmotions: EmotionMode[] = [
    "auto",
    "happy",
    "excited",
    "curious",
    "calm",
    "confident",
    "playful",
    "concerned",
    "empathetic",
    "surprised",
    "thoughtful",
  ];

  return {
    startupVoiceEnabled: saved.startupVoiceEnabled !== false,
    sentences: normalizedList,
    recentSpokenIds: Array.isArray(saved.recentSpokenIds)
      ? saved.recentSpokenIds.map(String).slice(-5)
      : [],
    defaultTone:
      saved.defaultTone === "warm_calm" || saved.defaultTone === "crisp_pro"
        ? saved.defaultTone
        : "cute_energetic",
    greetingFrequency:
      saved.greetingFrequency === "every_activation" ? "every_activation" : "once_per_session",
    quietMode: Boolean(saved.quietMode),
    humorFrequency:
      saved.humorFrequency && validHumor.includes(saved.humorFrequency) ? saved.humorFrequency : "low",
    emotionMode:
      saved.emotionMode && validEmotions.includes(saved.emotionMode) ? saved.emotionMode : "auto",
  };
}

export function getTimeOfDayGreetingCategory(now: Date = new Date()): GreetingCategory {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

export function pickNextWelcomeSentence(
  sentences: WelcomeSentenceItem[],
  recentSpokenIds: string[] = [],
  rng: () => number = Math.random,
  now?: Date
): { picked: WelcomeSentenceItem | null; nextRecentIds: string[] } {
  const enabledPool = sentences.filter((s) => s.enabled && s.text.trim().length > 0);
  if (enabledPool.length === 0) {
    return { picked: null, nextRecentIds: recentSpokenIds.slice(-5) };
  }

  let scopedPool = enabledPool;
  if (now) {
    const slot = getTimeOfDayGreetingCategory(now);
    const matching = enabledPool.filter((s) => !s.category || s.category === "general" || s.category === slot);
    if (matching.length > 0) {
      scopedPool = matching;
    }
  }

  const recentLast5 = new Set(recentSpokenIds.slice(-5));
  let candidates = scopedPool.filter((s) => !recentLast5.has(s.id));

  // If 5 or fewer enabled sentences exist total, avoid only the very last spoken one if possible
  if (candidates.length === 0) {
    const lastOne = recentSpokenIds.length > 0 ? recentSpokenIds[recentSpokenIds.length - 1] : null;
    candidates = lastOne && scopedPool.length > 1 ? scopedPool.filter((s) => s.id !== lastOne) : scopedPool;
  }

  const index = Math.min(candidates.length - 1, Math.max(0, Math.floor(rng() * candidates.length)));
  const picked = candidates[index];
  const nextRecentIds = [...recentSpokenIds.filter((id) => id !== picked.id), picked.id].slice(-5);
  return { picked, nextRecentIds };
}

export function renderWelcomeSentence(template: string, userName?: string): string {
  const cleanName = (userName || "Aditya").trim() || "Aditya";
  return template.replace(/\{name\}/gi, cleanName);
}

export function inferLanguageIdFromWelcome(lang: WelcomeLanguage): "Hindi" | "English" | "Japanese" {
  if (lang === "English") return "English";
  if (lang === "Japanese") return "Japanese";
  return "Hindi";
}

export function parseImportedWelcomeSentencesJson(rawJson: string): WelcomeSentenceItem[] {
  const parsed = JSON.parse(rawJson);
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.sentences)
      ? parsed.sentences
      : null;
  if (!arr) {
    throw new Error("JSON must be an array of welcome sentences or { sentences: [...] }.");
  }

  const validCats: GreetingCategory[] = [
    "general",
    "morning",
    "afternoon",
    "evening",
    "night",
    "first_activation",
    "returning",
  ];
  const validPersonalities: GreetingPersonality[] = [
    "warm",
    "professional",
    "playful",
    "energetic",
    "calm",
  ];

  const seenIds = new Set<string>();
  const out: WelcomeSentenceItem[] = [];
  for (let i = 0; i < arr.length; i++) {
    const entry = arr[i];
    if (!entry || typeof entry !== "object") continue;
    const text = String((entry as { text?: unknown }).text || "").trim();
    if (!text) continue;
    const rawLang = String((entry as { language?: unknown }).language || "Hinglish");
    const language: WelcomeLanguage =
      rawLang === "Hindi" || rawLang === "English" || rawLang === "Hinglish" || rawLang === "Japanese"
        ? rawLang
        : "Hinglish";
    const rawCat = String((entry as { category?: unknown }).category || "");
    const rawPers = String((entry as { personality?: unknown }).personality || "");
    let id = String((entry as { id?: unknown }).id || `ws-imp-${Date.now()}-${i}`).trim();
    while (seenIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenIds.add(id);
    out.push({
      id,
      text,
      language,
      enabled: (entry as { enabled?: unknown }).enabled !== false,
      isCustom: (entry as { isCustom?: unknown }).isCustom !== false,
      category: validCats.includes(rawCat as GreetingCategory) ? (rawCat as GreetingCategory) : undefined,
      personality: validPersonalities.includes(rawPers as GreetingPersonality)
        ? (rawPers as GreetingPersonality)
        : undefined,
    });
  }
  if (out.length === 0) {
    throw new Error("No valid welcome sentences found in JSON.");
  }
  return out;
}

export function isWithinQuietHours(
  now: Date,
  startHHMM = "23:00",
  endHHMM = "07:00"
): boolean {
  const parseMinutes = (hhmm: string): number | null => {
    const m = String(hhmm || "").trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const start = parseMinutes(startHHMM);
  const end = parseMinutes(endHHMM);
  if (start === null || end === null || start === end) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return cur >= start && cur < end;
  }
  // Overnight span e.g. 23:00 -> 07:00
  return cur >= start || cur < end;
}

export function formatSpokenNotificationMessage(params: {
  kind: "task" | "routine" | "project" | "custom";
  title: string;
  dueLabel?: string;
  detail?: string;
  userName?: string;
}): string {
  const cleanTitle = params.title.trim();
  const cleanUser = (params.userName || "Sir").trim() || "Sir";
  const duePart = params.dueLabel ? `, due ${params.dueLabel}` : "";
  const detailPart = params.detail && params.detail.trim() && params.detail.trim() !== cleanTitle
    ? `. ${params.detail.trim()}`
    : "";

  if (params.kind === "task") {
    const lines = [
      `Arrey ${cleanUser}! Kitni baar bolna padega? "${cleanTitle}"${duePart} abhi complete karo, warna main sach mein naaraz ho jaungi${detailPart}.`,
      `Oye ${cleanUser}, suno zara! "${cleanTitle}"${duePart} pending hai. Pyaar se bol rahi hoon, jaldi nipatao${detailPart}!`,
      `${cleanUser} ji, thoda gussa aa raha hai mujhe! "${cleanTitle}"${duePart} abhi tak baaki hai, chalo shuru ho jao${detailPart}.`,
    ];
    return lines[Math.floor(Math.random() * lines.length)];
  }
  if (params.kind === "routine") {
    const lines = [
      `Arrey ${cleanUser}! "${cleanTitle}"${duePart} ka time ho gaya hai! Apna dhyan rakho aur abhi karo, promise${detailPart}?`,
      `Hello hello ${cleanUser}! Alarm baja, "${cleanTitle}"${duePart}! Ignore kiya to main muh phula lungi${detailPart}.`,
      `Pyaare ${cleanUser}, chalo utho aur "${cleanTitle}"${duePart} karo. Tumhari health aur dreams dono mere liye important hain${detailPart}!`,
    ];
    return lines[Math.floor(Math.random() * lines.length)];
  }
  if (params.kind === "project") {
    return `${cleanUser}, tumhara dream project "${cleanTitle}"${duePart} wait kar raha hai. Chalo thoda aur progress banate hain${detailPart}!`;
  }
  return `Suno ${cleanUser}! Yaad dila rahi hoon: "${cleanTitle}"${duePart}. Skip mat karna, varna daant padegi${detailPart}!`;
}
