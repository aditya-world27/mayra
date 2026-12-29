import React, { useState } from "react";
import {
  Bell,
  BellRing,
  Clock,
  Play,
  Plus,
  Repeat,
  Trash2,
  Volume2,
} from "lucide-react";
import { CustomNotificationAlert, NotificationSettings } from "../types/mayra";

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
    </div>
  );
};
