import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  Clock,
  Play,
  Plus,
  Repeat,
  Trash2,
  Volume2,
  Mail,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { CustomNotificationAlert, NotificationSettings } from "../types/mayra";
import {
  loadBridgePrefs,
  openWhatsAppWebSafely,
  pollUnreadPriorityGmail,
  saveBridgePrefs,
  type NotificationBridgePrefs,
  type PriorityEmailAlert,
} from "../lib/notificationBridge";

interface CustomNotificationsPanelProps {
  notificationsPrefs: NotificationSettings;
  onUpdateNotificationsPrefs: (next: NotificationSettings) => void;
  onTestNotification?: (alert: CustomNotificationAlert) => void;
  compact?: boolean;
}

export const CustomNotificationsPanel: React.FC<CustomNotificationsPanelProps> = ({
  notificationsPrefs,
  onUpdateNotificationsPrefs,
  onTestNotification,
  compact = false,
}) => {
  const alerts = notificationsPrefs.customAlerts || [];
  const [composerOpen, setComposerOpen] = useState(!compact);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [repeat, setRepeat] = useState<"daily" | "once" | "interval">("daily");
  const [timeHHMM, setTimeHHMM] = useState("09:00");
  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [priority, setPriority] = useState<"normal" | "urgent">("normal");
  const [sound, setSound] = useState(true);
  const [desktopPush, setDesktopPush] = useState(true);
  const [testedId, setTestedId] = useState<string | null>(null);
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const [bridgePrefs, setBridgePrefs] = useState<NotificationBridgePrefs>(() => loadBridgePrefs());
  const [gmailAlerts, setGmailAlerts] = useState<PriorityEmailAlert[]>([]);
  const [gmailStatus, setGmailStatus] = useState<string | null>(null);
  const [pollingGmail, setPollingGmail] = useState(false);
  const seenGmailIdsRef = useRef<Set<string>>(new Set());

  const updateBridge = (patch: Partial<NotificationBridgePrefs>) => {
    const next = { ...bridgePrefs, ...patch };
    setBridgePrefs(next);
    saveBridgePrefs(next);
  };

  const notifyNewEmails = (items: PriorityEmailAlert[]) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    for (const em of items) {
      if (seenGmailIdsRef.current.has(em.id)) continue;
      seenGmailIdsRef.current.add(em.id);
      if (em.priority === "urgent" || em.priority === "important") {
        try {
          new Notification(
            `${em.priority === "urgent" ? "URGENT Email" : "Important Email"}: ${em.subject}`,
            { body: `From: ${em.from}`, tag: `mayra-gmail-${em.id}` }
          );
        } catch {
          // Browser blocked notification creation
        }
      }
    }
  };

  const handleCheckGmailNow = async () => {
    setPollingGmail(true);
    setGmailStatus(null);
    const res = await pollUnreadPriorityGmail({
      voiceCallActive: false,
      keywords: bridgePrefs.priorityKeywords,
      maxResults: 5,
    });
    setPollingGmail(false);
    if (!res.ok) {
      setGmailStatus(res.error || "Gmail readonly not connected.");
      return;
    }
    setGmailAlerts(res.alerts);
    notifyNewEmails(res.alerts);
    const permNote =
      browserPerm === "denied"
        ? " (Browser alerts blocked in site settings.)"
        : browserPerm === "default"
          ? " (Click Allow Browser Alerts for desktop popups.)"
          : "";
    setGmailStatus(
      res.alerts.length === 0
        ? "No unread priority messages in the last 2 days."
        : `Found ${res.alerts.length} unread message(s) (metadata only).${permNote}`
    );
  };

  // Automatic interval polling when enabled (enforced >= 120s minimum interval)
  useEffect(() => {
    if (!bridgePrefs.gmailPollingEnabled) return;
    const waitMs = Math.max(120, Number(bridgePrefs.pollIntervalSec) || 120) * 1000;
    const timer = window.setInterval(() => {
      void (async () => {
        const res = await pollUnreadPriorityGmail({
          voiceCallActive: false,
          keywords: bridgePrefs.priorityKeywords,
          maxResults: 5,
        });
        if (res.ok) {
          setGmailAlerts(res.alerts);
          notifyNewEmails(res.alerts);
        } else {
          setGmailStatus(res.error || "Gmail polling skipped.");
        }
      })();
    }, waitMs);
    return () => window.clearInterval(timer);
  }, [bridgePrefs.gmailPollingEnabled, bridgePrefs.pollIntervalSec, bridgePrefs.priorityKeywords]);

  const requestBrowserPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const res = await Notification.requestPermission();
      setBrowserPerm(res);
    } catch {
      // Ignore permission dialog failures
    }
  };

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const newAlert: CustomNotificationAlert = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      message: message.trim() || cleanTitle,
      repeat,
      timeHHMM: repeat === "interval" ? undefined : timeHHMM,
      intervalMinutes: repeat === "interval" ? Math.max(1, Math.min(1440, intervalMinutes)) : undefined,
      priority,
      sound,
      desktopPush,
      enabled: true,
    };
    onUpdateNotificationsPrefs({
      ...notificationsPrefs,
      customAlerts: [newAlert, ...alerts],
    });
    setTitle("");
    setMessage("");
    setPriority("normal");
    if (compact) setComposerOpen(false);
  };

  const toggleAlert = (id: string) => {
    onUpdateNotificationsPrefs({
      ...notificationsPrefs,
      customAlerts: alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)),
    });
  };

  const deleteAlert = (id: string) => {
    onUpdateNotificationsPrefs({
      ...notificationsPrefs,
      customAlerts: alerts.filter((a) => a.id !== id),
    });
  };

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <BellRing className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
          <span>Custom Notifications ({alerts.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          {browserPerm === "default" && (
            <button
              type="button"
              onClick={() => void requestBrowserPermission()}
              className="mayra-panel px-2 py-1 text-[10px] font-semibold text-amber-300 cursor-pointer"
            >
              Allow Browser Alerts
            </button>
          )}
          {compact && (
            <button
              type="button"
              onClick={() => setComposerOpen((v) => !v)}
              className="mayra-accent-btn px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>{composerOpen ? "Close" : "Add Alert"}</span>
            </button>
          )}
        </div>
      </div>

      {composerOpen && (
        <form
          onSubmit={handleAddAlert}
          className={`${compact ? "mayra-card p-2.5" : "mayra-panel p-3.5"} space-y-2`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Alert title (e.g. Standup / Hydration)"
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Notification message..."
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as "daily" | "once" | "interval")}
              className="mayra-input px-2 py-1.5 text-xs"
            >
              <option value="daily">Daily at time</option>
              <option value="once">One-time at time</option>
              <option value="interval">Every N minutes</option>
            </select>

            {repeat === "interval" ? (
              <div className="flex items-center gap-1">
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Every
                </span>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={intervalMinutes}
                  onChange={(e) => setIntervalMinutes(Number(e.target.value) || 15)}
                  className="mayra-input w-16 px-2 py-1 text-xs"
                />
                <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  min
                </span>
              </div>
            ) : (
              <input
                type="time"
                value={timeHHMM}
                onChange={(e) => setTimeHHMM(e.target.value)}
                className="mayra-input px-2 py-1 text-xs"
              />
            )}

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as "normal" | "urgent")}
              className="mayra-input px-2 py-1 text-xs"
              aria-label="Notification priority"
            >
              <option value="normal">Normal Priority</option>
              <option value="urgent">Urgent Alert</option>
            </select>

            <label className="flex items-center gap-1 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={desktopPush}
                onChange={(e) => setDesktopPush(e.target.checked)}
                style={{ accentColor: "var(--m-accent)" }}
              />
              <span>Desktop popup</span>
            </label>

            <label className="flex items-center gap-1 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={sound}
                onChange={(e) => setSound(e.target.checked)}
                style={{ accentColor: "var(--m-accent)" }}
              />
              <span>Spoken cue</span>
            </label>

            <button
              type="submit"
              disabled={!title.trim()}
              className="ml-auto mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Notification</span>
            </button>
          </div>
        </form>
      )}

      {alerts.length === 0 ? (
        <div className="text-[11px] py-1" style={{ color: "var(--m-muted)" }}>
          No custom notifications yet. Add scheduled reminders, study pings, or interval breaks from here.
        </div>
      ) : (
        <div className={`space-y-1.5 ${compact ? "max-h-44 overflow-y-auto pr-0.5" : ""}`}>
          {alerts.map((al) => (
            <div
              key={al.id}
              className={`${compact ? "mayra-card px-2.5 py-2" : "mayra-panel p-3"} flex items-center justify-between gap-2 text-xs`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={`font-bold truncate ${al.enabled ? "" : "line-through opacity-60"}`}>
                    {al.title}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded mayra-card shrink-0 flex items-center gap-1 font-mono-tabular">
                    {al.priority === "urgent" && (
                      <span className="text-rose-400 font-bold mr-1">URGENT ·</span>
                    )}
                    {al.repeat === "interval" ? (
                      <>
                        <Repeat className="w-2.5 h-2.5" style={{ color: "var(--m-accent)" }} />
                        <span>{al.intervalMinutes || 30}m</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-2.5 h-2.5" style={{ color: "var(--m-accent)" }} />
                        <span>
                          {al.timeHHMM || "09:00"} ({al.repeat})
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                  {al.message}
                  {al.sound && (
                    <Volume2 className="inline w-3 h-3 ml-1.5 opacity-80" />
                  )}
                  {al.desktopPush && (
                    <Bell className="inline w-3 h-3 ml-1 opacity-80" />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onTestNotification && (
                  <button
                    type="button"
                    onClick={() => {
                      onTestNotification(al);
                      setTestedId(al.id);
                      window.setTimeout(() => setTestedId((cur) => (cur === al.id ? null : cur)), 2000);
                    }}
                    className="mayra-panel px-2 py-1 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    title="Send this notification now"
                  >
                    <Play className="w-2.5 h-2.5" style={{ color: "var(--m-accent)" }} />
                    <span>{testedId === al.id ? "Sent!" : "Test"}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => toggleAlert(al.id)}
                  className={`w-8 h-4 rounded-full p-0.5 transition-colors cursor-pointer ${
                    al.enabled ? "bg-emerald-500" : "bg-zinc-600"
                  }`}
                  title={al.enabled ? "Pause alert" : "Enable alert"}
                >
                  <div
                    className={`w-3 h-3 rounded-full bg-white transition-transform ${
                      al.enabled ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => deleteAlert(al.id)}
                  className="p-1 text-rose-400 hover:opacity-80 cursor-pointer"
                  title="Delete notification"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Official Gmail Readonly Metadata Alerts & WhatsApp Web Bridge (Free-First) */}
      <div className={`${compact ? "mayra-card p-2.5" : "mayra-panel p-3.5"} space-y-2 text-xs`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            <Mail className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Gmail &amp; WhatsApp Alert Bridge</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCheckGmailNow()}
              disabled={pollingGmail}
              className="mayra-card px-2 py-1 text-[10px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${pollingGmail ? "animate-spin" : ""}`} />
              <span>Check Gmail</span>
            </button>
            <button
              type="button"
              onClick={() => openWhatsAppWebSafely()}
              className="mayra-card px-2 py-1 text-[10px] font-semibold flex items-center gap-1 cursor-pointer text-emerald-300"
              title="Open official WhatsApp Web (no scraping or unofficial automation)"
            >
              <MessageCircle className="w-2.5 h-2.5" />
              <span>WhatsApp Web</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: "var(--m-muted)" }}>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={bridgePrefs.gmailPollingEnabled}
              onChange={(e) => updateBridge({ gmailPollingEnabled: e.target.checked })}
              style={{ accentColor: "var(--m-accent)" }}
            />
            <span>Gmail readonly polling (≥{Math.max(120, bridgePrefs.pollIntervalSec)}s, paused during calls)</span>
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={bridgePrefs.whatsappWebAlertsEnabled}
              onChange={(e) => updateBridge({ whatsappWebAlertsEnabled: e.target.checked })}
              style={{ accentColor: "var(--m-accent)" }}
            />
            <span>Browser alert reminders only</span>
          </label>
        </div>
        {gmailStatus && <div className="text-[11px] opacity-85">{gmailStatus}</div>}
        {gmailAlerts.length > 0 && (
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {gmailAlerts.map((em) => (
              <div key={em.id} className="mayra-card px-2 py-1.5 text-[11px] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{em.subject}</div>
                  <div className="text-[10px] truncate opacity-75">{em.from}</div>
                </div>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded uppercase shrink-0 ${
                    em.priority === "urgent"
                      ? "bg-rose-500/20 text-rose-300"
                      : em.priority === "important"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-white/10 opacity-75"
                  }`}
                >
                  {em.priority}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
