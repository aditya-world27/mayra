import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
  Upload,
  XCircle,
} from "lucide-react";
import {
  LINUX_COMMANDS_CATALOG,
  LINUX_COMMAND_CATEGORIES,
  getSafetyBadgeStyle,
  type LinuxCommandCategory,
  type LinuxCommandEntry,
} from "../data/linuxCommandsCatalog";
import { getDesktopHelperSnapshot, postDesktopHelper } from "../lib/desktopBridge";

interface ProgressItem {
  command_id: string;
  attempts: number;
  correct_count: number;
  wrong_count: number;
  distinct_sessions: number;
  last_session_id: string;
  mastered: boolean;
  next_review_at: string;
  last_practiced_at: string;
  last_feedback: string;
}

interface TutorFeedback {
  correct: boolean;
  score: number;
  verification_mode: string;
  execution_output?: string | null;
  feedback_hinglish: string;
  missing_flags: string[];
}

const LOCAL_PROGRESS_KEY = "mayra_linux_tutor_progress_cache_v1";

function loadLocalProgress(): Record<string, ProgressItem> {
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProgressItem>) : {};
  } catch {
    return {};
  }
}

function saveLocalProgress(map: Record<string, ProgressItem>) {
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function localSyntaxEvaluate(userCmd: string, expectedCmd: string): TutorFeedback {
  const u = userCmd.trim();
  const e = expectedCmd.trim();
  if (/\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\b|\bmkfs\b|\bdd\s+if=/i.test(u)) {
    return {
      correct: false,
      score: 0,
      verification_mode: "safety_block",
      feedback_hinglish: "Ruko! Ye dangerous command pattern hai. Safe dry-run ya -i flag ke saath practice karo.",
      missing_flags: [],
    };
  }
  const uToks = u.split(/\s+/).filter(Boolean);
  const eToks = e.split(/\s+/).filter(Boolean);
  const uBase = uToks[0] || "";
  const eBase = eToks[0] || "";
  const uFlags = new Set(uToks.slice(1).filter((t) => t.startsWith("-")));
  const eFlags = [...new Set(eToks.slice(1).filter((t) => t.startsWith("-")))];
  const missingFlags = eFlags.filter((f) => !uFlags.has(f));

  if (uBase !== eBase) {
    return {
      correct: false,
      score: 15,
      verification_mode: "syntax_check",
      feedback_hinglish: `Galat base command: tumne '${uBase}' likha, sahi '${eBase}' se shuru hota hai.`,
      missing_flags: missingFlags,
    };
  }
  if (u === e) {
    return {
      correct: true,
      score: 100,
      verification_mode: "syntax_check",
      feedback_hinglish: `Shabaash! Bilkul sahi syntax: '${u}'.`,
      missing_flags: [],
    };
  }
  if (missingFlags.length === 0) {
    return {
      correct: true,
      score: 85,
      verification_mode: "syntax_check",
      feedback_hinglish: `Badhiya! Base command aur zaroori flags match ho gaye.`,
      missing_flags: [],
    };
  }
  return {
    correct: false,
    score: Math.max(40, Math.round(80 - missingFlags.length * 18)),
    verification_mode: "syntax_check",
    feedback_hinglish: `Kareeb pahunch gaye! Ye flag(s) miss ho gaye: ${missingFlags.join(", ")}.`,
    missing_flags: missingFlags,
  };
}

export const LinuxTutorPanel: React.FC<{
  onAskMayra?: (prompt: string) => void;
}> = ({ onAskMayra }) => {
  const [subTab, setSubTab] = useState<"explorer" | "tutor" | "quiz" | "progress">("explorer");
  const [category, setCategory] = useState<"All" | LinuxCommandCategory>("All");
  const [query, setQuery] = useState("");
  const [selectedCmd, setSelectedCmd] = useState<LinuxCommandEntry>(LINUX_COMMANDS_CATALOG[0]);
  const [attemptInput, setAttemptInput] = useState("");
  const [runSafeCheck, setRunSafeCheck] = useState(false);
  const [feedback, setFeedback] = useState<TutorFeedback | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, ProgressItem>>(() => loadLocalProgress());
  const [helperOnline, setHelperOnline] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [sessionId] = useState(() => `sess_${new Date().toISOString().slice(0, 10)}`);
  const [studyStage, setStudyStage] = useState<"explain" | "example" | "quiz" | "weak">("explain");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncFromHelper = async () => {
    const snap = getDesktopHelperSnapshot();
    const online = snap.status === "connected";
    setHelperOnline(online);
    if (!online) return;
    try {
      const res = await fetch(`${snap.baseUrl}/tutor/progress`, {
        headers: snap.token ? { "X-Mayra-Token": snap.token } : {},
      });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: ProgressItem[] };
      if (Array.isArray(json.items)) {
        const next: Record<string, ProgressItem> = {};
        for (const item of json.items) next[item.command_id] = item;
        setProgressMap(next);
        saveLocalProgress(next);
      }
    } catch {
      // keep local cache
    }
  };

  useEffect(() => {
    void syncFromHelper();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LINUX_COMMANDS_CATALOG.filter((cmd) => {
      if (category !== "All" && cmd.category !== category) return false;
      if (!q) return true;
      return (
        cmd.name.toLowerCase().includes(q) ||
        cmd.summary.toLowerCase().includes(q) ||
        cmd.hinglishHint.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const stats = useMemo(() => {
    const values = Object.values(progressMap);
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const mastered = values.filter((v) => v.mastered).length;
    const practicedToday = values.filter((v) => (v.last_practiced_at || "").startsWith(todayPrefix)).length;
    const revisionQueue = values.filter((v) => !v.mastered);
    return {
      totalCatalog: LINUX_COMMANDS_CATALOG.length,
      practiced: values.length,
      mastered,
      practicedToday,
      revisionQueue,
    };
  }, [progressMap]);

  const handleCheckAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = attemptInput.trim();
    if (!trimmed) return;
    setStatusNote(null);

    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      const res = await postDesktopHelper("/tutor/attempt", {
        user_command: trimmed,
        expected_command: selectedCmd.exerciseAnswer,
        command_id: selectedCmd.id,
        safety_tier: selectedCmd.safetyTier,
        session_id: sessionId,
        run_safe_check: runSafeCheck && selectedCmd.safetyTier === "safe",
      });
      if (res.ok && res.data) {
        const d = res.data as unknown as TutorFeedback & { progress?: ProgressItem };
        setFeedback({
          correct: Boolean(d.correct),
          score: Number(d.score || 0),
          verification_mode: String(d.verification_mode || "syntax_check"),
          execution_output: d.execution_output,
          feedback_hinglish: String(d.feedback_hinglish || ""),
          missing_flags: Array.isArray(d.missing_flags) ? d.missing_flags : [],
        });
        if (d.progress) {
          const next = { ...progressMap, [selectedCmd.id]: d.progress };
          setProgressMap(next);
          saveLocalProgress(next);
        }
        return;
      }
    }

    // Offline syntax-check fallback with localStorage cache
    const localFb = localSyntaxEvaluate(trimmed, selectedCmd.exerciseAnswer);
    setFeedback(localFb);
    const prev = progressMap[selectedCmd.id];
    const correctCount = (prev?.correct_count || 0) + (localFb.correct ? 1 : 0);
    const distinctSessions =
      (prev?.distinct_sessions || 0) + (localFb.correct && prev?.last_session_id !== sessionId ? 1 : 0);
    const updatedItem: ProgressItem = {
      command_id: selectedCmd.id,
      attempts: (prev?.attempts || 0) + 1,
      correct_count: correctCount,
      wrong_count: (prev?.wrong_count || 0) + (localFb.correct ? 0 : 1),
      distinct_sessions: distinctSessions,
      last_session_id: localFb.correct ? sessionId : prev?.last_session_id || "",
      mastered: correctCount >= 3 && distinctSessions >= 2,
      next_review_at: new Date(Date.now() + 86400000).toISOString(),
      last_practiced_at: new Date().toISOString(),
      last_feedback: localFb.feedback_hinglish,
    };
    const next = { ...progressMap, [selectedCmd.id]: updatedItem };
    setProgressMap(next);
    saveLocalProgress(next);
  };

  const handleExportBackup = async () => {
    const snap = getDesktopHelperSnapshot();
    let payload: unknown = {
      app: "mayra-ai",
      schema_version: 1,
      exported_at: new Date().toISOString(),
      tables: { learning_progress: Object.values(progressMap) },
    };
    if (snap.status === "connected") {
      try {
        const res = await fetch(`${snap.baseUrl}/db/backup`, {
          headers: snap.token ? { "X-Mayra-Token": snap.token } : {},
        });
        if (res.ok) {
          const json = (await res.json()) as { backup?: unknown };
          if (json.backup) payload = json.backup;
        }
      } catch {
        // fallback to cache export
      }
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mayra-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNote("JSON backup downloaded.");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        app?: string;
        tables?: { learning_progress?: ProgressItem[] };
      };
      if (parsed.app !== "mayra-ai" || !parsed.tables) {
        setStatusNote("Invalid backup file format.");
        return;
      }
      const snap = getDesktopHelperSnapshot();
      if (snap.status === "connected") {
        const res = await postDesktopHelper("/db/restore", { backup: parsed, merge: true });
        if (res.ok) {
          setStatusNote("SQLite backup restored & merged.");
          await syncFromHelper();
          return;
        }
      }
      if (Array.isArray(parsed.tables.learning_progress)) {
        const merged = { ...progressMap };
        for (const item of parsed.tables.learning_progress) {
          if (item.command_id) merged[item.command_id] = item;
        }
        setProgressMap(merged);
        saveLocalProgress(merged);
        setStatusNote("Restored learning progress into local cache.");
      }
    } catch {
      setStatusNote("Failed to parse JSON backup.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="mayra-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Terminal className="w-4 h-4" />
            <span>Linux Command Learning Mode &amp; Hinglish Tutor ({stats.totalCatalog} Audited Commands)</span>
          </h3>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Storage: {helperOnline ? "Local SQLite (~/.local/share/mayra/mayra_learning.db)" : "Offline cache (syncs when Desktop Helper connects)"} · Mastery requires ≥3 correct across ≥2 sessions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore</span>
          </button>
          <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
          <button
            type="button"
            onClick={() => void syncFromHelper()}
            className="mayra-panel px-2.5 py-1.5 text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["explorer", "Command Explorer"],
            ["tutor", "Hinglish Tutor & Lab"],
            ["quiz", "Study Loop (Explain → Quiz)"],
            ["progress", `Progress & Revision (${stats.mastered}/${stats.totalCatalog})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              subTab === id ? "mayra-accent-btn" : "mayra-panel"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusNote && <div className="mayra-panel px-3 py-2 text-xs text-emerald-300">{statusNote}</div>}

      {subTab === "explorer" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search commands (e.g. ss, grep, nmap, tar)..."
                  className="mayra-input w-full pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as "All" | LinuxCommandCategory)}
                className="mayra-input px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Categories ({LINUX_COMMANDS_CATALOG.length})</option>
                {LINUX_COMMAND_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-72 overflow-y-auto pr-1">
              {filtered.map((cmd) => {
                const prog = progressMap[cmd.id];
                const active = selectedCmd.id === cmd.id;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      setSelectedCmd(cmd);
                      setFeedback(null);
                      setAttemptInput("");
                    }}
                    className={`p-2.5 text-left rounded-lg border cursor-pointer transition-colors ${
                      active ? "mayra-accent-btn" : "mayra-panel"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-tabular text-xs font-bold">{cmd.name}</span>
                      {prog?.mastered && <Award className="w-3 h-3 text-emerald-300 shrink-0" />}
                    </div>
                    <div className="text-[10px] opacity-75 truncate">{cmd.category}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Command Card */}
          <div className="mayra-panel p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-base font-extrabold">{selectedCmd.name}</span>
              <span className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${getSafetyBadgeStyle(selectedCmd.safetyTier)}`}>
                {selectedCmd.safetyTier.replace("_", " ")}
              </span>
            </div>
            <div className="font-mono-tabular text-[11px] px-2.5 py-1.5 rounded bg-black/30">{selectedCmd.syntax}</div>
            <p>{selectedCmd.summary}</p>
            <p className="text-[11px] italic" style={{ color: "var(--m-accent)" }}>
              Hinglish: {selectedCmd.hinglishHint}
            </p>
            {selectedCmd.flags.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase opacity-70">Key Flags</div>
                {selectedCmd.flags.map((f) => (
                  <div key={f.flag} className="text-[11px]">
                    <span className="font-mono-tabular font-semibold">{f.flag}</span> — {f.meaning}
                  </div>
                ))}
              </div>
            )}
            <div className="text-[10px] font-bold uppercase opacity-70 pt-1">Example &amp; Output</div>
            <pre className="text-[11px] bg-black/30 p-2 rounded overflow-x-auto">{`$ ${selectedCmd.example}\n${selectedCmd.expectedOutput}`}</pre>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSubTab("tutor")}
                className="mayra-accent-btn flex-1 py-1.5 text-xs font-bold cursor-pointer"
              >
                Practice Now
              </button>
              {onAskMayra && (
                <button
                  type="button"
                  onClick={() =>
                    onAskMayra(`Explain Linux command "${selectedCmd.name}" (${selectedCmd.syntax}) in simple Hinglish with a real Kali Linux example and one quick quiz question.`)
                  }
                  className="mayra-card px-2.5 py-1.5 text-xs cursor-pointer flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Ask</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === "tutor" && (
        <div className="mayra-panel p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-sm">Exercise: {selectedCmd.name}</div>
              <div className="text-[11px] opacity-80">{selectedCmd.exercisePrompt}</div>
            </div>
            <span className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${getSafetyBadgeStyle(selectedCmd.safetyTier)}`}>
              {selectedCmd.safetyTier.replace("_", " ")}
            </span>
          </div>
          {selectedCmd.safetyTier === "dangerous" || selectedCmd.safetyTier === "lab_only" ? (
            <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Syntax-check only mode for safety. Run {selectedCmd.name} strictly inside authorized local labs.</span>
            </div>
          ) : null}
          <form onSubmit={handleCheckAttempt} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={attemptInput}
                onChange={(e) => setAttemptInput(e.target.value)}
                placeholder={`Type command e.g. ${selectedCmd.example}`}
                className="mayra-input flex-1 px-3 py-2 text-xs font-mono-tabular"
              />
              <button type="submit" className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer">
                Check
              </button>
            </div>
            {selectedCmd.safetyTier === "safe" && helperOnline && (
              <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={runSafeCheck}
                  onChange={(e) => setRunSafeCheck(e.target.checked)}
                />
                <span>Also verify with real read-only execution on local helper</span>
              </label>
            )}
          </form>
          {feedback && (
            <div className={`p-3 rounded border space-y-1.5 ${feedback.correct ? "bg-emerald-500/10 border-emerald-500/30" : "bg-rose-500/10 border-rose-500/30"}`}>
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  {feedback.correct ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-400" />}
                  <span>{feedback.correct ? "Correct!" : "Keep Practicing"} ({feedback.score}/100)</span>
                </span>
                <span className="text-[10px] uppercase opacity-75">
                  {feedback.verification_mode === "real_execution_verified" ? "Real Execution Verified" : "Syntax Check"}
                </span>
              </div>
              <p>{feedback.feedback_hinglish}</p>
              {feedback.execution_output && (
                <pre className="text-[11px] bg-black/30 p-2 rounded overflow-x-auto">{feedback.execution_output}</pre>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === "quiz" && (
        <div className="mayra-panel p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["explain", "1. Visual Explain"],
                ["example", "2. Real Example"],
                ["quiz", "3. Quick Quiz"],
                ["weak", "4. Weakness Review"],
              ] as const
            ).map(([st, lbl]) => (
              <button
                key={st}
                type="button"
                onClick={() => setStudyStage(st)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  studyStage === st ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {studyStage === "explain" && (
            <div className="space-y-1.5">
              <div className="font-bold flex items-center gap-1.5"><BookOpen className="w-4 h-4" /><span>{selectedCmd.name} — {selectedCmd.category}</span></div>
              <p>{selectedCmd.summary}</p>
              <p style={{ color: "var(--m-accent)" }}>{selectedCmd.hinglishHint}</p>
            </div>
          )}
          {studyStage === "example" && (
            <pre className="bg-black/30 p-3 rounded overflow-x-auto">{`$ ${selectedCmd.example}\n${selectedCmd.expectedOutput}`}</pre>
          )}
          {studyStage === "quiz" && (
            <div className="space-y-2">
              <p className="font-semibold">{selectedCmd.exercisePrompt}</p>
              <button type="button" onClick={() => setSubTab("tutor")} className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer">
                Answer in Tutor Lab
              </button>
            </div>
          )}
          {studyStage === "weak" && (
            <div className="space-y-1.5">
              {stats.revisionQueue.length === 0 ? (
                <p className="opacity-75">Practice a few commands to build your personalized weakness revision queue.</p>
              ) : (
                stats.revisionQueue.slice(0, 6).map((item) => {
                  const cmd = LINUX_COMMANDS_CATALOG.find((c) => c.id === item.command_id);
                  return (
                    <button
                      key={item.command_id}
                      type="button"
                      onClick={() => {
                        if (cmd) {
                          setSelectedCmd(cmd);
                          setSubTab("tutor");
                        }
                      }}
                      className="w-full mayra-card px-3 py-2 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="font-mono-tabular font-bold">{cmd?.name || item.command_id}</span>
                      <span className="text-[11px] opacity-75">
                        Correct {item.correct_count} · Wrong {item.wrong_count} · Sessions {item.distinct_sessions}/2
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {subTab === "progress" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="mayra-panel p-3"><div className="text-[10px] opacity-70">Catalog Total</div><div className="text-lg font-extrabold font-mono-tabular">{stats.totalCatalog}</div></div>
            <div className="mayra-panel p-3"><div className="text-[10px] opacity-70">Practiced Today</div><div className="text-lg font-extrabold font-mono-tabular">{stats.practicedToday}</div></div>
            <div className="mayra-panel p-3"><div className="text-[10px] opacity-70">Mastered (≥3/2s)</div><div className="text-lg font-extrabold font-mono-tabular text-emerald-400">{stats.mastered}</div></div>
            <div className="mayra-panel p-3"><div className="text-[10px] opacity-70">Revision Queue</div><div className="text-lg font-extrabold font-mono-tabular text-amber-400">{stats.revisionQueue.length}</div></div>
          </div>
          {stats.revisionQueue.length > 0 && (
            <div className="mayra-panel p-3 space-y-1.5 text-xs">
              <div className="font-bold">Due for Revision</div>
              <div className="flex flex-wrap gap-1.5">
                {stats.revisionQueue.slice(0, 14).map((item) => {
                  const cmd = LINUX_COMMANDS_CATALOG.find((c) => c.id === item.command_id);
                  return (
                    <button
                      key={item.command_id}
                      type="button"
                      onClick={() => {
                        if (cmd) {
                          setSelectedCmd(cmd);
                          setSubTab("tutor");
                        }
                      }}
                      className="mayra-card px-2.5 py-1 font-mono-tabular text-[11px] cursor-pointer"
                    >
                      {cmd?.name || item.command_id} ({item.correct_count}/3)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
