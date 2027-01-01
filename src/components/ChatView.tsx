import React, { useEffect, useRef, useState } from "react";
import {
  Volume2,
  Copy,
  Check,
  ArrowLeft,
  Trash2,
  Loader2,
  ExternalLink,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  MessageCircle,
  Clock,
  Globe,
  Brain,
  FileText,
  Mail,
  Save,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  MapPin,
  RotateCcw,
  CalendarCheck,
  Sparkles,
  Square,
  Phone,
  Smartphone,
  GitBranch,
  GitCompare,
  BookOpen,
  Download,
  SlidersHorizontal,
  ThumbsUp,
  ThumbsDown,
  Pencil,
  FastForward,
  Eye,
  Power,
} from "lucide-react";
import {
  AiResponseMode,
  ChatMessage,
  ChatSession,
  ClientActionPayload,
  GroundingSource,
  KnowledgeDocument,
  LanguageId,
  PageId,
  PermissionKey,
  ProjectItem,
  ProviderId,
  StudioConfig,
  UserProfile,
} from "../types/mayra";
import { isCapacitorNative, openAndroidApp, openAndroidUri } from "../lib/mobileRuntime";
import { exportChatSession } from "../lib/chatExport";
import { desktopBridge } from "../lib/desktopBridge";
import { MarkdownText } from "./MarkdownText";
import { detectVisualExplainer, VisualExplainerCard } from "./VisualExplainerCard";

interface ChatViewProps {
  messages: ChatMessage[];
  isThinking: boolean;
  profile: UserProfile;
  studio: StudioConfig;
  provider: ProviderId;
  language: LanguageId;
  enableYouTubeEmbed: boolean;
  activeSession?: ChatSession | null;
  responseMode?: AiResponseMode;
  onChangeResponseMode?: (mode: AiResponseMode) => void;
  projects?: ProjectItem[];
  activeProjectId?: string | null;
  onChangeActiveProjectId?: (projectId: string | null) => void;
  sessionMemoryEnabled?: boolean;
  onToggleSessionMemory?: (enabled: boolean) => void;
  includeProjectContext?: boolean;
  onToggleIncludeProjectContext?: (enabled: boolean) => void;
  knowledgeDocs?: KnowledgeDocument[];
  selectedKnowledgeDocIds?: string[];
  onToggleKnowledgeDocId?: (docId: string) => void;
  onClearContextControls?: () => void;
  onOpenCompareModal?: () => void;
  onOpenPromptLibrary?: () => void;
  onEditMessage?: (msgId: string, newContent: string, mode: "regenerate" | "branch") => void;
  onContinueMessage?: (assistantMsgId: string) => void;
  onBranchFromMessage?: (msgId: string) => void;
  onDeleteMessage?: (msgId: string) => void;
  onSubmitFeedback?: (
    msgId: string,
    rating: "helpful" | "not_helpful",
    reason?: string,
    comment?: string
  ) => void;
  activeMediaCommand?: {
    id: string;
    command:
      | "play"
      | "pause"
      | "next"
      | "previous"
      | "mute"
      | "unmute"
      | "stop"
      | "volume_up"
      | "volume_down";
  } | null;
  onSpeakMessage: (text: string) => void;
  onRegenerateMessage?: (assistantMsgId: string) => void;
  onStopGeneration?: () => void;
  onBackToDashboard: () => void;
  onClearCurrentChat: () => void;
  onNavigatePage: (page: PageId) => void;
  onRequestPermission?: (key: PermissionKey) => Promise<void> | void;
  onTrustContact?: (name: string, phone: string) => void;
  onSaveDraftToFile?: (
    filename: string,
    content: string
  ) => Promise<{ ok: boolean; detail: string }>;
  onOpenMapView?: (query?: string, places?: GroundingSource[]) => void;
  onOpenJapan?: () => void;
}

const ActionCard: React.FC<{
  action: ClientActionPayload;
  enableYouTubeEmbed: boolean;
  isLatestYouTube: boolean;
  activeMediaCommand?: ChatViewProps["activeMediaCommand"];
  onNavigatePage: (page: PageId) => void;
  onRequestPermission?: (key: PermissionKey) => Promise<void> | void;
  onTrustContact?: (name: string, phone: string) => void;
  onSaveDraftToFile?: (
    filename: string,
    content: string
  ) => Promise<{ ok: boolean; detail: string }>;
  onOpenMapView?: (query?: string, places?: GroundingSource[]) => void;
}> = ({
  action,
  enableYouTubeEmbed,
  isLatestYouTube,
  activeMediaCommand,
  onNavigatePage,
  onRequestPermission,
  onTrustContact,
  onSaveDraftToFile,
  onOpenMapView,
}) => {
  const queue = action.youtubeQueue && action.youtubeQueue.length > 0 ? action.youtubeQueue : [];
  const [trackIndex, setTrackIndex] = useState(0);
  const [showEmbed, setShowEmbed] = useState(
    action.type === "play_youtube" && enableYouTubeEmbed && Boolean(action.embedUrl || queue.length > 0)
  );
  const [isPaused, setIsPaused] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [draftPhone, setDraftPhone] = useState(action.phone || "");
  const [draftMsg, setDraftMsg] = useState(action.message || "");
  const [trustedDone, setTrustedDone] = useState(false);
  const [permGrantedMsg, setPermGrantedMsg] = useState<string | null>(null);
  const [docCopied, setDocCopied] = useState(false);
  const [docSaveStatus, setDocSaveStatus] = useState<string | null>(null);
  const [powerState, setPowerState] = useState<"idle" | "running" | "done" | "cancelled" | "error">("idle");
  const [powerFeedback, setPowerFeedback] = useState<string | null>(null);

  const currentTrack = queue[trackIndex];
  const baseEmbedUrl = currentTrack
    ? `https://www.youtube.com/embed/${currentTrack.videoId}?autoplay=1&enablejsapi=1&playsinline=1&rel=0`
    : action.embedUrl;
  const activeEmbedUrl =
    baseEmbedUrl && !baseEmbedUrl.includes("playsinline=")
      ? `${baseEmbedUrl}${baseEmbedUrl.includes("?") ? "&" : "?"}playsinline=1&rel=0`
      : baseEmbedUrl;
  const activeWatchUrl = currentTrack?.url || action.url;

  const launchUrl = (url: string) => {
    if (isCapacitorNative()) {
      openAndroidUri(url);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const postYouTubeCommand = (func: "playVideo" | "pauseVideo" | "mute" | "unMute") => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args: [] }),
        "*"
      );
      if (func === "pauseVideo") setIsPaused(true);
      if (func === "playVideo") setIsPaused(false);
    } catch {
      // Ignore cross-origin frame errors
    }
  };

  useEffect(() => {
    if (!isLatestYouTube || !activeMediaCommand || action.type !== "play_youtube") return;
    const cmd = activeMediaCommand.command;
    if (cmd === "pause" || cmd === "stop") postYouTubeCommand("pauseVideo");
    if (cmd === "play") postYouTubeCommand("playVideo");
    if (cmd === "mute") postYouTubeCommand("mute");
    if (cmd === "unmute") postYouTubeCommand("unMute");
    if (cmd === "next" && queue.length > 1) {
      setTrackIndex((i) => (i + 1) % queue.length);
      setIsPaused(false);
    }
    if (cmd === "previous" && queue.length > 1) {
      setTrackIndex((i) => (i - 1 + queue.length) % queue.length);
      setIsPaused(false);
    }
  }, [activeMediaCommand, isLatestYouTube, action.type, queue.length]);

  const computedWhatsAppUrl = (() => {
    const digits = draftPhone.replace(/[^\d]/g, "");
    const encoded = encodeURIComponent(draftMsg);
    return digits
      ? `https://api.whatsapp.com/send?phone=${digits}&text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;
  })();

  const renderIcon = () => {
    if (action.type === "play_youtube" || action.type === "control_media") {
      return <Play className="w-4 h-4" />;
    }
    if (
      action.type === "send_whatsapp" ||
      action.type === "confirm_whatsapp" ||
      action.type === "send_sms"
    ) {
      return <MessageCircle className="w-4 h-4" />;
    }
    if (action.type === "make_call") return <Phone className="w-4 h-4" />;
    if (action.type === "open_app") return <Smartphone className="w-4 h-4" />;
    if (action.type === "world_time") return <Clock className="w-4 h-4" />;
    if (action.type === "smart_document") return <FileText className="w-4 h-4" />;
    if (action.type === "permission_request") return <ShieldAlert className="w-4 h-4 text-amber-400" />;
    if (action.type === "desktop_action") return <Terminal className="w-4 h-4" />;
    if (action.type === "open_map") return <MapPin className="w-4 h-4" />;
    if (action.type === "my_life_update") return <CalendarCheck className="w-4 h-4" />;
    return <Globe className="w-4 h-4" />;
  };

  return (
    <div className="mayra-card p-3 space-y-2.5 mt-2 text-xs">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
          >
            {renderIcon()}
          </div>
          <div className="min-w-0">
            <div className="font-bold truncate">
              {currentTrack ? `YouTube: ${currentTrack.title}` : action.title}
            </div>
            <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
              {action.subtitle}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {action.type === "play_youtube" && activeEmbedUrl && enableYouTubeEmbed && (
            <button
              type="button"
              onClick={() => setShowEmbed((v) => !v)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              {showEmbed ? "Hide Player" : "Play Here"}
            </button>
          )}
          {action.type === "open_app" && (
            <button
              type="button"
              onClick={() => {
                const name = action.appName || action.title.replace(/^Open App:\s*/i, "");
                const launched = openAndroidApp(name);
                if (!launched && action.url) {
                  launchUrl(action.url);
                }
              }}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Smartphone className="w-3 h-3" />
              <span>Open App</span>
            </button>
          )}
          {action.type === "make_call" && action.url && (
            <button
              type="button"
              onClick={() => launchUrl(action.url!)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Phone className="w-3 h-3" />
              <span>Call Now</span>
            </button>
          )}
          {action.type === "send_sms" && action.url && (
            <button
              type="button"
              onClick={() => launchUrl(action.url!)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MessageCircle className="w-3 h-3" />
              <span>Send SMS</span>
            </button>
          )}
          {activeWatchUrl &&
            action.type !== "confirm_whatsapp" &&
            action.type !== "open_app" &&
            action.type !== "make_call" &&
            action.type !== "send_sms" && (
              <button
                type="button"
                onClick={() => launchUrl(activeWatchUrl)}
                className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                style={{ borderColor: "var(--m-border)", color: "var(--m-text)" }}
              >
                <span>{action.type === "send_whatsapp" ? "Open WhatsApp" : "Open"}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          {action.type === "navigate_page" && action.page && (
            <button
              type="button"
              onClick={() => onNavigatePage(action.page as PageId)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              Go
            </button>
          )}
          {action.type === "permission_request" && action.permissionKey && onRequestPermission && (
            <button
              type="button"
              onClick={async () => {
                await onRequestPermission(action.permissionKey!);
                setPermGrantedMsg("Permission updated.");
              }}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{permGrantedMsg ? "Updated" : "Grant Permission"}</span>
            </button>
          )}
          {action.type === "open_map" && onOpenMapView && (
            <button
              type="button"
              onClick={() => onOpenMapView(action.mapQuery || action.query, action.mapPlaces)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Open Interactive Map</span>
            </button>
          )}
          {action.type === "my_life_update" && (
            <button
              type="button"
              onClick={() => onNavigatePage("myday")}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Open My Day</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline YouTube Queue Player */}
      {showEmbed && activeEmbedUrl && (
        <div className="space-y-2">
          <div className="rounded-xl overflow-hidden border aspect-video" style={{ borderColor: "var(--m-border)" }}>
            <iframe
              ref={iframeRef}
              key={activeEmbedUrl}
              src={activeEmbedUrl}
              title={currentTrack?.title || action.title}
              className="w-full h-full"
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setTrackIndex((i) => (i - 1 + queue.length) % queue.length);
                    setIsPaused(false);
                  }}
                  className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <SkipBack className="w-3 h-3" />
                  <span>Prev</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => postYouTubeCommand(isPaused ? "playVideo" : "pauseVideo")}
                className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{isPaused ? "Resume" : "Pause"}</span>
              </button>
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setTrackIndex((i) => (i + 1) % queue.length);
                    setIsPaused(false);
                  }}
                  className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <SkipForward className="w-3 h-3" />
                </button>
              )}
              {activeWatchUrl && (
                <button
                  type="button"
                  onClick={() => launchUrl(activeWatchUrl)}
                  className="mayra-panel px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>YouTube App</span>
                </button>
              )}
            </div>
            {queue.length > 1 && (
              <span className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                Track {trackIndex + 1} / {queue.length}
              </span>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Confirmation Guard Card */}
      {action.type === "confirm_whatsapp" && (
        <div className="mayra-panel p-2.5 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={draftPhone}
              onChange={(e) => setDraftPhone(e.target.value)}
              placeholder="Phone with country code (e.g. 919876543210)"
              className="mayra-input px-2.5 py-1.5 text-[11px] font-mono-tabular"
            />
            <input
              type="text"
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
              placeholder="WhatsApp message..."
              className="mayra-input px-2.5 py-1.5 text-[11px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => launchUrl(computedWhatsAppUrl)}
              className="mayra-accent-btn px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Confirm &amp; Open WhatsApp</span>
            </button>
            {onTrustContact && action.contactName && draftPhone.trim() && (
              <button
                type="button"
                onClick={() => {
                  onTrustContact(action.contactName!, draftPhone.trim());
                  setTrustedDone(true);
                }}
                className="mayra-card px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{trustedDone ? "Contact Trusted" : "Trust Contact"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Smart Writing Preview & Actions */}
      {action.type === "smart_document" && action.documentBody && (
        <div className="mayra-panel p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
              style={{ backgroundColor: "var(--m-accent-soft)", color: "var(--m-accent)" }}
            >
              {action.documentKind || "document"}
            </span>
            {action.contactName && (
              <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                To: {action.contactName}
              </span>
            )}
          </div>
          <div className="text-xs whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
            {action.documentBody}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: "var(--m-border)" }}>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(
                  `${action.documentSubject ? `${action.documentSubject}\n\n` : ""}${action.documentBody}`
                );
                setDocCopied(true);
                setTimeout(() => setDocCopied(false), 1500);
              }}
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              {docCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{docCopied ? "Copied" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                launchUrl(
                  `mailto:?subject=${encodeURIComponent(
                    action.documentSubject || ""
                  )}&body=${encodeURIComponent(action.documentBody || "")}`
                )
              }
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Mail className="w-3 h-3" />
              <span>Open Email</span>
            </button>
            <button
              type="button"
              onClick={() =>
                launchUrl(
                  `https://api.whatsapp.com/send?text=${encodeURIComponent(action.documentBody || "")}`
                )
              }
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MessageCircle className="w-3 h-3" />
              <span>WhatsApp</span>
            </button>
            {onSaveDraftToFile && (
              <button
                type="button"
                onClick={async () => {
                  const base = (action.documentSubject || "draft")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .slice(0, 32);
                  const res = await onSaveDraftToFile(
                    `${base || "mayra-draft"}.txt`,
                    `${action.documentSubject || ""}\n\n${action.documentBody || ""}`
                  );
                  setDocSaveStatus(res.detail);
                }}
                className="mayra-accent-btn px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3 h-3" />
                <span>Save to File</span>
              </button>
            )}
          </div>
          {docSaveStatus && (
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {docSaveStatus}
            </div>
          )}
        </div>
      )}

      {/* Confirmed Desktop Restart / Power Off Gate */}
      {action.type === "desktop_action" && action.powerAction && (
        <div className="mayra-panel p-3 space-y-2.5 border border-rose-500/40 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-extrabold text-rose-600 dark:text-rose-400">
            <Power className="w-4 h-4 shrink-0" />
            <span>
              Confirm Desktop {action.powerAction === "restart" ? "Restart" : "Power Off"}
            </span>
          </div>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Safety gate: Click confirm below (or say &quot;confirm {action.powerAction === "restart" ? "restart" : "power off"}&quot;) to send the command to your local Desktop Helper.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={powerState === "running" || powerState === "done" || powerState === "cancelled"}
              onClick={async () => {
                setPowerState("running");
                setPowerFeedback(null);
                const res = await desktopBridge.systemPower(action.powerAction!, true);
                if (res.ok) {
                  setPowerState("done");
                  setPowerFeedback(res.data?.message || `Desktop ${action.powerAction} command sent.`);
                } else {
                  setPowerState("error");
                  setPowerFeedback(res.error || "Local Desktop Helper offline (127.0.0.1:8765).");
                }
              }}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
            >
              {powerState === "running" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Power className="w-3.5 h-3.5" />
              )}
              <span>
                {powerState === "done"
                  ? "Command Sent"
                  : `Confirm ${action.powerAction === "restart" ? "Restart" : "Power Off"}`}
              </span>
            </button>
            <button
              type="button"
              disabled={powerState === "running" || powerState === "done"}
              onClick={() => {
                setPowerState("cancelled");
                setPowerFeedback("Cancelled safely.");
              }}
              className="mayra-card px-3 py-1.5 rounded-lg text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          {powerFeedback && (
            <div
              className={`text-[11px] font-semibold ${
                powerState === "error" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {powerFeedback}
            </div>
          )}
        </div>
      )}

      {/* Offline Desktop Helper Setup Guidance */}
      {action.type === "desktop_action" && action.desktopOffline && (
        <div className="mayra-panel p-3 space-y-2 border border-amber-500/35">
          <div className="text-[11px] font-bold text-amber-300">
            Kali Desktop Helper Offline (127.0.0.1:8765)
          </div>
          <div className="text-[11px] space-y-1" style={{ color: "var(--m-muted)" }}>
            <div>1. Install &amp; start the companion on Kali Linux:</div>
            <pre className="mayra-card px-2.5 py-1.5 text-[10px] font-mono-tabular overflow-x-auto">
              cd desktop-helper &amp;&amp; chmod +x install.sh &amp;&amp; ./install.sh
            </pre>
            <div>2. Print your token and paste it in Settings -&gt; Desktop Automation:</div>
            <pre className="mayra-card px-2.5 py-1.5 text-[10px] font-mono-tabular overflow-x-auto">
              cat ~/.config/mayra/token
            </pre>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void navigator.clipboard.writeText(
                  "cd desktop-helper && chmod +x install.sh && ./install.sh"
                )
              }
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Install Cmd</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage("settings")}
              className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer"
            >
              Open Desktop Helper Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  isThinking,
  profile,
  studio,
  provider,
  language,
  enableYouTubeEmbed,
  activeSession = null,
  responseMode = "balanced",
  onChangeResponseMode,
  projects = [],
  activeProjectId = null,
  onChangeActiveProjectId,
  sessionMemoryEnabled = true,
  onToggleSessionMemory,
  includeProjectContext = true,
  onToggleIncludeProjectContext,
  knowledgeDocs = [],
  selectedKnowledgeDocIds = [],
  onToggleKnowledgeDocId,
  onClearContextControls,
  onOpenCompareModal,
  onOpenPromptLibrary,
  onEditMessage,
  onContinueMessage,
  onBranchFromMessage,
  onDeleteMessage,
  onSubmitFeedback,
  activeMediaCommand,
  onSpeakMessage,
  onRegenerateMessage,
  onStopGeneration,
  onBackToDashboard,
  onClearCurrentChat,
  onNavigatePage,
  onRequestPermission,
  onTrustContact,
  onSaveDraftToFile,
  onOpenMapView,
  onOpenJapan,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [contextPanelOpen, setContextPanelOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [feedbackOpenId, setFeedbackOpenId] = useState<string | null>(null);
  const [feedbackReason, setFeedbackReason] = useState("Incomplete");
  const [feedbackComment, setFeedbackComment] = useState("");
  const [expandedContextId, setExpandedContextId] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isThinking || !studio.animationsEnabled ? "auto" : "smooth" });
  }, [messages, isThinking, studio.animationsEnabled]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const bubbleClass =
    studio.bubbleStyle === "glass"
      ? "bg-white/5 border border-white/10"
      : studio.bubbleStyle === "minimal"
        ? "bg-transparent"
        : "";

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const activeExportPayload = {
    id: activeSession?.id || `chat-${Date.now()}`,
    title: activeSession?.title || messages[0]?.content.slice(0, 48) || "MAYRA Conversation",
    updatedAt: activeSession?.updatedAt || new Date().toISOString(),
    messages,
  };

  // Find latest YouTube action so voice/chat media controls target the latest player
  let latestYouTubeKey = "";
  messages.forEach((m) => {
    m.actions?.forEach((a, idx) => {
      if (a.type === "play_youtube") latestYouTubeKey = `${m.id}-${idx}`;
    });
  });

  const isHaunted = studio.theme === "haunted";

  return (
    <div
      className="h-full flex flex-col relative rounded-[24px] overflow-hidden border mayra-page-enter"
      style={{
        backgroundColor: isHaunted
          ? "rgba(8, 3, 6, 0.92)"
          : studio.isLight
            ? "rgba(255, 255, 255, 0.88)"
            : "rgba(13, 10, 19, 0.76)",
        backdropFilter: "blur(22px)",
        WebkitBackdropFilter: "blur(22px)",
        borderColor: isHaunted ? "rgba(244,63,94,0.28)" : "var(--m-border)",
        color: isHaunted ? "#f1f5f9" : "var(--m-text)",
        boxShadow: studio.isLight
          ? "0 18px 44px -28px rgba(17,14,23,0.18)"
          : "0 24px 60px -30px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.08)",
      }}
    >
      {/* Minimal Glass Session Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b text-xs shrink-0"
        style={{
          borderColor: isHaunted ? "rgba(244,63,94,0.2)" : "var(--m-border)",
          backgroundColor: isHaunted
            ? "rgba(10, 3, 7, 0.8)"
            : studio.isLight
              ? "rgba(250, 249, 253, 0.85)"
              : "rgba(18, 13, 27, 0.65)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="mayra-btn-glass px-3 py-1.5 flex items-center gap-1.5 cursor-pointer text-[11px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Dashboard</span>
          </button>
          <span
            className="font-editorial text-lg font-medium truncate"
            style={{ color: isHaunted ? "#fda4af" : "var(--m-text)" }}
          >
            {profile.aiName}
          </span>
          <span className="text-[11px] opacity-60 truncate">
            · {provider.toUpperCase()} · {language}
          </span>
          {activeSession?.parentConversationId && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: "var(--m-muted)" }}>
              <GitBranch className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span>{activeSession.branchLabel || "Branch"}</span>
            </span>
          )}
          {activeProject && (
            <span className="text-[11px] font-medium" style={{ color: "var(--m-muted)" }}>
              · {activeProject.title}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onChangeResponseMode && (
            <select
              value={responseMode}
              onChange={(e) => onChangeResponseMode(e.target.value as AiResponseMode)}
              className="mayra-input px-2 py-1 text-[11px] font-semibold cursor-pointer"
              title="AI Response Mode"
              aria-label="AI Response Mode"
            >
              <option value="fast">Mode: Fast</option>
              <option value="balanced">Mode: Balanced</option>
              <option value="deep_reasoning">Mode: Deep Reasoning</option>
              <option value="research">Mode: Research</option>
              <option value="coding">Mode: Coding</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => setContextPanelOpen((v) => !v)}
            className={`mayra-btn-glass px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              contextPanelOpen ? "border-pink-400/60" : ""
            }`}
            title="Conversation Memory & Context Controls"
          >
            <SlidersHorizontal className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
            <span className="hidden sm:inline">Context</span>
            {(selectedKnowledgeDocIds.length > 0 || activeProject) && (
              <span className="font-mono-tabular text-[10px]" style={{ color: "var(--m-accent)" }}>
                · {selectedKnowledgeDocIds.length + (activeProject ? 1 : 0)}
              </span>
            )}
          </button>

          {onOpenPromptLibrary && (
            <button
              type="button"
              onClick={onOpenPromptLibrary}
              className="mayra-btn-glass px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
              title="Open Prompt Library"
            >
              <BookOpen className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span className="hidden sm:inline">Prompts</span>
            </button>
          )}

          {onOpenCompareModal && (
            <button
              type="button"
              onClick={onOpenCompareModal}
              className="mayra-btn-glass px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
              title="Compare Models Side-by-Side"
            >
              <GitCompare className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
              <span className="hidden sm:inline">Compare</span>
            </button>
          )}

          {messages.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((v) => !v)}
                className="mayra-btn-glass px-3 py-1.5 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                title="Export conversation"
              >
                <Download className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                <span className="hidden sm:inline">Export</span>
              </button>
              {exportMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-40 mayra-panel p-1.5 space-y-0.5 z-40 border shadow-xl rounded-2xl"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  {(
                    [
                      { id: "md", label: "Markdown (.md)" },
                      { id: "txt", label: "Plain Text (.txt)" },
                      { id: "json", label: "JSON (.json)" },
                      { id: "pdf", label: "Print / PDF" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        exportChatSession(activeExportPayload, item.id);
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] hover:bg-white/10 cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClearCurrentChat}
            className="mayra-btn-glass px-3 py-1.5 flex items-center gap-1.5 text-[11px] cursor-pointer hover:text-rose-400 hover:border-rose-500/40"
            title="Clear current thread"
          >
            <Trash2 className="w-3 h-3" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Conversation Memory & Context Controls Drawer */}
      {contextPanelOpen && (
        <div
          className="mayra-card p-3 mb-3 space-y-2.5 text-xs shrink-0 border"
          style={{ borderColor: "var(--m-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Conversation Context &amp; Memory Controls</span>
            </div>
            <div className="flex items-center gap-2">
              {onClearContextControls && (
                <button
                  type="button"
                  onClick={onClearContextControls}
                  className="text-[11px] text-rose-300 hover:underline cursor-pointer"
                >
                  Clear Attached Context
                </button>
              )}
              <button
                type="button"
                onClick={() => setContextPanelOpen(false)}
                className="text-[11px] opacity-75 hover:opacity-100 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <label className="mayra-panel p-2.5 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <div className="font-semibold">Use Long-Term Memory</div>
                <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  Include saved facts in replies
                </div>
              </div>
              <input
                type="checkbox"
                checked={sessionMemoryEnabled}
                onChange={(e) => onToggleSessionMemory?.(e.target.checked)}
                className="accent-amber-400"
              />
            </label>

            <label className="mayra-panel p-2.5 flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <div className="font-semibold">Include Project Context</div>
                <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                  Inject project instructions &amp; notes
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeProjectContext}
                onChange={(e) => onToggleIncludeProjectContext?.(e.target.checked)}
                className="accent-amber-400"
              />
            </label>

            <div className="mayra-panel p-2.5">
              <div className="text-[10px] font-semibold mb-1" style={{ color: "var(--m-muted)" }}>
                Linked Project Workspace
              </div>
              <select
                value={activeProjectId || ""}
                onChange={(e) => onChangeActiveProjectId?.(e.target.value || null)}
                className="mayra-input w-full px-2 py-1 text-xs"
              >
                <option value="">No Project Linked</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {knowledgeDocs.length > 0 && onToggleKnowledgeDocId && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--m-muted)" }}>
                Attach Knowledge Files to Chat ({selectedKnowledgeDocIds.length} active)
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {knowledgeDocs.map((doc) => {
                  const active = selectedKnowledgeDocIds.includes(doc.id);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onToggleKnowledgeDocId(doc.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer flex items-center gap-1 ${
                        active ? "mayra-accent-btn" : "mayra-panel"
                      }`}
                    >
                      <FileText className="w-3 h-3" />
                      <span className="truncate max-w-[180px]">{doc.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-[11px] pt-1 border-t flex flex-wrap gap-x-3 gap-y-1" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
            <span>Active Context:</span>
            <span>History {Math.min(messages.length, 10)} msgs</span>
            <span>· Memory {sessionMemoryEnabled ? "ON" : "OFF"}</span>
            <span>· Project {includeProjectContext && activeProject ? activeProject.title : "None"}</span>
            <span>· Files {selectedKnowledgeDocIds.length}</span>
          </div>
        </div>
      )}

      {/* Messages Thread (Authentic ChatGPT minimal layout) */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 pt-4">
        <div className="max-w-3xl mx-auto w-full space-y-6 pb-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center text-center py-20 px-4 space-y-4">
              <div className="relative flex items-center justify-center">
                <div
                  className="absolute w-28 h-28 rounded-full pointer-events-none blur-2xl opacity-55"
                  style={{
                    background: isHaunted
                      ? "radial-gradient(circle, rgba(244,63,94,0.55), transparent 70%)"
                      : "radial-gradient(circle, rgba(236,72,153,0.45), rgba(168,85,247,0.28), transparent 70%)",
                  }}
                />
                <img
                  src={profile.aiAvatarUrl}
                  alt={profile.aiName}
                  referrerPolicy="no-referrer"
                  className="relative w-16 h-16 rounded-full object-cover border-2 shadow-xl"
                  style={{
                    borderColor: isHaunted ? "rgba(244,63,94,0.55)" : "rgba(236,72,153,0.45)",
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
                  {isHaunted ? "The shadows are listening..." : "What shall we build today?"}
                </h2>
                <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  {language} mode ready. Ask anything, control your browser or Linux desktop, or trigger voice actions.
                </p>
              </div>
            </div>
          )}

          {messages.map((msg, msgIdx) => {
            const isUser = msg.role === "user";
            const prevUserMsg = !isUser && msgIdx > 0 && messages[msgIdx - 1]?.role === "user"
              ? messages[msgIdx - 1]
              : null;
            const visualPayload = !isUser
              ? detectVisualExplainer(prevUserMsg?.content || msg.content)
              : null;
            return (
              <div
                key={msg.id}
                className={`group mayra-msg-enter flex items-start gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <img
                    src={profile.aiAvatarUrl}
                    alt={profile.aiName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border shrink-0 mt-0.5"
                    style={{ borderColor: isHaunted ? "rgba(244,63,94,0.45)" : "rgba(236,72,153,0.35)" }}
                  />
                )}

                <div
                  className={
                    isUser
                      ? `max-w-[82%] sm:max-w-[70%] rounded-3xl px-5 py-3 border ${bubbleClass}`
                      : "min-w-0 flex-1 max-w-full pt-0.5"
                  }
                  style={
                    isUser
                      ? {
                          background: isHaunted
                            ? "rgba(185, 28, 52, 0.24)"
                            : studio.isLight
                              ? "linear-gradient(135deg, #f3e8ff 0%, #fce7f3 100%)"
                              : "linear-gradient(135deg, rgba(236,72,153,0.18) 0%, rgba(124,58,237,0.2) 100%)",
                          borderColor: isHaunted
                            ? "rgba(244, 63, 94, 0.4)"
                            : studio.isLight
                              ? "rgba(192, 38, 211, 0.18)"
                              : "rgba(236, 72, 153, 0.26)",
                          color: isHaunted ? "#ffe4e6" : "var(--m-text)",
                        }
                      : undefined
                  }
                >
                  {!isUser && (
                    <div className="flex items-center gap-2 mb-1 text-[11px]" style={{ color: "var(--m-muted)" }}>
                      <span className="font-semibold" style={{ color: "var(--m-text)" }}>
                        {profile.aiName}
                      </span>
                      {msg.modelUsed && (
                        <span className="opacity-65 truncate max-w-[200px]" title={msg.failoverReason ? `Failover: ${msg.failoverReason}` : undefined}>
                          {msg.modelUsed}
                        </span>
                      )}
                      {typeof msg.latencyMs === "number" && msg.latencyMs > 0 && (
                        <span className="opacity-50 font-mono-tabular">
                          {(msg.latencyMs / 1000).toFixed(1)}s
                        </span>
                      )}
                      {msg.editedAt && <span className="opacity-60">(edited)</span>}
                      {msg.isPartial && <span className="text-amber-400/80">(partial)</span>}
                    </div>
                  )}

                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Attached visual"
                      referrerPolicy="no-referrer"
                      className="max-h-56 rounded-xl mb-2.5 border object-contain"
                      style={{ borderColor: "var(--m-border)" }}
                    />
                  )}

                  {!msg.imagePreview && msg.attachmentName && (
                    <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/25 text-[11px]">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{msg.attachmentName}</span>
                    </div>
                  )}

                  {isUser && editingMsgId === msg.id && onEditMessage ? (
                    <div className="space-y-2 text-xs min-w-[240px]">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="mayra-input w-full px-2.5 py-1.5 text-xs text-white"
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (editDraft.trim()) onEditMessage(msg.id, editDraft.trim(), "regenerate");
                            setEditingMsgId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-black/40 text-white font-semibold cursor-pointer"
                        >
                          Save &amp; Regenerate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editDraft.trim()) onEditMessage(msg.id, editDraft.trim(), "branch");
                            setEditingMsgId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-black/25 text-white font-semibold cursor-pointer"
                        >
                          Save as Branch
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-2 py-1 text-white/80 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : isUser ? (
                    <p className="text-[14px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-[14px] leading-7">
                        <MarkdownText text={msg.content} />
                      </div>
                      {visualPayload && (
                        <VisualExplainerCard
                          payload={visualPayload}
                          onOpenJapan={onOpenJapan}
                        />
                      )}
                    </div>
                  )}

                  {msg.autoSavedKeys && msg.autoSavedKeys.length > 0 && (
                    <div
                      className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400/90"
                    >
                      <Brain className="w-3.5 h-3.5" />
                      <span>Saved to Memory: {msg.autoSavedKeys.join(", ")}</span>
                    </div>
                  )}

                  {msg.actions &&
                    msg.actions.map((act, idx) => (
                      <ActionCard
                        key={idx}
                        action={act}
                        enableYouTubeEmbed={enableYouTubeEmbed}
                        isLatestYouTube={`${msg.id}-${idx}` === latestYouTubeKey}
                        activeMediaCommand={activeMediaCommand}
                        onNavigatePage={onNavigatePage}
                        onRequestPermission={onRequestPermission}
                        onTrustContact={onTrustContact}
                        onSaveDraftToFile={onSaveDraftToFile}
                        onOpenMapView={onOpenMapView}
                      />
                    ))}

                  {msg.executionPlan && msg.executionPlan.steps.length > 1 && (
                    <div
                      className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]"
                      style={{ color: "var(--m-muted)" }}
                    >
                      <span className="font-medium opacity-75">Steps:</span>
                      {msg.executionPlan.steps.map((st, idx) => {
                        const color =
                          st.status === "completed"
                            ? "text-emerald-400"
                            : st.status === "blocked"
                              ? "text-amber-400"
                              : "opacity-75";
                        return (
                          <React.Fragment key={st.id}>
                            <span title={st.outcomeDetail || `Tool: ${st.toolHint}`} className={color}>
                              {st.id}. {st.title}
                            </span>
                            {idx < msg.executionPlan!.steps.length - 1 && (
                              <span className="opacity-40">→</span>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}

                  {msg.agentTrace && msg.agentTrace.length > 0 && (
                    <div
                      className="mt-2 text-[11px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 opacity-65"
                      style={{ color: "var(--m-muted)" }}
                    >
                      <span>MAYRA</span>
                      {msg.agentTrace.map((t, i) => (
                        <span key={i} title={`${t.tool} (${t.status}): ${t.detail}`}>
                          · {t.tool.replace(/^desktop_/, "").replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Subtle bottom action row (ChatGPT style) */}
                  <div
                    className={`mt-1.5 flex items-center gap-2 transition-opacity ${
                      isUser
                        ? "justify-end opacity-0 group-hover:opacity-100"
                        : "justify-start opacity-60 group-hover:opacity-100"
                    }`}
                  >
                    {isUser ? (
                      <>
                        {onEditMessage && !isThinking && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditDraft(msg.content);
                            }}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            title="Edit message"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onBranchFromMessage && (
                          <button
                            type="button"
                            onClick={() => onBranchFromMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            title="Branch conversation from here"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="p-1 rounded hover:bg-white/10 cursor-pointer"
                          title="Copy message"
                        >
                          {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        {onDeleteMessage && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            title="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSpeakMessage(msg.spokenText || msg.content)}
                          className="p-1 rounded hover:bg-white/10 cursor-pointer"
                          style={{ color: "var(--m-muted)" }}
                          title="Read aloud"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="p-1 rounded hover:bg-white/10 cursor-pointer"
                          style={{ color: "var(--m-muted)" }}
                          title="Copy reply"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {onRegenerateMessage && !isThinking && (
                          <button
                            type="button"
                            onClick={() => onRegenerateMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            style={{ color: "var(--m-muted)" }}
                            title="Regenerate response"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onContinueMessage && !isThinking && (
                          <button
                            type="button"
                            onClick={() => onContinueMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            style={{ color: "var(--m-muted)" }}
                            title="Continue response"
                          >
                            <FastForward className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onBranchFromMessage && (
                          <button
                            type="button"
                            onClick={() => onBranchFromMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 cursor-pointer"
                            style={{ color: "var(--m-muted)" }}
                            title="Branch conversation from this reply"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteMessage && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            className="p-1 rounded hover:bg-white/10 hover:text-rose-400 cursor-pointer"
                            style={{ color: "var(--m-muted)" }}
                            title="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>

                {msg.groundingSources && msg.groundingSources.length > 0 && (() => {
                  const webSources = msg.groundingSources.filter((s) => s.kind !== "maps");
                  const mapsSources = msg.groundingSources.filter((s) => s.kind === "maps");
                  return (
                    <div
                      className="mt-2.5 pt-2 border-t space-y-2 text-[11px]"
                      style={{ borderColor: "var(--m-border)" }}
                    >
                      {webSources.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-semibold" style={{ color: "var(--m-muted)" }}>
                            Verified Web Sources
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {webSources.slice(0, 5).map((src, idx) => (
                              <a
                                key={idx}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:opacity-80 flex items-center gap-1"
                                style={{ color: "var(--m-accent)" }}
                              >
                                <span className="truncate max-w-[220px]">{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {mapsSources.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold flex items-center gap-1" style={{ color: "var(--m-muted)" }}>
                              <MapPin className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                              Verified Google Maps Places
                            </span>
                            {onOpenMapView && (
                              <button
                                type="button"
                                onClick={() => onOpenMapView(undefined, mapsSources)}
                                className="text-[10px] font-semibold underline cursor-pointer"
                                style={{ color: "var(--m-accent)" }}
                              >
                                View in Maps
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {mapsSources.slice(0, 6).map((src, idx) => (
                              <div key={idx} className="mayra-panel p-2 space-y-1">
                                <a
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold hover:underline flex items-center justify-between gap-1"
                                  style={{ color: "var(--m-accent)" }}
                                >
                                  <span className="truncate">{src.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                                {src.reviewSnippets && src.reviewSnippets.length > 0 && (
                                  <p className="text-[10px] italic line-clamp-2" style={{ color: "var(--m-muted)" }}>
                                    &ldquo;{src.reviewSnippets[0]}&rdquo;
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Response Quality Feedback + Context Transparency (Assistant Messages Only) */}
                {!isUser && (msg.contextSources || onSubmitFeedback) && (
                  <div
                    className="mt-2.5 pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}
                  >
                    {onSubmitFeedback ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSubmitFeedback(msg.id, "helpful");
                            setFeedbackOpenId(null);
                          }}
                          className={`p-1 rounded cursor-pointer transition-colors ${
                            msg.feedback?.rating === "helpful"
                              ? "text-emerald-400 bg-emerald-500/15"
                              : "opacity-70 hover:opacity-100"
                          }`}
                          title="Helpful response"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackOpenId(feedbackOpenId === msg.id ? null : msg.id);
                          }}
                          className={`p-1 rounded cursor-pointer transition-colors ${
                            msg.feedback?.rating === "not_helpful"
                              ? "text-rose-400 bg-rose-500/15"
                              : "opacity-70 hover:opacity-100"
                          }`}
                          title="Not helpful — report issue"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        {msg.feedback && (
                          <span className="text-[10px]">
                            {msg.feedback.rating === "helpful" ? "Marked helpful" : `Feedback saved (${msg.feedback.reason || "noted"})`}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span />
                    )}

                    {msg.contextSources && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedContextId(expandedContextId === msg.id ? null : msg.id)
                        }
                        className="flex items-center gap-1 text-[10px] hover:opacity-100 opacity-80 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>
                          Context: {msg.contextSources.historyCount} msgs · {msg.contextSources.memoryCount} mem
                          {msg.contextSources.projectTitle ? ` · ${msg.contextSources.projectTitle}` : ""}
                          {msg.contextSources.knowledgeFiles.length > 0
                            ? ` · ${msg.contextSources.knowledgeFiles.length} files`
                            : ""}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {!isUser && expandedContextId === msg.id && msg.contextSources && (
                  <div className="mt-2 mayra-panel p-2.5 text-[11px] space-y-1">
                    <div className="font-bold" style={{ color: "var(--m-accent)" }}>
                      Active Context Summary
                    </div>
                    <div>History messages used: {msg.contextSources.historyCount}</div>
                    <div>Long-term memory entries: {msg.contextSources.memoryCount}</div>
                    {msg.contextSources.projectTitle && (
                      <div>Project workspace: {msg.contextSources.projectTitle}</div>
                    )}
                    {msg.contextSources.knowledgeFiles.length > 0 && (
                      <div>Knowledge files: {msg.contextSources.knowledgeFiles.join(", ")}</div>
                    )}
                    {msg.contextSources.connectedIntegrations.length > 0 && (
                      <div>
                        Connected integrations: {msg.contextSources.connectedIntegrations.join(", ")}
                      </div>
                    )}
                  </div>
                )}

                {!isUser && feedbackOpenId === msg.id && onSubmitFeedback && (
                  <div className="mt-2 mayra-panel p-2.5 space-y-2 text-xs">
                    <div className="font-semibold">What could be better?</div>
                    <div className="flex flex-wrap gap-1">
                      {["Inaccurate", "Incomplete", "Too slow", "Wrong tool", "Formatting"].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setFeedbackReason(r)}
                          className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                            feedbackReason === r ? "mayra-accent-btn" : "mayra-card"
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Optional details..."
                      className="mayra-input w-full px-2 py-1 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSubmitFeedback(msg.id, "not_helpful", feedbackReason, feedbackComment.trim());
                          setFeedbackComment("");
                          setFeedbackOpenId(null);
                        }}
                        className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Submit Feedback
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedbackOpenId(null)}
                        className="text-[11px] opacity-75 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isThinking && (
          <div className="flex items-start gap-3">
            <img
              src={profile.aiAvatarUrl}
              alt={profile.aiName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border shrink-0 mt-0.5"
              style={{ borderColor: "var(--m-border)" }}
            />
            <div className="py-1 text-xs flex items-center gap-2.5" style={{ color: "var(--m-muted)" }}>
              <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "var(--m-accent)" }} />
              <span>Thinking...</span>
              {onStopGeneration && (
                <button
                  type="button"
                  onClick={onStopGeneration}
                  className="px-2 py-0.5 rounded-md border text-[11px] font-medium text-rose-400 flex items-center gap-1 cursor-pointer hover:bg-rose-500/10"
                  style={{ borderColor: "var(--m-border)" }}
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
};
