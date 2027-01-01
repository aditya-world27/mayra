export interface YuvahiImageItem {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  category: string;
  src: string;
  aspectHint: string;
  isUserUploaded?: boolean;
  addedAt: string;
}

export interface YuvahiLiveState {
  focusedImageId: string | null;
  liveImageId: string | null;
  isPlaying: boolean;
  intensity: number; // 0 to 100
  motionStyle: "ken-burns" | "breath" | "drift";
}

export const YUVAHI_STATE_STORAGE_KEY = "mayra_yuvahi_state_v1";
export const YUVAHI_USER_IMAGES_STORAGE_KEY = "mayra_yuvahi_user_images_v1";
export const YUVAHI_COMMAND_EVENT = "mayra:yuvahi-command";

export type YuvahiCommandDetail =
  | { action: "open" }
  | { action: "show"; imageNumber: number }
  | { action: "live_on"; imageNumber?: number }
  | { action: "live_off"; imageNumber?: number }
  | { action: "toggle_play" }
  | { action: "reset"; imageNumber?: number }
  | { action: "set_intensity"; intensity: number };

/**
 * Built-in Yuvahi entries registered from the unique uploaded attachments.
 * Note: Screenshot_2026-12-31_21_09_24_dd10165d.png is an exact duplicate of
 * Screenshot_2026-12-31_21_09_21_b6c7edce.png and is intentionally excluded so
 * every entry has a unique asset, ID, and number.
 * Existing project images in /public/images and /src/assets/images are untouched.
 */
export const YUVAHI_BASE_IMAGES: YuvahiImageItem[] = [
  {
    id: "yuvahi-1",
    number: 1,
    title: "DO.er Agent Workspace",
    subtitle: "Dusty plum canvas, warm cream composer, and floating quick rail",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_09_21_b6c7edce.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "yuvahi-2",
    number: 2,
    title: "Carae Obsidian Glow",
    subtitle: "Warm amber atmospheric backdrop with frosted timeline and chat",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_08_45_e9c8c408.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "yuvahi-3",
    number: 3,
    title: "Sofia Performance Bento",
    subtitle: "Editorial serif heading, airy cards, and dark accent focus block",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_09_48_6555e0b4.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "yuvahi-4",
    number: 4,
    title: "Synapse Media Controls",
    subtitle: "Charcoal glass framing with floating preview and precision sliders",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_07_42_e87bd216.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "yuvahi-5",
    number: 5,
    title: "Noola Calm Sanctuary",
    subtitle: "Soft lilac-sky gradient palette and clean rounded glass framing",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_08_58_b428eb44.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "yuvahi-6",
    number: 6,
    title: "Serenya Botanical Grid",
    subtitle: "Balanced multi-card composition with crisp typography and CTA",
    category: "UI Reference",
    src: "/assets/aistudio/Screenshot_2026-12-31_21_08_08_b49529da.png",
    aspectHint: "16:9",
    addedAt: "2026-12-31T00:00:00.000Z",
  },
];

// No image is hardcoded as live; the user explicitly chooses which image to animate.
export const DEFAULT_YUVAHI_LIVE_STATE: YuvahiLiveState = {
  focusedImageId: "yuvahi-1",
  liveImageId: null,
  isPlaying: false,
  intensity: 50,
  motionStyle: "ken-burns",
};

export function loadYuvahiUserImages(): YuvahiImageItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(YUVAHI_USER_IMAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is YuvahiImageItem =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.number === "number" &&
          typeof item.src === "string" &&
          (item.src.startsWith("data:image/") || item.src.startsWith("/") || item.src.startsWith("https://"))
      )
      .slice(0, 24);
  } catch {
    return [];
  }
}

export function saveYuvahiUserImages(items: YuvahiImageItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(YUVAHI_USER_IMAGES_STORAGE_KEY, JSON.stringify(items.slice(0, 24)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getAllYuvahiImages(userImages?: YuvahiImageItem[]): YuvahiImageItem[] {
  const custom = userImages ?? loadYuvahiUserImages();
  const seenIds = new Set<string>();
  const seenSrc = new Set<string>();
  const merged: YuvahiImageItem[] = [];
  for (const item of [...YUVAHI_BASE_IMAGES, ...custom]) {
    if (seenIds.has(item.id) || seenSrc.has(item.src)) continue;
    seenIds.add(item.id);
    seenSrc.add(item.src);
    merged.push({ ...item, number: merged.length + 1 });
  }
  return merged;
}

export function findYuvahiImageByNumber(
  images: YuvahiImageItem[],
  imageNumber: number
): YuvahiImageItem | null {
  if (!Number.isInteger(imageNumber) || imageNumber < 1) return null;
  return images.find((img) => img.number === imageNumber) || null;
}

export function findYuvahiImageById(
  images: YuvahiImageItem[],
  id: string | null | undefined
): YuvahiImageItem | null {
  if (!id) return null;
  return images.find((img) => img.id === id) || null;
}

export function loadYuvahiLiveState(images?: YuvahiImageItem[]): YuvahiLiveState {
  if (typeof window === "undefined") return { ...DEFAULT_YUVAHI_LIVE_STATE };
  try {
    const raw = window.localStorage.getItem(YUVAHI_STATE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_YUVAHI_LIVE_STATE };
    const parsed = JSON.parse(raw) as Partial<YuvahiLiveState>;
    const validIds = new Set((images ?? getAllYuvahiImages()).map((img) => img.id));
    const focused =
      typeof parsed.focusedImageId === "string" && validIds.has(parsed.focusedImageId)
        ? parsed.focusedImageId
        : DEFAULT_YUVAHI_LIVE_STATE.focusedImageId;
    const live =
      typeof parsed.liveImageId === "string" && validIds.has(parsed.liveImageId)
        ? parsed.liveImageId
        : null;
    const intensity =
      typeof parsed.intensity === "number" && Number.isFinite(parsed.intensity)
        ? Math.max(0, Math.min(100, Math.round(parsed.intensity)))
        : DEFAULT_YUVAHI_LIVE_STATE.intensity;
    const motionStyle =
      parsed.motionStyle === "breath" || parsed.motionStyle === "drift" || parsed.motionStyle === "ken-burns"
        ? parsed.motionStyle
        : "ken-burns";
    return {
      focusedImageId: focused,
      liveImageId: live,
      isPlaying: Boolean(live && parsed.isPlaying),
      intensity,
      motionStyle,
    };
  } catch {
    return { ...DEFAULT_YUVAHI_LIVE_STATE };
  }
}

export function saveYuvahiLiveState(state: YuvahiLiveState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(YUVAHI_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function registerYuvahiUserImage(
  existingUserImages: YuvahiImageItem[],
  params: { title: string; subtitle?: string; src: string; category?: string }
): { ok: boolean; item?: YuvahiImageItem; allUserImages: YuvahiImageItem[]; error?: string } {
  const src = String(params.src || "").trim();
  if (!src || !(src.startsWith("data:image/") || src.startsWith("/") || src.startsWith("https://"))) {
    return { ok: false, allUserImages: existingUserImages, error: "Invalid image source." };
  }
  const currentAll = getAllYuvahiImages(existingUserImages);
  if (currentAll.some((img) => img.src === src)) {
    return { ok: false, allUserImages: existingUserImages, error: "This image is already in Yuvahi." };
  }
  const nextNumber = currentAll.length + 1;
  const uniqueId = `yuvahi-${nextNumber}-${Date.now().toString(36).slice(-4)}`;
  const item: YuvahiImageItem = {
    id: uniqueId,
    number: nextNumber,
    title: params.title.trim().slice(0, 60) || `Yuvahi Image ${nextNumber}`,
    subtitle: params.subtitle?.trim().slice(0, 140) || "Added directly to your Yuvahi collection",
    category: params.category?.trim() || "Personal Upload",
    src,
    aspectHint: "auto",
    isUserUploaded: true,
    addedAt: new Date().toISOString(),
  };
  const nextUserImages = [...existingUserImages, item];
  saveYuvahiUserImages(nextUserImages);
  return { ok: true, item, allUserImages: nextUserImages };
}
