// Isolated asset mapping configuration for MAYRA AI Hunter Mode.
// All newly downloaded assets in /public/assets/aistudio/ are preserved untouched
// and referenced directly by their local public paths.

export type HunterVoiceCategory =
  | "scream"
  | "crying"
  | "whisper"
  | "deep_voice"
  | "distorted"
  | "evil_jingle"
  | "trailer";

export interface HunterCropRect {
  /** Source pixel width of the image */
  sourceWidth: number;
  /** Source pixel height of the image */
  sourceHeight: number;
  /** Left crop edge in source pixels */
  x: number;
  /** Top crop edge in source pixels */
  y: number;
  /** Width of the artwork crop in source pixels */
  w: number;
  /** Height of the artwork crop in source pixels */
  h: number;
}

export interface HunterSceneAsset {
  id: string;
  orderLabel: string;
  title: string;
  subtitle: string;
  /** Direct local public path for uploaded assets, or undefined when using bundled backdrop key */
  imageUrl?: string;
  /** Key for existing ES-imported asset inside HauntedAtmosphere */
  bundledKey?: "hunter_cinema_backdrop";
  mood: "dread" | "surveillance" | "glitch" | "ominous" | "abandoned";
  /** Preferred voice/cue categories matched to this visual scene */
  preferredVoiceCategories: HunterVoiceCategory[];
  /** CSS fog tint accent for subtle depth grading */
  fogTint: string;
  /** CSS color grading filter tuning */
  gradeFilter: string;
  /** Optional SVG viewBox crop rectangle to hide screenshot chrome without modifying original PNGs */
  crop?: HunterCropRect;
  /** Subtle focal shift for Ken Burns zoom origin */
  origin: string;
}

export interface HunterVoiceClipAsset {
  id: string;
  title: string;
  audioUrl: string;
  category: HunterVoiceCategory;
  /** Normalization multiplier (0..1) so screams and soft whispers sit at balanced levels */
  baseGain: number;
  approxDurationSec: number;
}

export interface HunterAmbienceAsset {
  id: string;
  title: string;
  audioUrl: string;
  /** Soft background bed multiplier relative to master volume */
  baseGain: number;
  approxDurationSec: number;
}

/**
 * Folder mapping metadata documenting how Hunter assets are logically organized.
 * Originals remain untouched inside /public/assets/aistudio/ and /src/assets/images/.
 */
export const HUNTER_ASSET_COLLECTIONS = {
  imagesRoot: "/assets/aistudio/",
  legacyBackdropRoot: "src/assets/images/hunter_cinema_backdrop_1798726235421.jpg",
  voicesRoot: "/assets/aistudio/",
  ambienceRoot: "/assets/aistudio/",
  suggestedMirrorFolders: [
    "assets/hunter/images/",
    "assets/hunter/voices/",
    "assets/hunter/ambience/",
  ],
  excludedScreenshots: [
    {
      path: "/assets/aistudio/Screenshot_2027-01-01_19_45_30_bfa6b851.png",
      reason: "Multi-thumbnail UI overview screenshot, excluded from cinematic scene rotation.",
    },
  ],
} as const;

export const HUNTER_SCENES: HunterSceneAsset[] = [
  {
    id: "the_watcher",
    orderLabel: "01",
    title: "The Watcher",
    subtitle: "Crimson eyes in total darkness",
    imageUrl: "/assets/aistudio/Screenshot_2027-01-01_19_45_33_3c3d7871.png",
    mood: "dread",
    preferredVoiceCategories: ["trailer", "deep_voice", "scream", "whisper"],
    fogTint: "rgba(124, 18, 28, 0.22)",
    gradeFilter: "saturate(1.06) contrast(1.12) brightness(0.96)",
    crop: {
      sourceWidth: 1920,
      sourceHeight: 1080,
      x: 568,
      y: 200,
      w: 784,
      h: 680,
    },
    origin: "50% 48%",
  },
  {
    id: "control_room",
    orderLabel: "02",
    title: "The Control Room",
    subtitle: "Watching monitors bathed in warning light",
    imageUrl: "/assets/aistudio/Screenshot_2027-01-01_19_45_22_90086cc6.png",
    mood: "surveillance",
    preferredVoiceCategories: ["evil_jingle", "scream", "trailer"],
    fogTint: "rgba(138, 20, 26, 0.20)",
    gradeFilter: "saturate(0.98) contrast(1.10) brightness(0.92)",
    crop: {
      sourceWidth: 1920,
      sourceHeight: 1080,
      x: 508,
      y: 325,
      w: 938,
      h: 502,
    },
    origin: "50% 46%",
  },
  {
    id: "trapped_room",
    orderLabel: "03",
    title: "Trapped Signal",
    subtitle: "Red corridor echoing distress transmissions",
    imageUrl: "/assets/aistudio/Screenshot_2027-01-01_19_45_16_9d40353c.png",
    mood: "glitch",
    preferredVoiceCategories: ["whisper", "crying", "distorted", "scream"],
    fogTint: "rgba(116, 16, 28, 0.18)",
    gradeFilter: "saturate(1.02) contrast(1.12) brightness(0.94)",
    crop: {
      sourceWidth: 1920,
      sourceHeight: 1080,
      x: 256,
      y: 184,
      w: 1408,
      h: 724,
    },
    origin: "58% 45%",
  },
  {
    id: "crimson_silhouette",
    orderLabel: "04",
    title: "Crimson Silhouette",
    subtitle: "Hooded figure emerging through smoke",
    imageUrl: "/assets/aistudio/Screenshot_2027-01-01_19_45_09_c9ddaf37.png",
    mood: "ominous",
    preferredVoiceCategories: ["deep_voice", "trailer", "evil_jingle"],
    fogTint: "rgba(142, 20, 32, 0.22)",
    gradeFilter: "saturate(1.04) contrast(1.10) brightness(0.94)",
    crop: {
      sourceWidth: 1920,
      sourceHeight: 1080,
      x: 368,
      y: 184,
      w: 1184,
      h: 724,
    },
    origin: "50% 52%",
  },
  {
    id: "abandoned_lab",
    orderLabel: "05",
    title: "Abandoned Lab",
    subtitle: "Containment chamber in fading fluorescent glare",
    imageUrl: "/assets/aistudio/Screenshot_2027-01-01_19_45_05_3d9fb58f.png",
    mood: "abandoned",
    preferredVoiceCategories: ["whisper", "crying", "distorted"],
    fogTint: "rgba(44, 62, 68, 0.20)",
    gradeFilter: "saturate(0.86) contrast(1.10) brightness(0.96)",
    crop: {
      sourceWidth: 1920,
      sourceHeight: 1080,
      x: 568,
      y: 186,
      w: 784,
      h: 720,
    },
    origin: "58% 48%",
  },
  {
    id: "crimson_corridor",
    orderLabel: "06",
    title: "Obsidian Corridor",
    subtitle: "Silent hall beyond the threshold",
    bundledKey: "hunter_cinema_backdrop",
    mood: "dread",
    preferredVoiceCategories: ["whisper", "deep_voice", "trailer"],
    fogTint: "rgba(62, 42, 54, 0.18)",
    gradeFilter: "saturate(0.78) contrast(1.10) brightness(0.86)",
    origin: "50% 45%",
  },
];

export const HUNTER_VOICE_CLIPS: HunterVoiceClipAsset[] = [
  {
    id: "ghost_scream",
    title: "Ghost Scream",
    audioUrl: "/assets/aistudio/u_6dbry9y6qd-10-ghost-screaming-383166_f405a3cd.mp3",
    category: "scream",
    baseGain: 0.52,
    approxDurationSec: 7,
  },
  {
    id: "monster_girl_sobbing",
    title: "Hollow Sobbing",
    audioUrl:
      "/assets/aistudio/the-vampires-monster-girl-monster-crying-sobbing-woman-386642_5d7b78c0.mp3",
    category: "crying",
    baseGain: 0.58,
    approxDurationSec: 35,
  },
  {
    id: "crying_man_deep",
    title: "Distant Crying Man",
    audioUrl: "/assets/aistudio/peterpiotr-crying-man-effect-free-450354_96dd7ab6.mp3",
    category: "deep_voice",
    baseGain: 0.64,
    approxDurationSec: 22,
  },
  {
    id: "woman_crying_softly",
    title: "Soft Weeping",
    audioUrl: "/assets/aistudio/freeeverythingxx-woman-crying-softly-268484_ffe06aeb.mp3",
    category: "crying",
    baseGain: 0.76,
    approxDurationSec: 8,
  },
  {
    id: "female_ghost_whispers",
    title: "Female Ghost Whispers",
    audioUrl:
      "/assets/aistudio/fadingembersaudio-creepy-female-ghost-whispers-430175_4ce0cd6d.mp3",
    category: "whisper",
    baseGain: 0.80,
    approxDurationSec: 16,
  },
  {
    id: "baby_crying",
    title: "Eerie Infant Cry",
    audioUrl: "/assets/aistudio/dragon-studio-baby-crying-463213_f27e2d26.mp3",
    category: "distorted",
    baseGain: 0.44,
    approxDurationSec: 4,
  },
  {
    id: "evil_music_box",
    title: "Sinister Music Box",
    audioUrl:
      "/assets/aistudio/audioatlant-evil-jingle-christmas-horror-trailer-short-2-635739_2215eeb8.mp3",
    category: "evil_jingle",
    baseGain: 0.56,
    approxDurationSec: 32,
  },
  {
    id: "ritual_trailer",
    title: "Ritual Dread Cue",
    audioUrl:
      "/assets/aistudio/audioatlant-ritual-horror-trailer-30sec-ver2-656364_83bea2e9.mp3",
    category: "trailer",
    baseGain: 0.56,
    approxDurationSec: 28,
  },
];

export const HUNTER_AMBIENCE_TRACKS: HunterAmbienceAsset[] = [
  {
    id: "dark_heartbeat_drone",
    title: "Abyssal Drone",
    audioUrl: "/assets/aistudio/arctsound-horror-576085_f52882ff.mp3",
    baseGain: 0.28,
    approxDurationSec: 19,
  },
  {
    id: "horror_whoosh_intro",
    title: "Hallway Sub Swell",
    audioUrl: "/assets/aistudio/jonasblakewood-horror-intro-654080_97030d8f.mp3",
    baseGain: 0.24,
    approxDurationSec: 14,
  },
  {
    id: "dark_riser_impact",
    title: "Deep Tension Bed",
    audioUrl: "/assets/aistudio/arctsound-horror-intro-615556_7d1c84f3.mp3",
    baseGain: 0.22,
    approxDurationSec: 45,
  },
];

export const HUNTER_ROTATION_MIN_MS = 8000;
export const HUNTER_ROTATION_MAX_MS = 12000;
export const HUNTER_VOICE_GAP_MIN_MS = 2600;
export const HUNTER_VOICE_GAP_MAX_MS = 6200;
