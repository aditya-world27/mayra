import { VoiceModelId, VoiceModelInfo } from "../types/mayra";

export const VOICE_CATALOG_10: VoiceModelInfo[] = [
  // === 5 GIRL VOICES ===
  {
    id: "hindi_girl",
    label: "Swara · Hindi Girl (Warm)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-SwaraNeural)",
    geminiVoice: "Kore",
    bcp47: "hi-IN",
    gender: "female",
    desc: "Warm, natural Indian girl voice for Hindi & Hinglish.",
    defaultPitch: 1.06,
    defaultRate: 0.99,
    sampleLine: "Hey! Main Swara hoon, aapki sweet Hindi girl voice. Batao aaj kya help karoon?",
    style:
      "Warm, affectionate, soft natural Indian girl voice speaking smooth Hindi or Hinglish with gentle human closeness and crystal-clear diction. Never read punctuation.",
  },
  {
    id: "english_girl",
    label: "Aria · English Girl (Studio)",
    language: "English",
    pythonEngine: "edge-tts (en-US-AriaNeural)",
    geminiVoice: "Leda",
    bcp47: "en-US",
    gender: "female",
    desc: "Crisp, expressive modern studio woman voice.",
    defaultPitch: 1.04,
    defaultRate: 1.0,
    sampleLine: "Hi! I am Aria, your crisp English girl voice. I am ready whenever you are.",
    style:
      "Warm, charming, affectionate young woman studio voice with crisp articulation, gentle brightness, and zero robotic pauses.",
  },
  {
    id: "japanese_girl",
    label: "Nanami · Japanese Girl (Cute)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-NanamiNeural)",
    geminiVoice: "Aoede",
    bcp47: "ja-JP",
    gender: "female",
    desc: "Sweet anime-inspired gentle Japanese voice.",
    defaultPitch: 1.18,
    defaultRate: 0.97,
    sampleLine: "Konnichiwa! Watashi wa Nanami desu, cute Japanese girl voice. Yoroshiku ne!",
    style:
      "Sweet, bright, affectionate young Japanese girl voice with smooth anime-style warmth and gentle natural intonation.",
  },
  {
    id: "romantic_girl",
    label: "Meera · Soft Romantic Girl",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-SwaraNeural)",
    geminiVoice: "Zephyr",
    bcp47: "hi-IN",
    gender: "female",
    desc: "Calm, close, soothing late-night companion voice.",
    defaultPitch: 1.12,
    defaultRate: 0.90,
    sampleLine: "Hi, main Meera hoon, soft romantic girl voice. Aaram se baat karo, main sun rahi hoon.",
    style:
      "Intimate, velvet-soft, calming young woman voice with relaxed gentle pacing, reassuring warmth, and silky smooth phrasing.",
  },
  {
    id: "pro_girl",
    label: "Elena · Bold Confident Girl",
    language: "English",
    pythonEngine: "edge-tts (en-GB-SoniaNeural)",
    geminiVoice: "Despina",
    bcp47: "en-GB",
    gender: "female",
    desc: "Sharp, confident executive assistant voice.",
    defaultPitch: 0.95,
    defaultRate: 1.05,
    sampleLine: "Hello, I am Elena, your confident executive girl voice. Tell me your next move.",
    style:
      "Sharp, confident, poised executive woman voice with clear British-neutral articulation, crisp pacing, and commanding warmth.",
  },

  // === 4 BOY VOICES ===
  {
    id: "hindi_boy",
    label: "Aarav · Hindi Boy (Friendly)",
    language: "Hindi",
    pythonEngine: "edge-tts (hi-IN-MadhurNeural)",
    geminiVoice: "Puck",
    bcp47: "hi-IN",
    gender: "male",
    desc: "Natural Indian male voice for Hindi & Hinglish chat.",
    defaultPitch: 0.84,
    defaultRate: 1.0,
    sampleLine: "Hey bhai! Main Aarav hoon, friendly Hindi boy voice. Bolo kya kaam hai?",
    style:
      "Friendly, grounded, natural young Indian man voice speaking Hindi and Hinglish with energetic clarity and relaxed confidence.",
  },
  {
    id: "english_boy",
    label: "Liam · English Boy (Smooth)",
    language: "English",
    pythonEngine: "edge-tts (en-US-GuyNeural)",
    geminiVoice: "Charon",
    bcp47: "en-US",
    gender: "male",
    desc: "Deep, smooth studio male narrator voice.",
    defaultPitch: 0.78,
    defaultRate: 0.96,
    sampleLine: "Hey, I am Liam, your smooth English boy voice. Let us get things done cleanly.",
    style:
      "Smooth, warm, deep baritone young man voice with clean podcast clarity and calm conversational rhythm.",
  },
  {
    id: "anime_boy",
    label: "Ren · Anime Boy (Calm)",
    language: "Japanese",
    pythonEngine: "edge-tts (ja-JP-KeitaNeural)",
    geminiVoice: "Orus",
    bcp47: "ja-JP",
    gender: "male",
    desc: "Cool, composed anime protagonist male voice.",
    defaultPitch: 0.88,
    defaultRate: 0.98,
    sampleLine: "Yo, I am Ren, calm anime boy voice. Everything is under control.",
    style:
      "Cool, composed, charismatic young Japanese male voice with calm intensity and sharp anime hero diction.",
  },
  {
    id: "command_boy",
    label: "Vikram · Heavy Bass Boy",
    language: "English",
    pythonEngine: "edge-tts (en-IN-PrabhatNeural)",
    geminiVoice: "Enceladus",
    bcp47: "en-IN",
    gender: "male",
    desc: "Authoritative deep bass Jarvis-style male voice.",
    defaultPitch: 0.68,
    defaultRate: 0.91,
    sampleLine: "Vikram online. Heavy bass command voice ready. All desktop systems standing by.",
    style:
      "Deep, authoritative, resonant heavy bass male voice with cinematic commander precision and unmistakable gravitas.",
  },

  // === 1 ULTRA-TERRIFYING GHOST / DEMON VOICE ===
  {
    id: "bhoot_hunter",
    label: "☠ Bhoot Hunter (Bahut Darawani)",
    language: "Hindi",
    pythonEngine: "edge-tts (en-US-DavisNeural + Demon DSP)",
    geminiVoice: "Fenrir",
    bcp47: "hi-IN",
    gender: "horror",
    desc: "Soul-chilling deep demonic horror voice with growl & crypt echo.",
    defaultPitch: 0.28,
    defaultRate: 0.72,
    sampleLine: "Peeche mud kar mat dekhna. Andhere ke is paar se, main tumhari saans sun raha hoon. Dar lag raha hai na.",
    style:
      "Terrifying deep supernatural horror demon voice speaking softly from a pitch-black basement at 3 AM. Heavy chilling chest resonance, painfully slow sinister cadence, eerie breathy shadow undertone, zero robotic distortion, never read punctuation.",
  },
];

export const VALID_VOICE_MODEL_IDS = new Set<VoiceModelId>(
  VOICE_CATALOG_10.map((v) => v.id)
);

export function getVoiceSpec(id: VoiceModelId | string | undefined): VoiceModelInfo {
  return (
    VOICE_CATALOG_10.find((v) => v.id === id) || VOICE_CATALOG_10[1]
  );
}
