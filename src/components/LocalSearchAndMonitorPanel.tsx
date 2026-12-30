import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  FilePlus2,
  FolderSearch,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { KnowledgeDocument, MemoryItem, VaultState } from "../types/mayra";
import {
  diffFileSnapshots,
  FileChangeEvent,
  FileSnapshotEntry,
  LocalKnowledgeDoc,
  searchLocalKnowledge,
} from "../lib/localKnowledgeSearch";
import { callDesktopHelper, getDesktopHelperSnapshot } from "../lib/desktopBridge";

interface LocalSearchAndMonitorPanelProps {
  documents: KnowledgeDocument[];
  memories: MemoryItem[];
  vault?: VaultState;
  onLogActivity?: (title: string, detail: string, status: "ok" | "error" | "restricted") => void;
}

export const LocalSearchAndMonitorPanel: React.FC<LocalSearchAndMonitorPanelProps> = ({
  documents,
  memories,
  vault,
  onLogActivity,
}) => {
  // Feature D: Offline Local Knowledge Search state
  const [query, setQuery] = useState("");
  const [extraDocs, setExtraDocs] = useState<LocalKnowledgeDoc[]>([]);

  const corpus = useMemo<LocalKnowledgeDoc[]>(() => {
    const out: LocalKnowledgeDoc[] = [...extraDocs];
    for (const d of documents) {
      out.push({
        id: `doc_${d.id}`,
        title: d.name,
        source: "Knowledge Doc",
        content: d.previewText || d.summaryDetailed || d.summaryShort || "",
      });
    }
    for (const k of vault?.knowledge || []) {
      out.push({
        id: `kb_${k.id}`,
        title: k.title,
        source: `Notes Vault (${k.category})`,
        content: k.summary || "",
      });
    }
    for (const m of memories) {
      out.push({
        id: `mem_${m.id}`,
        title: m.key || "Memory Note",
        source: "Memory",
        content: m.text || "",
      });
    }
    return out;
  }, [documents, extraDocs, memories, vault]);

  const hits = useMemo(() => searchLocalKnowledge(corpus, query, 10), [corpus, query]);

  const handleAddLocalFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const added: LocalKnowledgeDoc[] = [];
    for (const file of Array.from(fileList).slice(0, 12)) {
      if (file.size > 2 * 1024 * 1024) continue;
      try {
        const text = await file.text();
        added.push({
          id: `local_${Date.now()}_${file.name}`,
          title: file.name,
          source: "Local File (Offline)",
          content: text.slice(0, 120000),
        });
      } catch {
        // Skip unreadable file
      }
    }
    if (added.length > 0) {
      setExtraDocs((prev) => [...added, ...prev].slice(0, 25));
    }
  };

  // Feature E: Smart File Change Monitor state
  const [watchFolder, setWatchFolder] = useState("~/Downloads");
  const [monitoring, setMonitoring] = useState(false);
  const [monitorError, setMonitorError] = useState<string | null>(null);
  const [lastScannedAt, setLastScannedAt] = useState<string | null>(null);
  const [watchedCount, setWatchedCount] = useState(0);
  const [changes, setChanges] = useState<FileChangeEvent[]>([]);
  const prevSnapshotRef = useRef<FileSnapshotEntry[] | null>(null);

  const helperSnap = getDesktopHelperSnapshot();
  const helperOnline = helperSnap.status === "connected" && !helperSnap.emergencyStopped;

  const scanOnce = async (isManual = false) => {
    if (!helperOnline) {
      setMonitorError("Local desktop-helper (mayra_desktop.py) is offline. Start it on 127.0.0.1:8765 to watch local folders.");
      setMonitoring(false);
      return;
    }
    setMonitorError(null);
    const res = await callDesktopHelper<{
      ok?: boolean;
      folder?: string;
      count?: number;
      scannedAt?: string;
      files?: FileSnapshotEntry[];
      error?: string;
    }>(
      "/files/watch_snapshot",
      { path: watchFolder.trim() || "~/Downloads", max_entries: 250, max_depth: 1 },
      { skipConfirm: true, silent: true }
    );
    if (!res.ok || !res.data?.files) {
      setMonitorError(res.error || res.data?.error || "Could not scan folder.");
      return;
    }

    const currentFiles = res.data.files;
    setWatchedCount(currentFiles.length);
    setLastScannedAt(new Date().toLocaleTimeString());

    if (prevSnapshotRef.current) {
      const diff = diffFileSnapshots(prevSnapshotRef.current, currentFiles);
      if (diff.length > 0) {
        setChanges((prev) => [...diff, ...prev].slice(0, 40));
        onLogActivity?.(
          "File Change Monitor",
          `${diff.length} change(s) detected in ${watchFolder}`,
          "ok"
        );
      }
    } else if (isManual) {
      onLogActivity?.(
        "File Change Monitor",
        `Baseline captured: ${currentFiles.length} file(s) in ${watchFolder}`,
        "ok"
      );
    }
    prevSnapshotRef.current = currentFiles;
  };

  useEffect(() => {
    if (!monitoring) return;
    void scanOnce(true);
    const id = window.setInterval(() => {
      void scanOnce(false);
    }, 10000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monitoring, watchFolder]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Feature D: Offline Local Knowledge Search */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Search className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Local Knowledge Search (Offline TF-IDF)</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Searches {corpus.length} loaded doc(s), notes &amp; memories locally with source citations ($0, no cloud embeddings).
            </p>
          </div>
          <label className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Add Local Files</span>
            <input
              type="file"
              multiple
              accept=".txt,.md,.csv,.json,.log,.py,.ts,.tsx,.js"
              className="hidden"
              onChange={(e) => {
                void handleAddLocalFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search offline across docs, notes, code, or Hinglish keywords..."
          className="mayra-input w-full px-3 py-2 text-xs"
        />

        {extraDocs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span style={{ color: "var(--m-muted)" }}>Loaded offline files:</span>
            {extraDocs.map((f) => (
              <span key={f.id} className="mayra-panel px-2 py-0.5 flex items-center gap-1">
                <FilePlus2 className="w-3 h-3" />
                <span>{f.title}</span>
              </span>
            ))}
            <button
              type="button"
              onClick={() => setExtraDocs([])}
              className="text-rose-300 underline cursor-pointer ml-1"
            >
              Clear
            </button>
          </div>
        )}

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {!query.trim() ? (
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Type a keyword or phrase above to retrieve ranked excerpts and source citations offline.
            </p>
          ) : hits.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              No matching passages found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            hits.map((hit) => (
              <div key={`${hit.docId}-${hit.chunkIndex}`} className="mayra-panel p-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{hit.title}</span>
                  <span className="text-[10px] font-mono-tabular shrink-0" style={{ color: "var(--m-muted)" }}>
                    {hit.source} · §{hit.chunkIndex} · score {hit.score}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  {hit.excerpt}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Feature E: Smart File Change Monitor */}
      <section className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FolderSearch className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Smart File Change Monitor</span>
            </h3>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Watches a user-selected home folder for added, modified, or deleted files (read-only Tier 0).
            </p>
          </div>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
              helperOnline
                ? "border-emerald-400/40 text-emerald-300 bg-emerald-500/10"
                : "border-amber-400/40 text-amber-300 bg-amber-500/10"
            }`}
          >
            {helperOnline ? "Helper Ready" : "Helper Offline"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={watchFolder}
            onChange={(e) => {
              setWatchFolder(e.target.value);
              prevSnapshotRef.current = null;
            }}
            placeholder="~/Downloads"
            className="mayra-input flex-1 min-w-[160px] px-3 py-2 text-xs font-mono-tabular"
          />
          <button
            type="button"
            onClick={() => setMonitoring((v) => !v)}
            className={`${monitoring ? "bg-rose-600 text-white rounded-lg" : "mayra-accent-btn"} px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{monitoring ? "Stop Watch" : "Start Watch"}</span>
          </button>
          <button
            type="button"
            onClick={() => void scanOnce(true)}
            className="mayra-panel px-2.5 py-2 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Scan</span>
          </button>
        </div>

        {monitorError && (
          <div className="text-[11px] text-amber-300 mayra-panel px-2.5 py-2 border border-amber-400/30">
            {monitorError}
          </div>
        )}

        <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--m-muted)" }}>
          <span>
            {lastScannedAt
              ? `Tracked ${watchedCount} file(s) · Last scan ${lastScannedAt}`
              : "No baseline captured yet."}
          </span>
          {changes.length > 0 && (
            <button
              type="button"
              onClick={() => setChanges([])}
              className="flex items-center gap-1 text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {changes.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Added, modified, and deleted file alerts will appear here when monitoring is active.
            </p>
          ) : (
            changes.map((c, idx) => (
              <div
                key={`${c.relPath}-${idx}`}
                className="mayra-panel px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <span
                    className={`uppercase font-bold mr-1.5 text-[10px] ${
                      c.kind === "added"
                        ? "text-emerald-300"
                        : c.kind === "deleted"
                          ? "text-rose-300"
                          : "text-amber-300"
                    }`}
                  >
                    {c.kind}
                  </span>
                  <span className="font-mono-tabular truncate">{c.relPath}</span>
                </div>
                <span className="text-[10px] shrink-0" style={{ color: "var(--m-muted)" }}>
                  {c.detail}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
