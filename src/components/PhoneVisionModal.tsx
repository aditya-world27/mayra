import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Eye,
  FlipHorizontal2,
  Loader2,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";

export interface PhoneVisionModalProps {
  open: boolean;
  onClose: () => void;
  language?: string;
  onAnalysisResult?: (question: string, analysis: string, spokenText?: string) => void;
}

interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

/**
 * MAYRA Phone Webcam Vision ("Ankhe").
 * Supports built-in webcams AND phone-as-webcam apps (DroidCam, Iriun, EpocCam, USB/OBS Virtual Cam).
 */
export const PhoneVisionModal: React.FC<PhoneVisionModalProps> = ({
  open,
  onClose,
  language = "Hinglish",
  onAnalysisResult,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices, setDevices] = useState<CameraDeviceOption[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [autoScan, setAutoScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("Is camera mein kya dikh raha hai? Hinglish mein detail aur simple batao.");
  const [lastAnswer, setLastAnswer] = useState<string>("");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setRunning(false);
    setAutoScan(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1} (Connect phone via DroidCam/Iriun/USB)`,
        }));
      setDevices(cams);
      if (cams.length > 0 && !selectedId) {
        const phoneLike = cams.find((c) => /droidcam|iriun|epoc|camo|virtual|phone|usb/i.test(c.label));
        setSelectedId(phoneLike ? phoneLike.deviceId : cams[0].deviceId);
      }
    } catch {
      // Ignore enumerate failure
    }
  }, [selectedId]);

  const startCamera = useCallback(
    async (deviceIdOverride?: string) => {
      stopStream();
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Camera API is not available in this browser.");
        return;
      }
      try {
        const targetId = deviceIdOverride ?? selectedId;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: targetId
            ? { deviceId: { ideal: targetId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setRunning(true);
        void refreshDevices();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(
          /NotAllowed|Permission/i.test(msg)
            ? "Camera permission blocked. Browser address bar se Allow karo."
            : `Camera start nahi hua: ${msg}`
        );
      }
    },
    [selectedId, stopStream, refreshDevices]
  );

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || busy) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      setError("Camera frame abhi ready nahi hai. Thoda wait karo.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const canvas = canvasRef.current;
      const scale = Math.min(1, 960 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      const base64 = dataUrl.split(",")[1] || "";
      if (!base64) throw new Error("Empty camera capture");

      const res = await fetch("/api/vision/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: "image/jpeg",
          question: question.trim() || "Describe what you see clearly in Hinglish.",
          language,
          model: "gemini-3.5-flash-lite",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Vision analysis failed");
      const text = String(data?.analysis || data?.detail || "Maine camera image dekh liya.");
      setLastAnswer(text);
      onAnalysisResult?.(question.trim(), text, data?.spokenText);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [busy, language, onAnalysisResult, question]);

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }
    void refreshDevices();
  }, [open, refreshDevices, stopStream]);

  useEffect(() => {
    if (!open || !running || !autoScan) return;
    const id = window.setInterval(() => {
      void captureAndAnalyze();
    }, 6500);
    return () => window.clearInterval(id);
  }, [open, running, autoScan, captureAndAnalyze]);

  useEffect(() => () => stopStream(), [stopStream]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-cyan-400/35 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center">
              <Eye className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold">MAYRA Vision — Phone Webcam &amp; Eyes</h2>
              <p className="text-[11px] text-slate-400">
                Apne phone ko PC webcam banao (DroidCam / Iriun / EpocCam / USB) aur MAYRA ko live dikhao
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            aria-label="Close Vision Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Camera Selector Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                if (running) void startCamera(e.target.value);
              }}
              className="flex-1 min-w-[200px] rounded-lg bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white"
            >
              {devices.length === 0 ? (
                <option value="">No camera detected yet — click Start or Refresh</option>
              ) : (
                devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => void refreshDevices()}
              className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-xs flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => (running ? stopStream() : void startCamera())}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                running
                  ? "bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/35"
                  : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
              }`}
            >
              {running ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
              <span>{running ? "Stop Camera" : "Start Camera"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMirror((m) => !m)}
              className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer"
              title="Mirror video"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live Preview */}
          <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-white/10 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${mirror ? "scale-x-[-1]" : ""} ${running ? "block" : "hidden"}`}
            />
            <canvas ref={canvasRef} className="hidden" />
            {!running && (
              <div className="text-center p-6 space-y-2">
                <Smartphone className="w-8 h-8 mx-auto text-cyan-400/80" />
                <div className="text-sm font-semibold">Phone ya Webcam Connect Karo</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  1) Phone &amp; PC mein <b>Iriun Webcam</b> ya <b>DroidCam</b> install karo (USB ya same Wi-Fi).<br />
                  2) Upar dropdown se apna phone camera select karo.<br />
                  3) <b>Start Camera</b> dabao aur <b>Look &amp; Explain</b> par click karo!
                </p>
              </div>
            )}
            {running && (
              <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-emerald-500/85 text-slate-950 text-[10px] font-bold">
                LIVE EYES ON
              </div>
            )}
          </div>

          {/* Ask MAYRA about what she sees */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              placeholder="Ask MAYRA about what is in front of the camera..."
            />
            <button
              type="button"
              disabled={!running || busy}
              onClick={() => void captureAndAnalyze()}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Look &amp; Explain</span>
            </button>
            <button
              type="button"
              disabled={!running}
              onClick={() => setAutoScan((a) => !a)}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                autoScan
                  ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                  : "bg-white/5 border-white/15 text-slate-200 hover:bg-white/15"
              }`}
            >
              {autoScan ? "Auto-Scan ON" : "Auto-Scan"}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-400/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {lastAnswer && (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-950/30 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                MAYRA Vision Report
              </div>
              <p className="text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">{lastAnswer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
