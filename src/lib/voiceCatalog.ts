import { VoiceModelId, VoiceModelInfo } from "../types/mayra";

/**
 * Complete MAYRA Voice Catalog:
 * - 3 Hindi Girl Voices (Swara, Meera, Ananya)
 * - 3 Japanese Girl Voices (Nanami, Aoi, Hina)
 * - 3 English Girl Voices (Aria, Elena, Chloe)
 * - 6 Cute & Studio Men / Boy Voices (Aarav, Kabir, Ren, Haru, Liam, Vikram)
 * + 1 Dedicated Hunter Mode Voice (Bhoot Hunter — clear deep horror voice)
 */
export const VOICE_CATALOG_15: VoiceModelInfo[] = [
  // === 3 HINDI GIRL VOICES ===
  {
    id: "hindi_girl",
    label: "Swara · Hindi Girl (Warm)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-SwaraNeural)",
    geminiVoice: "Kore",
    bcp47: "hi-IN",
    gender: "female",
    desc: "Warm, sweet natural Indian girl voice for Hindi & Hinglish.",
    defaultPitch: 1.05,
    defaultRate: 1.0,
    sampleLine: "Hey! Main Swara hoon, aapki sweet Hindi girl voice. Batao aaj kya help karoon?",
    style:
      "Warm, affectionate, soft natural Indian girl voice speaking smooth Hindi or Hinglish with crystal-clear diction. Never read punctuation.",
  },
  {
    id: "romantic_girl",
    label: "Meera · Hindi Girl (Soft)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-SwaraNeural)",
    geminiVoice: "Zephyr",
    bcp47: "hi-IN",
    gender: "female",
    desc: "Calm, soft, soothing late-night companion voice.",
    defaultPitch: 1.1,
    defaultRate: 0.94,
    sampleLine: "Hi, main Meera hoon, soft Hindi girl voice. Aaram se baat karo, main sun rahi hoon.",
    style:
      "Velvet-soft, calming young Indian woman voice with gentle relaxed pacing, warmth, and crisp Hindi or Hinglish clarity.",
  },
  {
    id: "hindi_cute_girl",
    label: "Ananya · Hindi Girl (Cute)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-SwaraNeural)",
    geminiVoice: "Autonoe",
    bcp47: "hi-IN",
    gender: "female",
    desc: "Playful, cheerful, super cute Hindi & Hinglish girl voice.",
    defaultPitch: 1.16,
    defaultRate: 1.03,
    sampleLine: "Hii! Main Ananya hoon, cute aur cheerful Hindi voice. Chalo milkar kuch mast banate hain!",
    style:
      "Cheerful, cute, bubbly young Indian girl voice with lively expressive energy and crystal-clear Hindi and Hinglish speech.",
  },

  // === 3 JAPANESE GIRL VOICES ===
  {
    id: "japanese_girl",
    label: "Nanami · Japanese Girl (Cute)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-NanamiNeural)",
    geminiVoice: "Aoede",
    bcp47: "ja-JP",
    gender: "female",
    desc: "Sweet anime-inspired Japanese girl voice.",
    defaultPitch: 1.16,
    defaultRate: 0.98,
    sampleLine: "Konnichiwa! Watashi wa Nanami desu, cute Japanese girl voice. Yoroshiku ne!",
    style:
      "Sweet, bright, gentle young Japanese girl voice with smooth anime-style warmth and crisp natural intonation.",
  },
  {
    id: "japanese_soft_girl",
    label: "Aoi · Japanese Girl (Soft)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-NanamiNeural)",
    geminiVoice: "Callirrhoe",
    bcp47: "ja-JP",
    gender: "female",
    desc: "Quiet, silky, gentle slice-of-life Japanese voice.",
    defaultPitch: 1.08,
    defaultRate: 0.93,
    sampleLine: "Ohayo! Aoi desu. Soft aur calm Japanese voice mein baat karein?",
    style:
      "Gentle, silky-soft young Japanese woman voice with soothing polite tone and natural clarity.",
  },
  {
    id: "japanese_bright_girl",
    label: "Hina · Japanese Girl (Genki)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-NanamiNeural)",
    geminiVoice: "Erinome",
    bcp47: "ja-JP",
    gender: "female",
    desc: "Energetic, cute, sparkling anime genki girl voice.",
    defaultPitch: 1.22,
    defaultRate: 1.04,
    sampleLine: "Yahho! Hina desu! Aaj Japanese practice aur masti dono karenge, ganbarou!",
    style:
      "Bright, energetic, smiling young Japanese girl voice with upbeat anime genki rhythm and clear pronunciation.",
  },

  // === 3 ENGLISH GIRL VOICES ===
  {
    id: "english_girl",
    label: "Aria · English Girl (Studio)",
    language: "English",
    pythonEngine: "edge-tts (en-US-AriaNeural)",
    geminiVoice: "Leda",
    bcp47: "en-US",
    gender: "female",
    desc: "Crisp, expressive modern studio English woman voice.",
    defaultPitch: 1.04,
    defaultRate: 1.0,
    sampleLine: "Hi! I am Aria, your crisp English girl voice. I am ready whenever you are.",
    style:
      "Warm, charming, modern young woman studio voice with crisp articulation and zero robotic pauses.",
  },
  {
    id: "pro_girl",
    label: "Elena · English Girl (Bold)",
    language: "English",
    pythonEngine: "edge-tts (en-GB-SoniaNeural)",
    geminiVoice: "Despina",
    bcp47: "en-GB",
    gender: "female",
    desc: "Sharp, confident executive British-neutral voice.",
    defaultPitch: 0.96,
    defaultRate: 1.03,
    sampleLine: "Hello, I am Elena, your confident executive voice. Tell me your next move.",
    style:
      "Sharp, confident, poised executive woman voice with clear British-neutral articulation and commanding warmth.",
  },
  {
    id: "english_cute_girl",
    label: "Chloe · English Girl (Cute)",
    language: "English",
    pythonEngine: "edge-tts (en-US-JennyNeural)",
    geminiVoice: "Vindemiatrix",
    bcp47: "en-US",
    gender: "female",
    desc: "Friendly, bubbly, cute everyday English companion voice.",
    defaultPitch: 1.15,
    defaultRate: 1.02,
    sampleLine: "Hey there! I am Chloe, your cute English voice. Let us make something awesome today!",
    style:
      "Cute, warm, sparkling young woman voice with natural smiling energy and effortless English clarity.",
  },

  // === 6 CUTE & MAST MEN / BOY VOICES ===
  {
    id: "hindi_boy",
    label: "Aarav · Hindi Boy (Mast)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-MadhurNeural)",
    geminiVoice: "Puck",
    bcp47: "hi-IN",
    gender: "male",
    desc: "Friendly, confident Indian boy voice for Hindi & Hinglish.",
    defaultPitch: 0.88,
    defaultRate: 1.0,
    sampleLine: "Hey bhai! Main Aarav hoon, mast Hindi boy voice. Bolo aaj kya kaam hai?",
    style:
      "Friendly, energetic, natural young Indian man voice speaking Hindi and Hinglish with relaxed clarity.",
  },
  {
    id: "hindi_cute_boy",
    label: "Kabir · Hindi Boy (Cute Smooth)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-MadhurNeural)",
    geminiVoice: "Achird",
    bcp47: "hi-IN",
    gender: "male",
    desc: "Soft, cute, charming Indian boy companion voice.",
    defaultPitch: 0.94,
    defaultRate: 0.97,
    sampleLine: "Hey! Main Kabir hoon, soft aur cute Hindi boy voice. Aaram se bolo, main sun raha hoon.",
    style:
      "Charming, soft, warm young Indian guy voice with gentle friendly warmth and crisp Hindi and Hinglish diction.",
  },
  {
    id: "anime_boy",
    label: "Ren · Japanese Boy (Cool)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-KeitaNeural)",
    geminiVoice: "Orus",
    bcp47: "ja-JP",
    gender: "male",
    desc: "Cool, composed anime hero male voice.",
    defaultPitch: 0.9,
    defaultRate: 0.98,
    sampleLine: "Yo, I am Ren, cool Japanese anime boy voice. Everything is under control.",
    style:
      "Cool, composed, charismatic young Japanese male voice with calm intensity and sharp natural diction.",
  },
  {
    id: "japanese_cute_boy",
    label: "Haru · Japanese Boy (Cute)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-KeitaNeural)",
    geminiVoice: "Zubenelgenubi",
    bcp47: "ja-JP",
    gender: "male",
    desc: "Warm, sweet, gentle anime friend boy voice.",
    defaultPitch: 0.98,
    defaultRate: 1.0,
    sampleLine: "Konnichiwa! Haru desu, gentle aur cute Japanese boy voice. Chalo saath seekhte hain!",
    style:
      "Warm, cute, approachable young Japanese guy voice with friendly smile and crystal-clear pacing.",
  },
  {
    id: "english_boy",
    label: "Liam · English Boy (Smooth)",
    language: "English",
    pythonEngine: "edge-tts (en-US-GuyNeural)",
    geminiVoice: "Charon",
    bcp47: "en-US",
    gender: "male",
    desc: "Smooth studio baritone narrator voice.",
    defaultPitch: 0.84,
    defaultRate: 0.97,
    sampleLine: "Hey, I am Liam, your smooth English boy voice. Let us get things done cleanly.",
    style:
      "Smooth, warm, deep studio young man voice with clean podcast clarity and calm rhythm.",
  },
  {
    id: "command_boy",
    label: "Vikram · Heavy Bass Boy",
    language: "English",
    pythonEngine: "edge-tts (en-IN-PrabhatNeural)",
    geminiVoice: "Enceladus",
    bcp47: "en-IN",
    gender: "male",
    desc: "Deep bass Jarvis-style command male voice.",
    defaultPitch: 0.74,
    defaultRate: 0.94,
    sampleLine: "Vikram online. Heavy bass command voice ready. All desktop systems standing by.",
    style:
      "Deep, authoritative, resonant heavy bass male voice with cinematic clarity and zero distortion.",
  },

  // === DEDICATED HUNTER MODE VOICE (DEEP, EERIE, CINEMATIC, NATURAL) ===
  {
    id: "bhoot_hunter",
    label: "Hunter · Deep Cinematic",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-MadhurNeural + Clean Dark DSP)",
    geminiVoice: "Fenrir",
    bcp47: "hi-IN",
    gender: "horror",
    desc: "Deep, calm, mysterious baritone tuned for natural, clear Hindi, Hinglish, and English delivery.",
    defaultPitch: 0.84,
    defaultRate: 0.9,
    sampleLine: "Peeche mud kar mat dekhna. Main andhere ke is paar se tumhari har baat sun raha hoon. Bolo kya dhoondh rahe ho.",
    style:
      "Deep, calm, mysterious, natural baritone voice with subtle eerie stillness and cinematic warmth speaking slowly and clearly in natural Hindi, Hinglish, or English. Avoid robotic, metallic, or distorted delivery. Keep every syllable clear and never read punctuation.",
  },
];

// Backwards-compatible alias so existing imports keep working without breaking
export const VOICE_CATALOG_10: VoiceModelInfo[] = VOICE_CATALOG_15;

export const VALID_VOICE_MODEL_IDS = new Set<VoiceModelId>(
  VOICE_CATALOG_15.map((v) => v.id)
);

export function getVoiceSpec(id: VoiceModelId | string | undefined): VoiceModelInfo {
  return (
    VOICE_CATALOG_15.find((v) => v.id === id) || VOICE_CATALOG_15[0]
  );
}
