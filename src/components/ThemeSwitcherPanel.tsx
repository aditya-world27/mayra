import React from "react";
import { Check, Moon, Sun } from "lucide-react";
import { StudioConfig, ThemeId } from "../types/mayra";
import {
  CLASSIC_THEME_IDS,
  FEATURED_THEME_IDS,
  THEME_DEFINITIONS,
} from "../styles/themes";

interface ThemeSwitcherPanelProps {
  studio: StudioConfig;
  onSelectTheme: (theme: ThemeId, preferredMode?: "dark" | "light") => void;
  onToggleLightDark: () => void;
}

export const ThemeSwitcherPanel: React.FC<ThemeSwitcherPanelProps> = ({
  studio,
  onSelectTheme,
  onToggleLightDark,
}) => {
  const renderCard = (tid: ThemeId, featured: boolean) => {
    const def = THEME_DEFINITIONS[tid];
    const active = studio.theme === tid;
    const previewMode = active
      ? studio.isLight
        ? "light"
        : "dark"
      : def.preferredMode || (studio.isLight ? "light" : "dark");
    const pal = previewMode === "light" ? def.light : def.dark;
    const canvas = pal.canvasBackground || pal.bgCanvas;

    return (
      <button
        key={tid}
        type="button"
        onClick={() => onSelectTheme(tid, def.preferredMode)}
        aria-pressed={active}
        className={`group text-left overflow-hidden cursor-pointer border transition-all duration-200 ${
          featured ? "flex flex-col" : "p-3 flex flex-col gap-2"
        }`}
        style={{
          borderRadius: "calc(var(--m-radius) + 2px)",
          borderColor: active ? "var(--m-accent)" : "var(--m-border)",
          backgroundColor: active ? "var(--m-accent-soft)" : "var(--m-card)",
          boxShadow: active
            ? "0 0 0 1px var(--m-accent), var(--m-shadow)"
            : "var(--m-shadow)",
        }}
      >
        {featured ? (
          <>
            {/* Live visual preview surface */}
            <div
              className="relative w-full h-36 p-3.5 flex flex-col justify-between overflow-hidden"
              style={{ background: canvas }}
            >
              {def.previewImage && (
                <img
                  src={def.previewImage}
                  alt={def.name}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover opacity-22 transition-transform duration-500 group-hover:scale-[1.04]"
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, transparent 0%, ${pal.bgCanvas}99 100%)`,
                }}
              />

              {/* Top mini chrome bar */}
              <div className="relative flex items-center justify-between gap-2">
                <span
                  className="text-[10px] font-medium px-2 py-0.5 border"
                  style={{
                    borderRadius: "9999px",
                    backgroundColor: pal.bgPanel,
                    borderColor: pal.borderColor,
                    color: pal.textPrimary,
                    backdropFilter: "blur(10px)",
                  }}
                >
                  {def.mood || (previewMode === "light" ? "Light" : "Dark")}
                </span>
                {active && (
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shadow-sm"
                    style={{
                      background: pal.btnBg || pal.accentPrimary,
                      color: pal.btnText || "#FFFFFF",
                    }}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                )}
              </div>

              {/* Mini frosted workspace card specimen */}
              <div
                className="relative p-2.5 border flex items-end justify-between gap-2"
                style={{
                  borderRadius: "10px",
                  backgroundColor: pal.bgPanel,
                  borderColor: pal.borderColor,
                  backdropFilter: "blur(14px)",
                  boxShadow: "0 10px 24px -16px rgba(0,0,0,0.45)",
                }}
              >
                <div className="min-w-0">
                  <div
                    className="text-sm font-semibold leading-tight truncate"
                    style={{
                      color: pal.textPrimary,
                      fontFamily: pal.displayFont || "inherit",
                    }}
                  >
                    MAYRA Studio
                  </div>
                  <div
                    className="text-[10px] truncate mt-0.5"
                    style={{ color: pal.textMuted }}
                  >
                    नमस्ते · Ready to assist
                  </div>
                </div>
                <span
                  className="px-2 py-1 text-[10px] font-semibold shrink-0"
                  style={{
                    borderRadius: "7px",
                    background: pal.btnBg || pal.accentPrimary,
                    color: pal.btnText || "#FFFFFF",
                    border: pal.btnBorder ? `1px solid ${pal.btnBorder}` : undefined,
                  }}
                >
                  Ask
                </span>
              </div>
            </div>

            {/* Metadata footer */}
            <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{def.name}</span>
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/10"
                      style={{ backgroundColor: pal.accentPrimary }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/10"
                      style={{ backgroundColor: pal.accentSecondary }}
                    />
                  </div>
                </div>
                <p
                  className="text-[11px] leading-relaxed mt-1"
                  style={{ color: "var(--m-muted)" }}
                >
                  {def.subtitle}
                </p>
              </div>
              {def.inspirationLabel && (
                <div
                  className="text-[10px] pt-2 mt-1 border-t flex items-center justify-between"
                  style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}
                >
                  <span>{def.inspirationLabel}</span>
                  <span style={{ color: active ? "var(--m-accent)" : undefined }}>
                    {active ? "Active" : "Apply"}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                  style={{
                    background: `linear-gradient(135deg, ${pal.bgCanvas} 0%, ${def.badgeColor} 100%)`,
                  }}
                />
                <span className="text-xs font-semibold truncate">{def.name}</span>
              </div>
              {active && (
                <Check className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
              )}
            </div>
            <p className="text-[10px] leading-snug line-clamp-2" style={{ color: "var(--m-muted)" }}>
              {def.subtitle}
            </p>
          </>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Themes &amp; Visual Language</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
            Choose from 6 new reference-crafted design systems or any preserved classic theme. Switches instantly without reload and persists automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleLightDark}
          className="mayra-panel px-3.5 py-2 text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          {studio.isLight ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Featured New Themes */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-medium" style={{ color: "var(--m-muted)" }}>
          Signature Collection ({FEATURED_THEME_IDS.length} New Design Systems)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {FEATURED_THEME_IDS.map((tid) => renderCard(tid, true))}
        </div>
      </div>

      {/* Preserved Classic Themes */}
      <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
        <div className="text-[11px] font-medium" style={{ color: "var(--m-muted)" }}>
          Preserved Classic Themes ({CLASSIC_THEME_IDS.length})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {CLASSIC_THEME_IDS.map((tid) => renderCard(tid, false))}
        </div>
      </div>
    </div>
  );
};
