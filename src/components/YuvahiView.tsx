import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ImagePlus,
  Info,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  YUVAHI_COMMAND_EVENT,
  YuvahiCommandDetail,
  YuvahiImageItem,
  YuvahiLiveState,
  findYuvahiImageById,
  findYuvahiImageByNumber,
  getAllYuvahiImages,
  loadYuvahiLiveState,
  loadYuvahiUserImages,
  registerYuvahiUserImage,
  saveYuvahiLiveState,
  saveYuvahiUserImages,
} from "../data/yuvahiGallery";

interface YuvahiViewProps {
  onSpeak?: (text: string) => void;
}

const YuvahiSafeImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ src, alt, className, style }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center"
        style={{
          background:
            "radial-gradient(circle at 30% 25%, var(--m-accent-soft), transparent 60%), var(--m-card)",
          color: "var(--m-muted)",
        }}
      >
        <Sparkles className="w-6 h-6 opacity-60" style={{ color: "var(--m-accent)" }} />
        <span className="text-xs font-medium">{alt}</span>
        <span className="text-[11px] opacity-75">Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
};

export const YuvahiView: React.FC<YuvahiViewProps> = ({ onSpeak }) => {
  const [userImages, setUserImages] = useState<YuvahiImageItem[]>(() => loadYuvahiUserImages());
  const allImages = useMemo(() => getAllYuvahiImages(userImages), [userImages]);
  const [liveState, setLiveState] = useState<YuvahiLiveState>(() =>
    loadYuvahiLiveState(getAllYuvahiImages(loadYuvahiUserImages()))
  );
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const focusedImage =
    findYuvahiImageById(allImages, liveState.focusedImageId) || allImages[0] || null;
  const isFocusedLive = Boolean(focusedImage && liveState.liveImageId === focusedImage.id);
  const isFocusedAnimating = isFocusedLive && liveState.isPlaying && liveState.intensity > 0;

  useEffect(() => {
    saveYuvahiLiveState(liveState);
  }, [liveState]);

  const showToast = (msg: string) => {
    setNotice(msg);
  };

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Listen to real voice commands dispatched from App.tsx
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<YuvahiCommandDetail>).detail;
      if (!detail) return;
      const latestImages = getAllYuvahiImages(loadYuvahiUserImages());

      if (detail.action === "show") {
        const target = findYuvahiImageByNumber(latestImages, detail.imageNumber);
        if (!target) {
          showToast(`Image ${detail.imageNumber} nahi mili (1–${latestImages.length} available).`);
          return;
        }
        setLiveState((prev) => ({ ...prev, focusedImageId: target.id }));
        showToast(`Showing Image ${target.number}: ${target.title}`);
        return;
      }

      if (detail.action === "live_on") {
        const target = detail.imageNumber
          ? findYuvahiImageByNumber(latestImages, detail.imageNumber)
          : findYuvahiImageById(latestImages, liveState.focusedImageId) || latestImages[0];
        if (!target) {
          showToast(`Image ${detail.imageNumber ?? ""} nahi mili (1–${latestImages.length} available).`);
          return;
        }
        setLiveState((prev) => ({
          ...prev,
          focusedImageId: target.id,
          liveImageId: target.id,
          isPlaying: true,
          intensity: prev.intensity > 0 ? prev.intensity : 50,
        }));
        showToast(`Live CSS motion enabled for Image ${target.number} only.`);
        return;
      }

      if (detail.action === "live_off" || detail.action === "reset") {
        const target = detail.imageNumber
          ? findYuvahiImageByNumber(latestImages, detail.imageNumber)
          : null;
        if (detail.imageNumber && !target) {
          showToast(`Image ${detail.imageNumber} nahi mili (1–${latestImages.length} available).`);
          return;
        }
        setLiveState((prev) => ({
          ...prev,
          focusedImageId: target ? target.id : prev.focusedImageId,
          liveImageId: target && prev.liveImageId && prev.liveImageId !== target.id ? prev.liveImageId : null,
          isPlaying: false,
          ...(detail.action === "reset" ? { intensity: 50, motionStyle: "ken-burns" as const } : {}),
        }));
        showToast(
          target
            ? `Image ${target.number} reset to original static view.`
            : "Live animation turned off. All images are static."
        );
        return;
      }

      if (detail.action === "toggle_play") {
        setLiveState((prev) => (prev.liveImageId ? { ...prev, isPlaying: !prev.isPlaying } : prev));
        return;
      }

      if (detail.action === "set_intensity") {
        const clamped = Math.max(0, Math.min(100, Math.round(detail.intensity)));
        setLiveState((prev) => ({ ...prev, intensity: clamped }));
      }
    };

    window.addEventListener(YUVAHI_COMMAND_EVENT, handler);
    return () => window.removeEventListener(YUVAHI_COMMAND_EVENT, handler);
  }, [liveState.focusedImageId]);

  const handleToggleLiveFocused = () => {
    if (!focusedImage) return;
    setLiveState((prev) => {
      const turningOff = prev.liveImageId === focusedImage.id;
      return {
        ...prev,
        liveImageId: turningOff ? null : focusedImage.id,
        isPlaying: !turningOff,
        intensity: !turningOff && prev.intensity === 0 ? 50 : prev.intensity,
      };
    });
    const msg = isFocusedLive
      ? `Image ${focusedImage.number} ab normal static mode mein hai.`
      : `Image ${focusedImage.number} par subtle Live CSS motion ON ho gaya.`;
    showToast(msg);
    onSpeak?.(msg);
  };

  const handleResetFocused = () => {
    if (!focusedImage) return;
    setLiveState((prev) => ({
      ...prev,
      liveImageId: prev.liveImageId === focusedImage.id ? null : prev.liveImageId,
      isPlaying: false,
      intensity: 50,
      motionStyle: "ken-burns",
    }));
    showToast(`Image ${focusedImage.number} reset to original static frame.`);
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    files.slice(0, 6).forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = String(ev.target?.result || "");
        if (!dataUrl) return;
        setUserImages((prev) => {
          const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
          const res = registerYuvahiUserImage(prev, {
            title: cleanName,
            subtitle: "Uploaded personal image",
            src: dataUrl,
          });
          if (res.ok && res.item) {
            setLiveState((ls) => ({ ...ls, focusedImageId: res.item!.id }));
            showToast(`Added as Image ${res.item.number} (${res.item.id}).`);
          } else if (res.error) {
            showToast(res.error);
          }
          return res.allUserImages;
        });
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleRemoveUserImage = (item: YuvahiImageItem) => {
    if (!item.isUserUploaded) return;
    const next = userImages.filter((x) => x.id !== item.id);
    setUserImages(next);
    saveYuvahiUserImages(next);
    setLiveState((prev) => ({
      ...prev,
      focusedImageId: prev.focusedImageId === item.id ? "yuvahi-1" : prev.focusedImageId,
      liveImageId: prev.liveImageId === item.id ? null : prev.liveImageId,
      isPlaying: prev.liveImageId === item.id ? false : prev.isPlaying,
    }));
    showToast(`Removed uploaded Image ${item.number}.`);
  };

  // Scale CSS motion amplitude smoothly from 0..100 without distorting faces or proportions
  const motionScale = (liveState.intensity / 100).toFixed(2);
  const motionDurationSec = Math.max(8, 22 - liveState.intensity * 0.1).toFixed(1);
  const liveAnimClass = isFocusedAnimating
    ? liveState.motionStyle === "breath"
      ? "yuvahi-live-breath"
      : liveState.motionStyle === "drift"
        ? "yuvahi-live-drift"
        : "yuvahi-live-kenburns"
    : "";

  return (
    <div className="h-full overflow-y-auto pr-1 pb-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--m-border)" }}>
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-medium" style={{ color: "var(--m-muted)" }}>
            Curated Gallery · {allImages.length} unique images
          </div>
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-balance"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Yuvahi Studio
          </h1>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: "var(--m-muted)" }}>
            Dedicated gallery preserving original quality and aspect ratio. Select any single image to preview subtle Live CSS motion without animating the rest.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mayra-accent-btn px-4 py-2 text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Add Images</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className="mayra-card px-4 py-2.5 text-xs flex items-center justify-between gap-3"
          style={{ borderColor: "var(--m-accent)" }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] font-medium cursor-pointer"
            style={{ color: "var(--m-accent)" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Focused Stage + Synapse-inspired Control Panel */}
      {focusedImage && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div
            className="lg:col-span-8 mayra-card overflow-hidden flex flex-col justify-between"
            style={{ backgroundColor: "var(--m-input)" }}
          >
            <div className="relative w-full aspect-[16/10] bg-black/40 overflow-hidden flex items-center justify-center">
              <YuvahiSafeImage
                src={focusedImage.src}
                alt={`Image ${focusedImage.number}: ${focusedImage.title}`}
                className={`w-full h-full object-contain transition-transform duration-500 ${liveAnimClass}`}
                style={
                  {
                    "--yuvahi-amp": motionScale,
                    animationDuration: `${motionDurationSec}s`,
                    animationPlayState: isFocusedAnimating ? "running" : "paused",
                  } as React.CSSProperties
                }
              />
              {isFocusedLive && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(circle at 65% 25%, rgba(255, 224, 178, 0.10), transparent 55%)",
                    opacity: isFocusedAnimating ? 0.85 : 0.35,
                  }}
                />
              )}
            </div>

            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t" style={{ borderColor: "var(--m-border)" }}>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                  Image {String(focusedImage.number).padStart(2, "0")} · {focusedImage.id} · {focusedImage.category}
                </div>
                <div className="text-base font-semibold truncate mt-0.5">{focusedImage.title}</div>
              </div>
              <div className="text-[11px] font-medium" style={{ color: isFocusedLive ? "var(--m-accent)" : "var(--m-muted)" }}>
                {isFocusedLive
                  ? liveState.isPlaying
                    ? "Live CSS Motion · Playing"
                    : "Live CSS Motion · Paused"
                  : "Static Original"}
              </div>
            </div>
          </div>

          <aside className="lg:col-span-4 mayra-card p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                  <span>Live Motion Controls</span>
                </h2>
                <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                  #{focusedImage.number}
                </span>
              </div>

              <div className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {focusedImage.subtitle}
              </div>

              {/* Honest provider disclosure */}
              <div
                className="p-3 text-[11px] leading-relaxed flex items-start gap-2 border"
                style={{
                  borderRadius: "var(--m-radius)",
                  borderColor: "var(--m-border)",
                  backgroundColor: "var(--m-accent-soft)",
                }}
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--m-accent)" }} />
                <span>
                  Subtle CSS Motion Preview only. No AI image-to-video provider (Veo / Omni video) is configured in this app, so static images are not converted into AI videos.
                </span>
              </div>

              {/* Primary Live ON/OFF + Play/Pause */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleLiveFocused}
                  className={`py-2.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors border ${
                    isFocusedLive ? "mayra-accent-btn" : "mayra-panel"
                  }`}
                  style={{ borderRadius: "var(--m-radius)" }}
                >
                  {isFocusedLive ? "Live: ON" : "Live: OFF"}
                </button>
                <button
                  type="button"
                  disabled={!isFocusedLive}
                  onClick={() =>
                    setLiveState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }))
                  }
                  className="mayra-panel py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  style={{ borderRadius: "var(--m-radius)" }}
                >
                  {isFocusedAnimating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isFocusedAnimating ? "Pause" : "Play"}</span>
                </button>
              </div>

              {/* Motion Style */}
              <div className="space-y-2">
                <label className="text-xs font-medium block">Motion Preset</label>
                <div className="grid grid-cols-3 gap-1.5 p-1 border" style={{ borderRadius: "var(--m-radius)", borderColor: "var(--m-border)" }}>
                  {(
                    [
                      { id: "ken-burns", label: "Pan" },
                      { id: "breath", label: "Breath" },
                      { id: "drift", label: "Drift" },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setLiveState((prev) => ({ ...prev, motionStyle: preset.id }))}
                      className="py-1.5 text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        borderRadius: "calc(var(--m-radius) - 4px)",
                        backgroundColor: liveState.motionStyle === preset.id ? "var(--m-accent-soft)" : "transparent",
                        color: liveState.motionStyle === preset.id ? "var(--m-accent)" : "var(--m-muted)",
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Intensity Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="yuvahi-intensity-slider" className="font-medium">
                    Animation Intensity
                  </label>
                  <span className="font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                    {liveState.intensity}%
                  </span>
                </div>
                <input
                  id="yuvahi-intensity-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={liveState.intensity}
                  onChange={(e) =>
                    setLiveState((prev) => ({
                      ...prev,
                      intensity: Math.max(0, Math.min(100, Number(e.target.value))),
                    }))
                  }
                  className="w-full accent-current cursor-pointer"
                  style={{ accentColor: "var(--m-accent)" }}
                />
              </div>

              <button
                type="button"
                onClick={handleResetFocused}
                className="w-full py-2 px-3 mayra-panel text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                style={{ borderRadius: "var(--m-radius)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Original Image</span>
              </button>
            </div>

            <div className="pt-3 border-t space-y-1 text-[11px]" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
              <div className="font-medium" style={{ color: "var(--m-text)" }}>Voice Commands</div>
              <div>“MAYRA, Yuvahi kholo.”</div>
              <div>“MAYRA, Yuvahi image 2 dikhao.”</div>
              <div>“MAYRA, Yuvahi image 4 live karo.”</div>
              <div>“MAYRA, Yuvahi image 3 ko normal karo.”</div>
            </div>
          </aside>
        </div>
      )}

      {/* Gallery Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
            Collection
          </h2>
          <span className="text-xs font-mono-tabular" style={{ color: "var(--m-muted)" }}>
            {liveState.liveImageId
              ? `Active Live: ${findYuvahiImageById(allImages, liveState.liveImageId)?.title || "1 selected"}`
              : "All images static"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {allImages.map((img) => {
            const isFocused = focusedImage?.id === img.id;
            const isLive = liveState.liveImageId === img.id;
            return (
              <div
                key={img.id}
                className="mayra-card overflow-hidden flex flex-col transition-all"
                style={{
                  borderColor: isFocused ? "var(--m-accent)" : "var(--m-border)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setLiveState((prev) => ({ ...prev, focusedImageId: img.id }))}
                  className="w-full text-left cursor-pointer group"
                >
                  <div className="relative w-full aspect-[16/10] bg-black/30 overflow-hidden">
                    <YuvahiSafeImage
                      src={img.src}
                      alt={`Image ${img.number}: ${img.title}`}
                      className={`w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02] ${
                        isLive && liveState.isPlaying ? liveAnimClass : ""
                      }`}
                      style={
                        isLive
                          ? ({
                              "--yuvahi-amp": motionScale,
                              animationDuration: `${motionDurationSec}s`,
                              animationPlayState: liveState.isPlaying ? "running" : "paused",
                            } as React.CSSProperties)
                          : undefined
                      }
                    />
                  </div>
                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                      <span>
                        {String(img.number).padStart(2, "0")} · {img.id}
                      </span>
                      <span style={{ color: isLive ? "var(--m-accent)" : undefined }}>
                        {isLive ? (liveState.isPlaying ? "Live" : "Paused") : "Static"}
                      </span>
                    </div>
                    <div className="text-sm font-semibold truncate">{img.title}</div>
                    <div className="text-xs truncate" style={{ color: "var(--m-muted)" }}>
                      {img.subtitle}
                    </div>
                  </div>
                </button>
                {img.isUserUploaded && (
                  <div className="px-3.5 pb-3 pt-0 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveUserImage(img)}
                      className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
