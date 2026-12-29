import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Upload,
  X,
} from "lucide-react";
import type {
  DailyRoutineTask,
  LearningSubject,
  MyLifeGoal,
  MyLifeState,
  ProjectItem,
  RoadmapMilestone,
} from "../types/mayra";

export type JsonImportTarget = "myday" | "goals" | "learning" | "projects";

interface PreviewRecord {
  uid: string;
  selected: boolean;
  duplicate: boolean;
  kind: "routine" | "goal" | "milestone" | "learning_subject" | "project";
  title: string;
  secondary: string;
  tertiary: string;
  raw: Record<string, unknown>;
}

interface JsonImportExportModalProps {
  open: boolean;
  target: JsonImportTarget;
  onClose: () => void;
  myLife?: MyLifeState;
  learningSubjects?: LearningSubject[];
  projects?: ProjectItem[];
  onCommitMyLife?: (next: MyLifeState) => void;
  onCommitLearning?: (next: LearningSubject[]) => void;
  onCommitProjects?: (next: ProjectItem[]) => void;
}

const EMPTY_MY_LIFE: MyLifeState = { goals: [], milestones: [], routines: [] };

const TARGET_LABELS: Record<JsonImportTarget, string> = {
  myday: "01. My Day (Daily Tasks & Routines)",
  goals: "02. Goals & Career Roadmap",
  learning: "06. Learning Center (Subjects & Topics)",
  projects: "Projects Workspace",
};

function buildSampleTemplate(target: JsonImportTarget): unknown {
  if (target === "myday") {
    return {
      schemaVersion: "mayra-myday-v1",
      routines: [
        {
          id: "sample-routine-1",
          emoji: "🛡️",
          title: "Morning Cybersecurity Lab Practice",
          notes: "Solve 1 TryHackMe or Linux hardening exercise.",
          timeHHMM: "08:30",
          recurring: "daily",
          priority: "high",
          reminderEnabled: true,
        },
        {
          id: "sample-routine-2",
          emoji: "🇯🇵",
          title: "Japanese Kanji Flashcard Review",
          notes: "Review 15 new JLPT N5/N4 flashcards.",
          timeHHMM: "20:00",
          recurring: "weekdays",
          priority: "medium",
          reminderEnabled: true,
        },
      ],
    };
  }
  if (target === "goals") {
    return {
      schemaVersion: "mayra-goals-v1",
      goals: [
        {
          id: "sample-goal-1",
          emoji: "🚀",
          title: "Build Production Cloud Security Portfolio",
          notes: "Publish 3 documented security tools on GitHub.",
          category: "Career",
          horizon: "Short-Term",
          progress: 25,
          targetDate: "2027-03-01",
          completed: false,
        },
      ],
      milestones: [
        {
          id: "sample-ms-1",
          emoji: "⚙️",
          title: "Complete FastAPI & PostgreSQL Hardening",
          notes: "Add parameterized queries, RBAC, and audit logging.",
          phase: "Phase 1 · Backend Core",
          targetDate: "2027-01-15",
          progress: 40,
          completed: false,
        },
      ],
    };
  }
  if (target === "learning") {
    return {
      schemaVersion: "mayra-learning-v1",
      subjects: [
        {
          id: "python",
          name: "Python & Automation",
          currentModule: "Async FastAPI + Playwright",
          hoursLogged: 2,
          targetHours: 40,
          notes: "Focus on async WebSockets and typed schemas.",
          topics: [
            { id: "sample-topic-1", title: "FastAPI WebSocket Companion", done: false },
            { id: "sample-topic-2", title: "Pytest Integration Suite", done: false },
          ],
        },
      ],
    };
  }
  return {
    schemaVersion: "mayra-projects-v1",
    projects: [
      {
        id: "sample-proj-1",
        title: "Linux Security Audit Toolkit",
        description: "Automated host capability & configuration baseline scanner.",
        stack: "Python, FastAPI, PostgreSQL",
        status: "Active",
      },
    ],
  };
}

export const JsonImportExportModal: React.FC<JsonImportExportModalProps> = ({
  open,
  target,
  onClose,
  myLife = EMPTY_MY_LIFE,
  learningSubjects = [],
  projects = [],
  onCommitMyLife,
  onCommitLearning,
  onCommitProjects,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawJson, setRawJson] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [records, setRecords] = useState<PreviewRecord[]>([]);
  const [report, setReport] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const existingTitleSet = useMemo(() => {
    const s = new Set<string>();
    if (target === "myday") {
      myLife.routines.forEach((r) => {
        s.add(r.id);
        s.add(r.title.trim().toLowerCase());
      });
    } else if (target === "goals") {
      myLife.goals.forEach((g) => {
        s.add(g.id);
        s.add(g.title.trim().toLowerCase());
      });
      myLife.milestones.forEach((m) => {
        s.add(m.id);
        s.add(m.title.trim().toLowerCase());
      });
    } else if (target === "projects") {
      projects.forEach((p) => {
        s.add(p.id);
        s.add(p.title.trim().toLowerCase());
      });
    }
    return s;
  }, [target, myLife, projects]);

  if (!open) return null;

  const exportCurrentJson = () => {
    let payload: unknown;
    if (target === "myday") {
      payload = { schemaVersion: "mayra-myday-v1", exportedAt: new Date().toISOString(), routines: myLife.routines };
    } else if (target === "goals") {
      payload = {
        schemaVersion: "mayra-goals-v1",
        exportedAt: new Date().toISOString(),
        goals: myLife.goals,
        milestones: myLife.milestones,
      };
    } else if (target === "learning") {
      payload = { schemaVersion: "mayra-learning-v1", exportedAt: new Date().toISOString(), subjects: learningSubjects };
    } else {
      payload = { schemaVersion: "mayra-projects-v1", exportedAt: new Date().toISOString(), projects };
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mayra-${target}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setReport(`Exported ${TARGET_LABELS[target]} as JSON.`);
  };

  const downloadTemplate = () => {
    const sample = buildSampleTemplate(target);
    const jsonText = JSON.stringify(sample, null, 2);
    setRawJson(jsonText);
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mayra-${target}-sample-template.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const validateAndParse = (text: string) => {
    setErrors([]);
    setReport(null);
    setRecords([]);
    if (!text.trim()) {
      setErrors(["Paste JSON or upload a .json file first."]);
      return;
    }

    let parsed: unknown;
    try {
      const cleaned = text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      parsed = JSON.parse(cleaned);
    } catch (err: unknown) {
      setErrors([`Invalid JSON syntax: ${err instanceof Error ? err.message : "Parse error"}`]);
      return;
    }

    if (!parsed || typeof parsed !== "object") {
      setErrors(["JSON root must be an object or array."]);
      return;
    }

    const obj = parsed as Record<string, unknown>;
    const validationErrors: string[] = [];
    const parsedRecords: PreviewRecord[] = [];

    if (target === "myday") {
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(obj.routines)
          ? obj.routines
          : Array.isArray(obj.tasks)
            ? obj.tasks
            : null;
      if (!list) {
        validationErrors.push('Expected an array or `{ "routines": [...] }` object.');
      } else {
        list.forEach((item, idx) => {
          if (!item || typeof item !== "object") {
            validationErrors.push(`Row #${idx + 1}: must be an object.`);
            return;
          }
          const r = item as Record<string, unknown>;
          const title = String(r.title || "").trim();
          if (!title) {
            validationErrors.push(`Row #${idx + 1}: missing required "title" string.`);
            return;
          }
          const timeHHMM = /^\d{2}:\d{2}$/.test(String(r.timeHHMM || ""))
            ? String(r.timeHHMM)
            : "09:00";
          const priority = ["high", "medium", "low"].includes(String(r.priority))
            ? String(r.priority)
            : "medium";
          const id = String(r.id || `imp-rt-${idx}`);
          const dup = existingTitleSet.has(id) || existingTitleSet.has(title.toLowerCase());
          parsedRecords.push({
            uid: `rt-${idx}-${Date.now()}`,
            selected: !dup,
            duplicate: dup,
            kind: "routine",
            title,
            secondary: timeHHMM,
            tertiary: priority,
            raw: r,
          });
        });
      }
    } else if (target === "goals") {
      const goalsArr = Array.isArray(obj.goals) ? obj.goals : Array.isArray(parsed) ? parsed : [];
      const msArr = Array.isArray(obj.milestones) ? obj.milestones : [];
      if (goalsArr.length === 0 && msArr.length === 0) {
        validationErrors.push('Expected `{ "goals": [...], "milestones": [...] }`.');
      }
      goalsArr.forEach((item, idx) => {
        if (!item || typeof item !== "object" || !String((item as Record<string, unknown>).title || "").trim()) {
          validationErrors.push(`Goal #${idx + 1}: missing required "title".`);
          return;
        }
        const g = item as Record<string, unknown>;
        const title = String(g.title).trim();
        const id = String(g.id || `imp-goal-${idx}`);
        const dup = existingTitleSet.has(id) || existingTitleSet.has(title.toLowerCase());
        parsedRecords.push({
          uid: `goal-${idx}-${Date.now()}`,
          selected: !dup,
          duplicate: dup,
          kind: "goal",
          title,
          secondary: String(g.category || "Career"),
          tertiary: String(g.horizon || "Short-Term"),
          raw: g,
        });
      });
      msArr.forEach((item, idx) => {
        if (!item || typeof item !== "object" || !String((item as Record<string, unknown>).title || "").trim()) {
          validationErrors.push(`Milestone #${idx + 1}: missing required "title".`);
          return;
        }
        const m = item as Record<string, unknown>;
        const title = String(m.title).trim();
        const id = String(m.id || `imp-ms-${idx}`);
        const dup = existingTitleSet.has(id) || existingTitleSet.has(title.toLowerCase());
        parsedRecords.push({
          uid: `ms-${idx}-${Date.now()}`,
          selected: !dup,
          duplicate: dup,
          kind: "milestone",
          title,
          secondary: String(m.phase || "Phase 1"),
          tertiary: `${Math.max(0, Math.min(100, Number(m.progress || 0)))}%`,
          raw: m,
        });
      });
    } else if (target === "learning") {
      const subs = Array.isArray(obj.subjects) ? obj.subjects : Array.isArray(parsed) ? parsed : null;
      if (!subs) {
        validationErrors.push('Expected `{ "subjects": [...] }` array.');
      } else {
        subs.forEach((item, idx) => {
          if (!item || typeof item !== "object") {
            validationErrors.push(`Subject #${idx + 1}: must be an object.`);
            return;
          }
          const s = item as Record<string, unknown>;
          const id = String(s.id || "").trim();
          const name = String(s.name || s.title || id).trim();
          if (!["cybersecurity", "python", "japanese", "bcom"].includes(id)) {
            validationErrors.push(`Subject #${idx + 1}: id must be one of cybersecurity, python, japanese, bcom.`);
            return;
          }
          const topicsCount = Array.isArray(s.topics) ? s.topics.length : 0;
          parsedRecords.push({
            uid: `learn-${idx}-${Date.now()}`,
            selected: true,
            duplicate: false,
            kind: "learning_subject",
            title: name,
            secondary: String(s.currentModule || "Module"),
            tertiary: `${topicsCount} topics`,
            raw: s,
          });
        });
      }
    } else {
      const list = Array.isArray(obj.projects) ? obj.projects : Array.isArray(parsed) ? parsed : null;
      if (!list) {
        validationErrors.push('Expected `{ "projects": [...] }` or an array of projects.');
      } else {
        list.forEach((item, idx) => {
          if (!item || typeof item !== "object" || !String((item as Record<string, unknown>).title || "").trim()) {
            validationErrors.push(`Project #${idx + 1}: missing required "title".`);
            return;
          }
          const p = item as Record<string, unknown>;
          const title = String(p.title).trim();
          const id = String(p.id || `imp-proj-${idx}`);
          const dup = existingTitleSet.has(id) || existingTitleSet.has(title.toLowerCase());
          parsedRecords.push({
            uid: `proj-${idx}-${Date.now()}`,
            selected: !dup,
            duplicate: dup,
            kind: "project",
            title,
            secondary: String(p.stack || "TypeScript"),
            tertiary: ["Active", "Completed", "Planned"].includes(String(p.status))
              ? String(p.status)
              : "Active",
            raw: p,
          });
        });
      }
    }

    setErrors(validationErrors);
    setRecords(parsedRecords);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      setRawJson(content);
      validateAndParse(content);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const commitSelectedImport = () => {
    const selected = records.filter((r) => r.selected);
    if (selected.length === 0) {
      setErrors(["Select at least one record from the preview table to import."]);
      return;
    }

    let added = 0;
    let skipped = 0;

    if (target === "myday" && onCommitMyLife) {
      const existing = [...myLife.routines];
      const seen = new Set(existing.map((r) => r.title.trim().toLowerCase()));
      for (const rec of selected) {
        const key = rec.title.trim().toLowerCase();
        if (seen.has(key)) {
          skipped++;
          continue;
        }
        seen.add(key);
        const raw = rec.raw;
        const item: DailyRoutineTask = {
          id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: rec.title,
          emoji: typeof raw.emoji === "string" && raw.emoji.trim() ? raw.emoji.trim() : undefined,
          notes:
            typeof raw.notes === "string" && raw.notes.trim()
              ? raw.notes.trim()
              : typeof raw.description === "string" && raw.description.trim()
                ? raw.description.trim()
                : undefined,
          timeHHMM: /^\d{2}:\d{2}$/.test(rec.secondary) ? rec.secondary : "09:00",
          recurring: (["daily", "weekdays", "weekends", "once"].includes(String(raw.recurring))
            ? String(raw.recurring)
            : "daily") as DailyRoutineTask["recurring"],
          priority: (["high", "medium", "low"].includes(rec.tertiary)
            ? rec.tertiary
            : "medium") as DailyRoutineTask["priority"],
          reminderEnabled: raw.reminderEnabled !== false,
          streak: Number(raw.streak || 0),
          completionDates: Array.isArray(raw.completionDates)
            ? raw.completionDates.map((d) => String(d))
            : [],
          createdAt: new Date().toISOString(),
        };
        existing.push(item);
        added++;
      }
      onCommitMyLife({ ...myLife, routines: existing });
    } else if (target === "goals" && onCommitMyLife) {
      const nextGoals = [...myLife.goals];
      const nextMs = [...myLife.milestones];
      const seenGoals = new Set(nextGoals.map((g) => g.title.trim().toLowerCase()));
      const seenMs = new Set(nextMs.map((m) => m.title.trim().toLowerCase()));

      for (const rec of selected) {
        const key = rec.title.trim().toLowerCase();
        if (rec.kind === "goal") {
          if (seenGoals.has(key)) {
            skipped++;
            continue;
          }
          seenGoals.add(key);
          const item: MyLifeGoal = {
            id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: rec.title,
            emoji:
              typeof rec.raw.emoji === "string" && rec.raw.emoji.trim()
                ? rec.raw.emoji.trim()
                : undefined,
            notes:
              typeof rec.raw.notes === "string" && rec.raw.notes.trim()
                ? rec.raw.notes.trim()
                : typeof rec.raw.description === "string" && rec.raw.description.trim()
                  ? rec.raw.description.trim()
                  : undefined,
            category: rec.secondary === "Personal" ? "Personal" : "Career",
            horizon: rec.tertiary === "Long-Term" ? "Long-Term" : "Short-Term",
            progress: Math.max(0, Math.min(100, Number(rec.raw.progress || 0))),
            targetDate: rec.raw.targetDate ? String(rec.raw.targetDate) : undefined,
            completed: Boolean(rec.raw.completed),
            createdAt: new Date().toISOString(),
          };
          nextGoals.push(item);
          added++;
        } else {
          if (seenMs.has(key)) {
            skipped++;
            continue;
          }
          seenMs.add(key);
          const item: RoadmapMilestone = {
            id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: rec.title,
            emoji:
              typeof rec.raw.emoji === "string" && rec.raw.emoji.trim()
                ? rec.raw.emoji.trim()
                : undefined,
            notes:
              typeof rec.raw.notes === "string" && rec.raw.notes.trim()
                ? rec.raw.notes.trim()
                : typeof rec.raw.description === "string" && rec.raw.description.trim()
                  ? rec.raw.description.trim()
                  : undefined,
            phase: rec.secondary || "Core Phase",
            targetDate: rec.raw.targetDate ? String(rec.raw.targetDate) : undefined,
            progress: Math.max(0, Math.min(100, Number(rec.raw.progress || 0))),
            completed: Boolean(rec.raw.completed),
          };
          nextMs.push(item);
          added++;
        }
      }
      onCommitMyLife({ ...myLife, goals: nextGoals, milestones: nextMs });
    } else if (target === "learning" && onCommitLearning) {
      const next = learningSubjects.map((sub) => ({ ...sub, topics: [...sub.topics] }));
      for (const rec of selected) {
        const id = String(rec.raw.id) as LearningSubject["id"];
        const targetSub = next.find((s) => s.id === id);
        if (!targetSub) {
          skipped++;
          continue;
        }
        targetSub.currentModule = rec.secondary || targetSub.currentModule;
        if (typeof rec.raw.notes === "string" && rec.raw.notes.trim()) {
          targetSub.notes = rec.raw.notes.trim();
        }
        if (typeof rec.raw.hoursLogged === "number") {
          targetSub.hoursLogged = Math.max(targetSub.hoursLogged, rec.raw.hoursLogged);
        }
        const existingTopics = new Set(targetSub.topics.map((t) => t.title.trim().toLowerCase()));
        const incomingTopics = Array.isArray(rec.raw.topics) ? rec.raw.topics : [];
        for (const t of incomingTopics) {
          if (!t || typeof t !== "object") continue;
          const tTitle = String((t as Record<string, unknown>).title || "").trim();
          if (!tTitle || existingTopics.has(tTitle.toLowerCase())) continue;
          existingTopics.add(tTitle.toLowerCase());
          targetSub.topics.push({
            id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: tTitle,
            done: Boolean((t as Record<string, unknown>).done),
          });
          added++;
        }
        added++;
      }
      onCommitLearning(next);
    } else if (target === "projects" && onCommitProjects) {
      const next = [...projects];
      const seen = new Set(next.map((p) => p.title.trim().toLowerCase()));
      for (const rec of selected) {
        const key = rec.title.trim().toLowerCase();
        if (seen.has(key)) {
          skipped++;
          continue;
        }
        seen.add(key);
        next.push({
          id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: rec.title,
          description: String(rec.raw.description || "Imported project"),
          stack: rec.secondary || "TypeScript",
          status: (["Active", "Completed", "Planned"].includes(rec.tertiary)
            ? rec.tertiary
            : "Active") as ProjectItem["status"],
        });
        added++;
      }
      onCommitProjects(next);
    }

    setReport(`Import complete: ${added} merged cleanly, ${skipped} duplicate(s) skipped.`);
    setRecords([]);
  };

  const copyChatGptPrompt = async () => {
    const sample = JSON.stringify(buildSampleTemplate(target), null, 2);
    const prompt = `Generate a clean, beautiful plan for "${TARGET_LABELS[target]}" in valid JSON ONLY (matching this exact schema). Include relevant emojis in "emoji" and short helpful notes in "notes". Do not add extra text outside the JSON.\n\nSchema example:\n${sample}`;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setReport("Copied ChatGPT JSON prompt template! Paste it into ChatGPT, then paste the JSON reply below.");
      window.setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      setReport("Could not copy automatically. Copy the Sample Template instead.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mayra-panel w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <FileJson className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <div>
              <h3 className="text-sm font-extrabold">JSON Import & Export Engine</h3>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                {TARGET_LABELS[target]} · Supports emojis, notes &amp; ChatGPT markdown JSON
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload JSON File</span>
          </button>
          <button
            type="button"
            onClick={() => void copyChatGptPrompt()}
            className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: "var(--m-accent)" }}
          >
            {copiedPrompt ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            )}
            <span>{copiedPrompt ? "Prompt Copied!" : "Copy ChatGPT Prompt"}</span>
          </button>
          <button
            type="button"
            onClick={downloadTemplate}
            className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Sample Template</span>
          </button>
          <button
            type="button"
            onClick={exportCurrentJson}
            className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Export Current JSON</span>
          </button>
        </div>

        <textarea
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          rows={6}
          placeholder="Paste JSON here or upload a file / load Sample Template..."
          className="mayra-input w-full p-3 text-xs font-mono-tabular focus:outline-none"
        />

        <div className="flex items-center justify-between">
          <span className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Step 1: Validate & Preview records before merging
          </span>
          <button
            type="button"
            onClick={() => validateAndParse(rawJson)}
            className="mayra-card px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{ borderColor: "var(--m-accent)" }}
          >
            Validate & Preview
          </button>
        </div>

        {errors.length > 0 && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              <span>Schema Validation Errors</span>
            </div>
            {errors.map((err, i) => (
              <div key={i}>• {err}</div>
            ))}
          </div>
        )}

        {report && (
          <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{report}</span>
          </div>
        )}

        {records.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Preview & Inline Edit ({records.filter((r) => r.selected).length}/{records.length} selected)</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecords((prev) => prev.map((r) => ({ ...r, selected: true })))}
                  className="text-[11px] cursor-pointer hover:underline"
                  style={{ color: "var(--m-accent)" }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setRecords((prev) => prev.map((r) => ({ ...r, selected: false })))}
                  className="text-[11px] cursor-pointer opacity-75 hover:opacity-100"
                >
                  Deselect All
                </button>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {records.map((rec, idx) => (
                <div
                  key={rec.uid}
                  className="mayra-card p-2.5 grid grid-cols-[24px_1fr_110px_90px_auto] gap-2 items-center text-xs"
                >
                  <input
                    type="checkbox"
                    checked={rec.selected}
                    onChange={(e) =>
                      setRecords((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x))
                      )
                    }
                  />
                  <input
                    value={rec.title}
                    onChange={(e) =>
                      setRecords((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                      )
                    }
                    className="mayra-input px-2 py-1 text-xs"
                  />
                  <input
                    value={rec.secondary}
                    onChange={(e) =>
                      setRecords((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, secondary: e.target.value } : x))
                      )
                    }
                    className="mayra-input px-2 py-1 text-[11px]"
                  />
                  <input
                    value={rec.tertiary}
                    onChange={(e) =>
                      setRecords((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, tertiary: e.target.value } : x))
                      )
                    }
                    className="mayra-input px-2 py-1 text-[11px]"
                  />
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      rec.duplicate ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {rec.duplicate ? "Duplicate" : "New"}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={commitSelectedImport}
                className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Merge Selected Items
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
