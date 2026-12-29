import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Download,
  LayoutGrid,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Undo2,
  Upload,
} from "lucide-react";
import {
  CustomColorPreset,
  PageId,
  StudioConfig,
} from "../types/mayra";
import {
  COVER_GALLERY,
  DEFAULT_COLOR_PRESETS,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_STUDIO_CONFIG,
} from "../styles/themes";

interface CustomizationStudioProps {
  studio: StudioConfig;
  onApplyStudio: (next: StudioConfig) => void;
  onSaveStudio: (nextStudio: StudioConfig) => void;
  onResetStudio: () => void;
  onNavigate: (page: PageId) => void;
  onOpenSettingsAppearance?: () => void;
  embedded?: boolean;
}

const NAV_CUSTOMIZE_ITEMS: Array<{ id: PageId; defaultLabel: string }> = [
  { id: "dashboard", defaultLabel: "Dashboard" },
  { id: "chat", defaultLabel: "Active Chat" },
  { id: "voice", defaultLabel: "Voice Mode" },
  { id: "history", defaultLabel: "Chat History" },
  { id: "memory", defaultLabel: "Memory" },
  { id: "projects", defaultLabel: "Projects" },
  { id: "myday", defaultLabel: "01. My Day" },
  { id: "goals", defaultLabel: "02. Goals & Roadmap" },
  { id: "activity", defaultLabel: "03. Smart Activity" },
  { id: "productivity", defaultLabel: "04. Productivity" },
  { id: "linux", defaultLabel: "05. Linux Desktop" },
  { id: "learning", defaultLabel: "06. Learning Center" },
  { id: "intelligence", defaultLabel: "07. Intelligence" },
  { id: "automation", defaultLabel: "08. Automation" },
  { id: "files", defaultLabel: "09. Files & Knowledge" },
  { id: "commands", defaultLabel: "10. Command Center" },
];

const ICON_OPTIONS = [
  "default",
  "CalendarCheck",
  "Target",
  "Activity",
  "Timer",
  "Terminal",
  "GraduationCap",
  "Brain",
  "Workflow",
  "FolderOpen",
  "Zap",
  "LayoutGrid",
  "MessageSquare",
  "AudioLines",
  "Sparkles",
  "Shield",
];

export const CustomizationStudio: React.FC<CustomizationStudioProps> = ({
  studio,
  onApplyStudio,
  onSaveStudio,
  onResetStudio,
  onNavigate,
  onOpenSettingsAppearance,
  embedded = false,
}) => {
  const [draftStudio, setDraftStudio] = useState<StudioConfig>(studio);
  const [undoStack, setUndoStack] = useState<StudioConfig[]>([]);
  const [redoStack, setRedoStack] = useState<StudioConfig[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [presetName, setPresetName] = useState("");

  useEffect(() => {
    setDraftStudio(studio);
  }, [studio]);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 2600);
  };

  const readImageFile = (file: File, cb: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = String(ev.target?.result || "");
      if (res) cb(res);
    };
    reader.readAsDataURL(file);
  };

  const commitStudio = (next: StudioConfig, recordHistory = true) => {
    if (recordHistory) {
      setUndoStack((prev) => [...prev.slice(-39), draftStudio]);
      setRedoStack([]);
    }
    setDraftStudio(next);
    onApplyStudio(next);
  };

  const updateStudio = (patch: Partial<StudioConfig>) => {
    commitStudio({ ...draftStudio, ...patch });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-39), draftStudio]);
    setDraftStudio(prev);
    onApplyStudio(prev);
    showToast("Undid last layout change.");
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), draftStudio]);
    setDraftStudio(next);
    onApplyStudio(next);
    showToast("Redid layout change.");
  };

  const handleSave = () => {
    onSaveStudio(draftStudio);
    showToast("Layout & visual tokens saved.");
  };

  const handleReset = () => {
    onResetStudio();
    setUndoStack((prev) => [...prev.slice(-39), draftStudio]);
    setRedoStack([]);
    setDraftStudio(DEFAULT_STUDIO_CONFIG);
    showToast("Reset layout & studio tokens to defaults.");
  };

  const resetColorsOnly = () => {
    updateStudio({
      customAccent: "",
      customGradientEnd: "",
      customBgColor: "",
      customCardColor: "",
      customTextColor: "",
      customMutedColor: "",
      customBorderColor: "",
      customHoverColor: "",
      shadowIntensity: DEFAULT_STUDIO_CONFIG.shadowIntensity,
    });
    showToast("Custom color overrides cleared.");
  };

  const resetImagesOnly = () => {
    updateStudio({
      coverImage: DEFAULT_STUDIO_CONFIG.coverImage,
      backgroundImage: "",
      bgOpacity: DEFAULT_STUDIO_CONFIG.bgOpacity,
      heroHeightPx: DEFAULT_STUDIO_CONFIG.heroHeightPx,
      heroWidthPct: DEFAULT_STUDIO_CONFIG.heroWidthPct,
      heroImageMode: DEFAULT_STUDIO_CONFIG.heroImageMode,
      heroImageFit: DEFAULT_STUDIO_CONFIG.heroImageFit,
      heroImagePos: DEFAULT_STUDIO_CONFIG.heroImagePos,
      heroImageZoom: 100,
      heroImagePanX: 50,
      heroImagePanY: 50,
      heroImageOpacity: 1,
      heroOverlayOpacity: 0.72,
    });
    showToast("Banner & wallpaper settings reset.");
  };

  const resetTypographyOnly = () => {
    updateStudio({
      fontSizePx: DEFAULT_STUDIO_CONFIG.fontSizePx,
      fontWeight: DEFAULT_STUDIO_CONFIG.fontWeight,
      textAlign: DEFAULT_STUDIO_CONFIG.textAlign,
      headingScale: DEFAULT_STUDIO_CONFIG.headingScale,
      lineHeight: DEFAULT_STUDIO_CONFIG.lineHeight,
    });
    showToast("Typography scale reset.");
  };

  const resetChromeLayoutOnly = () => {
    updateStudio({
      sidebarWidthPx: DEFAULT_STUDIO_CONFIG.sidebarWidthPx,
      headerHeightPx: DEFAULT_STUDIO_CONFIG.headerHeightPx,
      headerStyle: DEFAULT_STUDIO_CONFIG.headerStyle,
      buttonSize: DEFAULT_STUDIO_CONFIG.buttonSize,
      buttonStyle: DEFAULT_STUDIO_CONFIG.buttonStyle,
      inputStyle: DEFAULT_STUDIO_CONFIG.inputStyle,
      composerPaddingPx: DEFAULT_STUDIO_CONFIG.composerPaddingPx,
      orbSizePx: DEFAULT_STUDIO_CONFIG.orbSizePx,
      orbStyle: DEFAULT_STUDIO_CONFIG.orbStyle,
      separatorStyle: DEFAULT_STUDIO_CONFIG.separatorStyle,
      gridColumns: DEFAULT_STUDIO_CONFIG.gridColumns,
      gridGapPx: DEFAULT_STUDIO_CONFIG.gridGapPx,
      cardOpacity: DEFAULT_STUDIO_CONFIG.cardOpacity,
      cardPaddingPx: DEFAULT_STUDIO_CONFIG.cardPaddingPx,
      cardMarginPx: DEFAULT_STUDIO_CONFIG.cardMarginPx,
      radiusPx: DEFAULT_STUDIO_CONFIG.radiusPx,
      borderWidth: DEFAULT_STUDIO_CONFIG.borderWidth,
      navLabelOverrides: {},
      navIconOverrides: {},
    });
    showToast("Layout & chrome controls reset.");
  };

  const exportLayoutJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      studio: draftStudio,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mayra-studio-layout.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported studio layout JSON.");
  };

  const importLayoutJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || "{}")) as {
          studio?: Partial<StudioConfig>;
        };
        if (parsed.studio && typeof parsed.studio === "object") {
          const mergedStudio: StudioConfig = { ...DEFAULT_STUDIO_CONFIG, ...parsed.studio };
          commitStudio(mergedStudio);
          showToast("Imported studio layout cleanly.");
        }
      } catch {
        showToast("Invalid studio JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const applyColorPreset = (preset: CustomColorPreset) => {
    updateStudio({
      customBgColor: preset.bg,
      customCardColor: preset.card,
      customTextColor: preset.text,
      customMutedColor: preset.muted,
      customAccent: preset.accent,
      customGradientEnd: preset.accent2,
      customBorderColor: preset.border,
    });
    showToast(`Applied "${preset.name}" custom tokens.`);
  };

  const saveCurrentColorPreset = () => {
    const name = presetName.trim() || `Preset ${(draftStudio.customColorPresets?.length || 0) + 1}`;
    const newPreset: CustomColorPreset = {
      id: `cp-${Date.now()}`,
      name,
      bg: draftStudio.customBgColor || "#09090C",
      card: draftStudio.customCardColor || "#14141A",
      text: draftStudio.customTextColor || "#FAF6EB",
      muted: draftStudio.customMutedColor || "#B6AA8E",
      accent: draftStudio.customAccent || "#D4AF37",
      accent2: draftStudio.customGradientEnd || "#F3E5AB",
      border: draftStudio.customBorderColor || "rgba(212,175,55,0.28)",
    };
    updateStudio({
      customColorPresets: [newPreset, ...(draftStudio.customColorPresets || DEFAULT_COLOR_PRESETS)],
    });
    setPresetName("");
    showToast(`Saved preset "${name}".`);
  };

  const presets = draftStudio.customColorPresets?.length
    ? draftStudio.customColorPresets
    : DEFAULT_COLOR_PRESETS;

  return (
    <div className={embedded ? "space-y-4" : "h-full overflow-y-auto pr-1 space-y-5"}>
      {/* Header */}
      <div
        className={`mayra-card p-4 flex flex-wrap items-center justify-between gap-3 ${
          embedded ? "" : "sticky top-0 z-20 backdrop-blur-xl"
        }`}
      >
        <div>
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Customization Studio · Layout, Widgets &amp; Banners</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Fine-tune dashboard grid geometry, banners, surface tokens, and sidebar labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {statusMsg && (
            <span className="text-xs text-emerald-400 font-medium mr-2">{statusMsg}</span>
          )}
          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Widget Grid</span>
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={() => (onOpenSettingsAppearance ? onOpenSettingsAppearance() : onNavigate("settings"))}
              className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Theme Settings</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Redo</span>
          </button>
          <button
            type="button"
            onClick={exportLayoutJson}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <label className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
            <input type="file" accept="application/json" onChange={importLayoutJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleSave}
            className="mayra-accent-btn mayra-btn-sized font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Apply &amp; Save</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer text-rose-400"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* 1. Fine-Grained Color Overrides, Shadows & Presets */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">1. Custom Surface Tokens, Shadows &amp; Color Presets</h3>
          <button
            type="button"
            onClick={resetColorsOnly}
            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
          >
            Clear Custom Overrides
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            { label: "Background", key: "customBgColor" as const, fallback: "#09090C" },
            { label: "Card", key: "customCardColor" as const, fallback: "#14141A" },
            { label: "Text", key: "customTextColor" as const, fallback: "#FAF6EB" },
            { label: "Muted Text", key: "customMutedColor" as const, fallback: "#B6AA8E" },
            { label: "Accent", key: "customAccent" as const, fallback: "#D4AF37" },
            { label: "Gradient End", key: "customGradientEnd" as const, fallback: "#F3E5AB" },
            { label: "Border", key: "customBorderColor" as const, fallback: "#D4AF37" },
            { label: "Hover", key: "customHoverColor" as const, fallback: "#2B2414" },
          ].map((cp) => (
            <div key={cp.key} className="mayra-panel p-2 space-y-1">
              <div className="text-[10px] truncate" style={{ color: "var(--m-muted)" }}>
                {cp.label}
              </div>
              <div className="flex items-center justify-between gap-1">
                <input
                  type="color"
                  value={draftStudio[cp.key] || cp.fallback}
                  onChange={(e) => updateStudio({ [cp.key]: e.target.value })}
                  className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                />
                {draftStudio[cp.key] && (
                  <button
                    type="button"
                    onClick={() => updateStudio({ [cp.key]: "" })}
                    className="text-[10px] text-rose-400 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center pt-1">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Shadow Intensity</span>
              <span className="font-mono-tabular">{draftStudio.shadowIntensity ?? 35}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={draftStudio.shadowIntensity ?? 35}
              onChange={(e) => updateStudio({ shadowIntensity: Number(e.target.value) })}
              className="w-full"
              style={{ accentColor: "var(--m-accent)" }}
            />
          </div>

          <div className="flex items-end gap-1.5">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Save color preset name..."
              className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={saveCurrentColorPreset}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer shrink-0"
            >
              Save Preset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyColorPreset(p)}
              className="mayra-panel px-3 py-1.5 text-[11px] font-semibold flex items-center gap-2 cursor-pointer"
            >
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.accent }} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Images, Banners, Crop, Zoom & Pan */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">2. Images, Banners, Crop, Zoom &amp; Overlay</h3>
          <button
            type="button"
            onClick={resetImagesOnly}
            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
          >
            Reset Images
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {COVER_GALLERY.map((preset) => {
            const active = draftStudio.coverImage === preset.url;
            const isGrad = preset.url.startsWith("linear-gradient");
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => updateStudio({ coverImage: preset.url })}
                className="rounded-xl overflow-hidden border text-left cursor-pointer"
                style={{ borderColor: active ? "var(--m-accent)" : "var(--m-border)" }}
              >
                <div
                  className="h-14 w-full bg-cover bg-center"
                  style={isGrad ? { background: preset.url } : { backgroundImage: `url(${preset.url})` }}
                />
                <div className="px-2 py-1 text-[10px] font-semibold truncate">{preset.label}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <label className="mayra-panel p-3 flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Upload Hero Cover</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readImageFile(file, (url) => updateStudio({ coverImage: url }));
              }}
              className="hidden"
            />
          </label>

          <label className="mayra-panel p-3 flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Upload Workspace Wallpaper</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readImageFile(file, (url) => updateStudio({ backgroundImage: url }));
              }}
              className="hidden"
            />
          </label>

          <div className="mayra-panel p-2.5 space-y-1">
            <div className="flex justify-between text-[11px]">
              <span>Wallpaper Opacity</span>
              <span className="font-mono-tabular">{Math.round(draftStudio.bgOpacity * 100)}%</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="0.05"
                max="0.7"
                step="0.05"
                value={draftStudio.bgOpacity}
                onChange={(e) => updateStudio({ bgOpacity: Number(e.target.value) })}
                className="flex-1"
                style={{ accentColor: "var(--m-accent)" }}
              />
              {draftStudio.backgroundImage && (
                <button
                  type="button"
                  onClick={() => updateStudio({ backgroundImage: "" })}
                  className="text-[11px] text-rose-400 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Hero Height</span>
              <span className="font-mono-tabular">{draftStudio.heroHeightPx ?? 290}px</span>
            </div>
            <input
              type="range"
              min="200"
              max="540"
              step="10"
              value={draftStudio.heroHeightPx ?? 290}
              onChange={(e) => updateStudio({ heroHeightPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Hero Width</span>
              <span className="font-mono-tabular">{draftStudio.heroWidthPct ?? 100}%</span>
            </div>
            <input
              type="range"
              min="60"
              max="100"
              step="5"
              value={draftStudio.heroWidthPct ?? 100}
              onChange={(e) => updateStudio({ heroWidthPct: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Image Zoom</span>
              <span className="font-mono-tabular">{draftStudio.heroImageZoom ?? 100}%</span>
            </div>
            <input
              type="range"
              min="100"
              max="200"
              step="5"
              value={draftStudio.heroImageZoom ?? 100}
              onChange={(e) => updateStudio({ heroImageZoom: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Crop Pan X / Y</span>
              <span className="font-mono-tabular">
                {draftStudio.heroImagePanX ?? 50}% / {draftStudio.heroImagePanY ?? 50}%
              </span>
            </div>
            <div className="flex gap-1.5">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={draftStudio.heroImagePanX ?? 50}
                onChange={(e) => updateStudio({ heroImagePanX: Number(e.target.value) })}
                className="w-1/2"
              />
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={draftStudio.heroImagePanY ?? 50}
                onChange={(e) => updateStudio({ heroImagePanY: Number(e.target.value) })}
                className="w-1/2"
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Overlay Scrim</span>
              <span className="font-mono-tabular">{Math.round((draftStudio.heroOverlayOpacity ?? 0.72) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.95"
              step="0.05"
              value={draftStudio.heroOverlayOpacity ?? 0.72}
              onChange={(e) => updateStudio({ heroOverlayOpacity: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Display Mode</label>
            <select
              value={draftStudio.heroImageMode ?? "full"}
              onChange={(e) => updateStudio({ heroImageMode: e.target.value as StudioConfig["heroImageMode"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="full">Full Banner</option>
              <option value="partial">Partial Split</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Object Fit</label>
            <select
              value={draftStudio.heroImageFit ?? "cover"}
              onChange={(e) => updateStudio({ heroImageFit: e.target.value as StudioConfig["heroImageFit"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="cover">Cover</option>
              <option value="contain">Contain</option>
              <option value="fill">Fill</option>
            </select>
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Image Opacity</span>
              <span className="font-mono-tabular">{Math.round((draftStudio.heroImageOpacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={draftStudio.heroImageOpacity ?? 1}
              onChange={(e) => updateStudio({ heroImageOpacity: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Hero Text Size</label>
            <select
              value={draftStudio.heroTextSize ?? "lg"}
              onChange={(e) => updateStudio({ heroTextSize: e.target.value as StudioConfig["heroTextSize"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="sm">Small</option>
              <option value="md">Medium</option>
              <option value="lg">Large</option>
              <option value="xl">Extra Large</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Cards, Grid & Fine Typography */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">3. Dashboard Cards, Grid &amp; Fine Typography</h3>
          <div className="flex items-center gap-3">
            <button type="button" onClick={resetTypographyOnly} className="text-[11px] text-rose-400 hover:underline cursor-pointer">
              Reset Typography
            </button>
            <button
              type="button"
              onClick={() => updateStudio({ widgets: DEFAULT_DASHBOARD_WIDGETS })}
              className="text-[11px] text-rose-400 hover:underline cursor-pointer"
            >
              Reset Widgets
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Grid Columns</span>
              <span className="font-mono-tabular">{draftStudio.gridColumns ?? 4}</span>
            </div>
            <input
              type="range"
              min="1"
              max="4"
              step="1"
              value={draftStudio.gridColumns ?? 4}
              onChange={(e) => updateStudio({ gridColumns: Number(e.target.value) as 1 | 2 | 3 | 4 })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Grid Gap</span>
              <span className="font-mono-tabular">{draftStudio.gridGapPx ?? 14}px</span>
            </div>
            <input
              type="range"
              min="6"
              max="28"
              step="2"
              value={draftStudio.gridGapPx ?? 14}
              onChange={(e) => updateStudio({ gridGapPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Corner Radius</span>
              <span className="font-mono-tabular">{draftStudio.radiusPx ?? 14}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="28"
              step="2"
              value={draftStudio.radiusPx ?? 14}
              onChange={(e) => updateStudio({ radiusPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Card Padding</span>
              <span className="font-mono-tabular">{draftStudio.cardPaddingPx ?? 16}px</span>
            </div>
            <input
              type="range"
              min="8"
              max="28"
              step="2"
              value={draftStudio.cardPaddingPx ?? 16}
              onChange={(e) => updateStudio({ cardPaddingPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Card Opacity</span>
              <span className="font-mono-tabular">{Math.round((draftStudio.cardOpacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1"
              step="0.05"
              value={draftStudio.cardOpacity ?? 1}
              onChange={(e) => updateStudio({ cardOpacity: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Border Width</label>
            <select
              value={draftStudio.borderWidth}
              onChange={(e) => updateStudio({ borderWidth: Number(e.target.value) as 1 | 2 | 3 })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value={1}>1px Hairline</option>
              <option value={2}>2px Crisp</option>
              <option value={3}>3px Bold</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Font Size</span>
              <span className="font-mono-tabular">{draftStudio.fontSizePx ?? 14}px</span>
            </div>
            <input
              type="range"
              min="12"
              max="18"
              step="0.5"
              value={draftStudio.fontSizePx ?? 14}
              onChange={(e) => updateStudio({ fontSizePx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Font Weight</label>
            <select
              value={draftStudio.fontWeight ?? 500}
              onChange={(e) => updateStudio({ fontWeight: Number(e.target.value) as 400 | 500 | 600 | 700 })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value={400}>Regular (400)</option>
              <option value={500}>Medium (500)</option>
              <option value={600}>Semibold (600)</option>
              <option value={700}>Bold (700)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Text Align</label>
            <select
              value={draftStudio.textAlign ?? "left"}
              onChange={(e) => updateStudio({ textAlign: e.target.value as StudioConfig["textAlign"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Heading Scale</span>
              <span className="font-mono-tabular">{(draftStudio.headingScale ?? 1).toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.85"
              max="1.35"
              step="0.05"
              value={draftStudio.headingScale ?? 1}
              onChange={(e) => updateStudio({ headingScale: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Line Spacing</span>
              <span className="font-mono-tabular">{(draftStudio.lineHeight ?? 1.5).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="1.25"
              max="1.9"
              step="0.05"
              value={draftStudio.lineHeight ?? 1.5}
              onChange={(e) => updateStudio({ lineHeight: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* 4. Component Chrome & Layout Dimensions */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">4. Layout Chrome, Buttons, Composer &amp; Voice Orb Visuals</h3>
          <button
            type="button"
            onClick={resetChromeLayoutOnly}
            className="text-[11px] text-rose-400 hover:underline cursor-pointer"
          >
            Reset Chrome
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Sidebar Width</span>
              <span className="font-mono-tabular">{draftStudio.sidebarWidthPx ?? 256}px</span>
            </div>
            <input
              type="range"
              min="200"
              max="340"
              step="4"
              value={draftStudio.sidebarWidthPx ?? 256}
              onChange={(e) => updateStudio({ sidebarWidthPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Header Height</span>
              <span className="font-mono-tabular">{draftStudio.headerHeightPx ?? 52}px</span>
            </div>
            <input
              type="range"
              min="44"
              max="84"
              step="2"
              value={draftStudio.headerHeightPx ?? 52}
              onChange={(e) => updateStudio({ headerHeightPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Voice Orb Visual Size</span>
              <span className="font-mono-tabular">{draftStudio.orbSizePx ?? 64}px</span>
            </div>
            <input
              type="range"
              min="48"
              max="104"
              step="4"
              value={draftStudio.orbSizePx ?? 64}
              onChange={(e) => updateStudio({ orbSizePx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Composer Padding</span>
              <span className="font-mono-tabular">{draftStudio.composerPaddingPx ?? 8}px</span>
            </div>
            <input
              type="range"
              min="4"
              max="20"
              step="2"
              value={draftStudio.composerPaddingPx ?? 8}
              onChange={(e) => updateStudio({ composerPaddingPx: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Button Size</label>
            <select
              value={draftStudio.buttonSize ?? "md"}
              onChange={(e) => updateStudio({ buttonSize: e.target.value as StudioConfig["buttonSize"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="sm">Compact</option>
              <option value="md">Standard</option>
              <option value="lg">Large</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Button Style</label>
            <select
              value={draftStudio.buttonStyle ?? "gradient"}
              onChange={(e) => updateStudio({ buttonStyle: e.target.value as StudioConfig["buttonStyle"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="gradient">Gold/Accent Gradient</option>
              <option value="solid">Solid Fill</option>
              <option value="outline">Outlined</option>
              <option value="glass">Frosted Soft</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Input Field Style</label>
            <select
              value={draftStudio.inputStyle ?? "default"}
              onChange={(e) => updateStudio({ inputStyle: e.target.value as StudioConfig["inputStyle"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="default">Standard Frame</option>
              <option value="glass">Frosted Glass</option>
              <option value="underlined">Minimal Underlined</option>
              <option value="pill">Pill Composer</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Orb Visual Style</label>
            <select
              value={draftStudio.orbStyle ?? "pulse"}
              onChange={(e) => updateStudio({ orbStyle: e.target.value as StudioConfig["orbStyle"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="pulse">Aura Pulse</option>
              <option value="ring">Harmonic Ring</option>
              <option value="minimal">Minimal Core</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Header Style</label>
            <select
              value={draftStudio.headerStyle ?? "glass"}
              onChange={(e) => updateStudio({ headerStyle: e.target.value as StudioConfig["headerStyle"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="glass">Glass</option>
              <option value="solid">Solid Card</option>
              <option value="minimal">Minimal</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>Border Separator</label>
            <select
              value={draftStudio.separatorStyle ?? "hairline"}
              onChange={(e) => updateStudio({ separatorStyle: e.target.value as StudioConfig["separatorStyle"] })}
              className="mayra-input w-full px-2.5 py-1.5 text-xs"
            >
              <option value="hairline">Solid Hairline</option>
              <option value="glow">Accent Glow</option>
              <option value="dashed">Dashed</option>
              <option value="none">None</option>
            </select>
          </div>
        </div>
      </div>

      {/* 5. Sidebar Navigation Labels & Icon Overrides */}
      <div className="mayra-card p-5 space-y-3">
        <h3 className="text-sm font-bold">5. Sidebar Navigation Labels &amp; Icon Overrides</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {NAV_CUSTOMIZE_ITEMS.map((item) => (
            <div key={item.id} className="mayra-panel p-2 flex items-center gap-1.5">
              <input
                type="text"
                value={draftStudio.navLabelOverrides?.[item.id] ?? ""}
                onChange={(e) =>
                  updateStudio({
                    navLabelOverrides: {
                      ...(draftStudio.navLabelOverrides || {}),
                      [item.id]: e.target.value,
                    },
                  })
                }
                placeholder={item.defaultLabel}
                className="mayra-input flex-1 min-w-0 px-2 py-1 text-[11px]"
              />
              <select
                value={draftStudio.navIconOverrides?.[item.id] || "default"}
                onChange={(e) =>
                  updateStudio({
                    navIconOverrides: {
                      ...(draftStudio.navIconOverrides || {}),
                      [item.id]: e.target.value === "default" ? "" : e.target.value,
                    },
                  })
                }
                className="mayra-input w-24 px-1.5 py-1 text-[10px]"
              >
                {ICON_OPTIONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Hands-Free Voice Mode Orb */}
      <div className="mayra-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">6. Hands-Free Voice Orb</h3>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Configure voice synthesis, wake cues, and launch the glowing blue hands-free Voice Mode orb.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("voice")}
          className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer"
          style={{ color: "var(--m-accent)" }}
        >
          Open Voice Mode
        </button>
      </div>
    </div>
  );
};
