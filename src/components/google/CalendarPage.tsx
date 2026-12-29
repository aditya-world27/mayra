import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import {
  CalendarEventItem,
  FreeCalendarSlot,
  createCalendarEvent,
  deleteCalendarEvent,
  findFreeCalendarSlots,
  listCalendarEventsInRange,
  updateCalendarEvent,
} from "../../lib/workspaceApi";
import {
  GoogleServiceShell,
  PendingWorkspaceMutation,
  useGoogleServiceConnection,
} from "./GoogleServiceShell";
import { calendarPlugin } from "../../plugins/manifests/calendarPlugin";
import { getPluginSettings } from "../../plugins/store";

interface CalendarPageProps {
  onAskMayra: (prompt: string) => void;
}

export const CalendarPage: React.FC<CalendarPageProps> = ({ onAskMayra }) => {
  const {
    token,
    wsUser,
    hasRequiredScope,
    emergencyStopped,
    connecting,
    authNotice,
    connect,
    disconnectAll,
    parseError,
  } = useGoogleServiceConnection("calendar");

  const [agendaMode, setAgendaMode] = useState<"day" | "week">("week");
  const [anchorDate, setAnchorDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Create / Edit event state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evStartTime, setEvStartTime] = useState("10:00");
  const [evEndTime, setEvEndTime] = useState("11:00");
  const [evLocation, setEvLocation] = useState("");
  const [evDescription, setEvDescription] = useState("");
  const [evAddMeet, setEvAddMeet] = useState(false);

  // Free Slots Finder state
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slotDuration, setSlotDuration] = useState(() => {
    const s = getPluginSettings(calendarPlugin);
    return Number(s.defaultDurationMin) || 30;
  });
  const [freeSlots, setFreeSlots] = useState<FreeCalendarSlot[]>([]);
  const [findingSlots, setFindingSlots] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingWorkspaceMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadAgenda = useCallback(async () => {
    if (!token || !hasRequiredScope || emergencyStopped) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const start = new Date(`${anchorDate}T00:00:00`);
      const end = new Date(start);
      end.setDate(start.getDate() + (agendaMode === "day" ? 1 : 7));
      const items = await listCalendarEventsInRange(
        token,
        start.toISOString(),
        end.toISOString(),
        50
      );
      setEvents(items);
    } catch (err) {
      setErrorMsg(parseError(err).message);
    } finally {
      setLoading(false);
    }
  }, [token, hasRequiredScope, emergencyStopped, anchorDate, agendaMode, parseError]);

  useEffect(() => {
    if (token && hasRequiredScope && !emergencyStopped) {
      void loadAgenda();
    }
  }, [token, hasRequiredScope, emergencyStopped, loadAgenda]);

  const shiftAnchorDate = (deltaDays: number) => {
    const d = new Date(`${anchorDate}T00:00:00`);
    d.setDate(d.getDate() + deltaDays);
    setAnchorDate(d.toISOString().slice(0, 10));
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEvTitle("");
    setEvDate(anchorDate);
    setEvStartTime("10:00");
    setEvEndTime("11:00");
    setEvLocation("");
    setEvDescription("");
    setEvAddMeet(false);
  };

  const startEditEvent = (ev: CalendarEventItem) => {
    setEditingEventId(ev.id);
    setEvTitle(ev.summary);
    setEvLocation(ev.location || "");
    setEvDescription(ev.description || "");
    setEvAddMeet(false);
    if (ev.start && ev.start.includes("T")) {
      const sd = new Date(ev.start);
      const ed = ev.end ? new Date(ev.end) : new Date(sd.getTime() + 60 * 60_000);
      const pad = (n: number) => String(n).padStart(2, "0");
      setEvDate(`${sd.getFullYear()}-${pad(sd.getMonth() + 1)}-${pad(sd.getDate())}`);
      setEvStartTime(`${pad(sd.getHours())}:${pad(sd.getMinutes())}`);
      setEvEndTime(`${pad(ed.getHours())}:${pad(ed.getMinutes())}`);
    } else if (ev.start) {
      setEvDate(ev.start.slice(0, 10));
    }
  };

  const handleFindFreeSlots = async () => {
    if (!token) return;
    setFindingSlots(true);
    setErrorMsg(null);
    try {
      const s = getPluginSettings(calendarPlugin);
      const workStartHour = Number(s.workStartHour ?? 9);
      const workEndHour = Number(s.workEndHour ?? 19);
      const slots = await findFreeCalendarSlots(token, {
        dateIso: slotDate,
        durationMinutes: slotDuration,
        workStartHour,
        workEndHour,
      });
      setFreeSlots(slots);
      setStatusMsg(
        slots.length > 0
          ? `Found ${slots.length} available ${slotDuration}m slot(s) on ${slotDate}.`
          : `No open ${slotDuration}m slots between ${workStartHour}:00 and ${workEndHour}:00 on ${slotDate}.`
      );
    } catch (err) {
      setErrorMsg(parseError(err).message);
    } finally {
      setFindingSlots(false);
    }
  };

  const runConfirm = async () => {
    if (!pendingConfirm) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      setErrorMsg(parseError(err).message);
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  return (
    <GoogleServiceShell
      serviceId="calendar"
      title="Google Calendar"
      subtitle="Day/Week agenda, create/edit/delete events, and free time-slot finder"
      icon={Calendar}
      token={token}
      wsUser={wsUser}
      hasRequiredScope={hasRequiredScope}
      emergencyStopped={emergencyStopped}
      connecting={connecting}
      loading={loading}
      errorMsg={errorMsg}
      statusMsg={statusMsg}
      authNotice={authNotice}
      pendingConfirm={pendingConfirm}
      mutating={mutating}
      onConnect={() => void connect()}
      onRefresh={() => void loadAgenda()}
      onDisconnectAll={disconnectAll}
      onAskMayra={() =>
        onAskMayra(
          `Review my upcoming Google Calendar (${agendaMode} starting ${anchorDate}) and help me prioritize or find focus blocks:\n` +
            events
              .slice(0, 12)
              .map((e) => `- ${e.summary} (${e.start})`)
              .join("\n")
        )
      }
      onCancelConfirm={() => setPendingConfirm(null)}
      onRunConfirm={() => void runConfirm()}
      connectBenefits="Connect Google Calendar with incremental permissions to view your Day and Week agenda, find free scheduling slots, and create, edit, or delete events with confirmation."
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="mayra-card p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAgendaMode("day")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                agendaMode === "day" ? "mayra-accent-btn" : "mayra-panel"
              }`}
            >
              Day Agenda
            </button>
            <button
              type="button"
              onClick={() => setAgendaMode("week")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                agendaMode === "week" ? "mayra-accent-btn" : "mayra-panel"
              }`}
            >
              Week Agenda
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftAnchorDate(agendaMode === "day" ? -1 : -7)}
              className="mayra-panel p-1.5 cursor-pointer"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="mayra-input px-2.5 py-1 text-xs font-mono-tabular"
            />
            <button
              type="button"
              onClick={() => setAnchorDate(new Date().toISOString().slice(0, 10))}
              className="mayra-panel px-2.5 py-1 text-xs font-semibold cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftAnchorDate(agendaMode === "day" ? 1 : 7)}
              className="mayra-panel p-1.5 cursor-pointer"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Agenda List */}
          <div className="lg:col-span-7 mayra-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
                {agendaMode === "day" ? `Day Schedule · ${anchorDate}` : `7-Day Agenda from ${anchorDate}`} ({events.length})
              </div>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>

            {loading && events.length === 0 ? (
              <div className="space-y-2">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="mayra-panel p-3 space-y-2 animate-pulse">
                    <div className="h-3 bg-white/10 rounded w-1/2" />
                    <div className="h-2.5 bg-white/5 rounded w-1/3" />
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="mayra-panel p-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                No events scheduled in this {agendaMode} range.
              </div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {events.map((ev) => (
                  <div key={ev.id} className="mayra-panel p-3 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0 space-y-1">
                      <div className="font-bold truncate">{ev.summary}</div>
                      <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-accent)" }}>
                        {new Date(ev.start).toLocaleString()}
                        {ev.end ? ` → ${new Date(ev.end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                      </div>
                      {ev.location && (
                        <div className="text-[11px] flex items-center gap-1" style={{ color: "var(--m-muted)" }}>
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{ev.location}</span>
                        </div>
                      )}
                      {ev.description && (
                        <div className="text-[11px] opacity-80 line-clamp-2">{ev.description}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {ev.hangoutLink && (
                        <a
                          href={ev.hangoutLink}
                          target="_blank"
                          rel="noreferrer"
                          className="mayra-card px-2 py-1 text-[10px] font-semibold text-sky-300 flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" />
                          <span>Meet</span>
                        </a>
                      )}
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 mayra-card cursor-pointer"
                          title="Open in Google Calendar"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditEvent(ev)}
                        className="p-1.5 mayra-card cursor-pointer"
                        title="Edit Event"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {token && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: "Delete Calendar Event?",
                              description: `Permanently delete "${ev.summary}" (${new Date(ev.start).toLocaleString()}) from your primary calendar?`,
                              destructive: true,
                              confirmLabel: "Delete Event",
                              onConfirm: async () => {
                                await deleteCalendarEvent(token, ev.id);
                                setStatusMsg(`Deleted "${ev.summary}".`);
                                if (editingEventId === ev.id) resetEventForm();
                                await loadAgenda();
                              },
                            })
                          }
                          className="p-1.5 opacity-75 hover:text-rose-400 cursor-pointer"
                          title="Delete Event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Create/Edit Form + Free Slots Finder */}
          <div className="lg:col-span-5 space-y-4">
            {/* Create / Edit Form */}
            <div className="mayra-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                  <span>{editingEventId ? "Edit Calendar Event" : "Create Event"}</span>
                </div>
                {editingEventId && (
                  <button
                    type="button"
                    onClick={resetEventForm}
                    className="text-[11px] underline cursor-pointer"
                    style={{ color: "var(--m-muted)" }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <input
                type="text"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Event title"
                className="mayra-input w-full px-3 py-1.5 text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="mayra-input px-2 py-1.5 text-xs font-mono-tabular"
                />
                <input
                  type="time"
                  value={evStartTime}
                  onChange={(e) => setEvStartTime(e.target.value)}
                  className="mayra-input px-2 py-1.5 text-xs font-mono-tabular"
                />
                <input
                  type="time"
                  value={evEndTime}
                  onChange={(e) => setEvEndTime(e.target.value)}
                  className="mayra-input px-2 py-1.5 text-xs font-mono-tabular"
                />
              </div>
              <input
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Location (optional)"
                className="mayra-input w-full px-3 py-1.5 text-xs"
              />
              <textarea
                rows={2}
                value={evDescription}
                onChange={(e) => setEvDescription(e.target.value)}
                placeholder="Notes / agenda description (optional)"
                className="mayra-input w-full px-3 py-1.5 text-xs"
              />
              {!editingEventId && (
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evAddMeet}
                    onChange={(e) => setEvAddMeet(e.target.checked)}
                  />
                  <span>Generate &amp; attach Google Meet link</span>
                </label>
              )}

              <button
                type="button"
                disabled={!token || !evTitle.trim()}
                onClick={() => {
                  if (!token) return;
                  const startIso = `${evDate}T${evStartTime}:00`;
                  const endIso = `${evDate}T${evEndTime}:00`;
                  if (editingEventId) {
                    setPendingConfirm({
                      title: "Save Calendar Event Changes?",
                      description: `Update event "${evTitle.trim()}"?`,
                      previewText: `${evDate} · ${evStartTime} - ${evEndTime}${evLocation ? `\nLocation: ${evLocation}` : ""}`,
                      confirmLabel: "Save Changes",
                      onConfirm: async () => {
                        await updateCalendarEvent(token, editingEventId, {
                          summary: evTitle,
                          startIso,
                          endIso,
                          location: evLocation,
                          description: evDescription,
                        });
                        setStatusMsg(`Updated "${evTitle.trim()}".`);
                        resetEventForm();
                        await loadAgenda();
                      },
                    });
                  } else {
                    setPendingConfirm({
                      title: "Create Calendar Event?",
                      description: `Add "${evTitle.trim()}" to your primary Google Calendar?`,
                      previewText: `${evDate} · ${evStartTime} - ${evEndTime}${evAddMeet ? " (with Meet)" : ""}${evLocation ? `\nLocation: ${evLocation}` : ""}`,
                      confirmLabel: "Create Event",
                      onConfirm: async () => {
                        await createCalendarEvent(token, {
                          summary: evTitle,
                          startIso,
                          endIso,
                          location: evLocation,
                          description: evDescription,
                          addMeet: evAddMeet,
                        });
                        setStatusMsg(`Created "${evTitle.trim()}".`);
                        resetEventForm();
                        await loadAgenda();
                      },
                    });
                  }
                }}
                className="mayra-accent-btn w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingEventId ? "Review & Update Event" : "Review & Create Event"}</span>
              </button>
            </div>

            {/* Free Slots Finder */}
            <div className="mayra-card p-4 space-y-2.5">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Free Slots Finder (09:00 – 19:00)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="mayra-input px-2.5 py-1.5 text-xs font-mono-tabular flex-1"
                />
                <select
                  value={slotDuration}
                  onChange={(e) => setSlotDuration(Number(e.target.value))}
                  className="mayra-input px-2.5 py-1.5 text-xs"
                >
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </select>
                <button
                  type="button"
                  disabled={findingSlots}
                  onClick={() => void handleFindFreeSlots()}
                  className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {findingSlots ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
                  <span>Find Slots</span>
                </button>
              </div>

              {freeSlots.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pt-1">
                  {freeSlots.map((slot) => (
                    <button
                      key={slot.startIso}
                      type="button"
                      onClick={() => {
                        setEditingEventId(null);
                        setEvDate(slotDate);
                        setEvStartTime(slot.startHHMM);
                        setEvEndTime(slot.endHHMM);
                        setStatusMsg(`Selected ${slot.startHHMM}–${slot.endHHMM} on ${slotDate}. Add a title above.`);
                      }}
                      className="mayra-panel p-2 text-[11px] font-mono-tabular hover:border-[var(--m-accent)] border border-transparent text-left cursor-pointer"
                    >
                      {slot.startHHMM} – {slot.endHHMM}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </GoogleServiceShell>
  );
};
