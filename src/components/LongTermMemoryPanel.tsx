import React, { useEffect, useState } from "react";
import { Check, Database, Download, Plus, Search, ShieldAlert, Trash2, Upload } from "lucide-react";
import { getDesktopHelperSnapshot, postDesktopHelper } from "../lib/desktopBridge";

export interface LongTermMemoryEntry {
  id: string;
  category: string;
  title: string;
  content: string;
  source: string;
  confidence: number;
  sensitive: boolean;
  approved: boolean;
  tags: string[];
  updated_at: string;
}

const CATEGORIES = ["preference", "goal", "skill", "project", "fact", "routine", "note", "security"] as const;
const CACHE_KEY = "mayra_sqlite_memories_cache_v1";

function loadCache(): LongTermMemoryEntry[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as LongTermMemoryEntry[]) : [];
  } catch {
    return [];
  }
}

function saveCache(items: LongTermMemoryEntry[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(items.slice(0, 300)));
  } catch {
    // ignore quota
  }
}

interface ApiMemoryRow {
  id: string;
  key: string;
  text: string;
  category: string;
  source: string;
  confidence?: number;
  tags?: string[];
  updatedAt?: string;
}

function mapApiMemory(m: ApiMemoryRow): LongTermMemoryEntry {
  return {
    id: m.id,
    category: (m.category || "fact").toLowerCase(),
    title: m.key || m.text.slice(0, 60),
    content: m.text,
    source: m.source || "cloud",
    confidence: typeof m.confidence === "number" ? m.confidence / 100 : 0.9,
    sensitive: false,
    approved: true,
    tags: Array.isArray(m.tags) ? m.tags : [],
    updated_at: m.updatedAt || new Date().toISOString(),
  };
}

export const LongTermMemoryPanel: React.FC = () => {
  const [items, setItems] = useState<LongTermMemoryEntry[]>(() => loadCache());
  const [backendLabel, setBackendLabel] = useState<string>("Cloud Sync");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<string>("fact");
  const [sensitive, setSensitive] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const qs = categoryFilter !== "all" ? `?category=${encodeURIComponent(categoryFilter)}` : "";
      const res = await fetch(`/api/memories${qs}`, { credentials: "include" });
      if (res.ok) {
        const json = (await res.json()) as { memories?: ApiMemoryRow[] };
        if (Array.isArray(json.memories)) {
          const mapped = json.memories.map(mapApiMemory);
          setItems(mapped);
          saveCache(mapped);
          setBackendLabel("PostgreSQL");
          return;
        }
      }
    } catch {
      // Fallback below
    }

    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      try {
        const qs = categoryFilter !== "all" ? `?category=${encodeURIComponent(categoryFilter)}` : "";
        const res = await fetch(`${snap.baseUrl}/db/memories${qs}`, {
          headers: snap.token ? { "X-Mayra-Token": snap.token } : {},
        });
        if (res.ok) {
          const json = (await res.json()) as { memories?: LongTermMemoryEntry[] };
          if (Array.isArray(json.memories)) {
            setItems(json.memories);
            saveCache(json.memories);
            setBackendLabel("SQLite WAL");
            return;
          }
        }
      } catch {
        // keep cache
      }
    }
    setBackendLabel("Offline Cache");
  };

  useEffect(() => {
    void refresh();
  }, [categoryFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setStatus(null);

    try {
      const apiRes = await fetch("/api/memories", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: title.trim() || content.trim().slice(0, 60),
          text: content.trim(),
          category,
          source: "mayra_brain_ui",
          confidence: 92,
        }),
      });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as { deduplicated?: boolean };
        setStatus(json.deduplicated ? "Duplicate merged into existing memory." : "Saved to MAYRA PostgreSQL memory.");
        setTitle("");
        setContent("");
        setSensitive(false);
        await refresh();
        return;
      }
    } catch {
      // Fall back to desktop helper / offline cache
    }

    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      const res = await postDesktopHelper("/db/memories/save", {
        category,
        title: title.trim() || content.trim().slice(0, 60),
        content: content.trim(),
        source: "mayra_brain_ui",
        confidence: 0.92,
        sensitive,
        approved: !sensitive,
      });
      if (res.ok) {
        const deduped = Boolean((res.data?.memory as { deduplicated?: boolean } | undefined)?.deduplicated);
        setStatus(deduped ? "Duplicate merged into existing memory." : sensitive ? "Saved as pending approval." : "Saved to local SQLite memory.");
        setTitle("");
        setContent("");
        setSensitive(false);
        await refresh();
        return;
      }
    }
    const localItem: LongTermMemoryEntry = {
      id: `mem_${Date.now().toString(36)}`,
      category,
      title: title.trim() || content.trim().slice(0, 60),
      content: content.trim(),
      source: "offline_cache",
      confidence: 0.9,
      sensitive,
      approved: !sensitive,
      tags: [],
      updated_at: new Date().toISOString(),
    };
    const next = [localItem, ...items];
    setItems(next);
    saveCache(next);
    setTitle("");
    setContent("");
    setSensitive(false);
    setStatus("Saved to offline cache (will sync once signed in or connected).");
  };

  const handleApprove = async (id: string) => {
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      await postDesktopHelper("/db/memories/approve", { id, approved: true });
      await refresh();
      return;
    }
    const next = items.map((m) => (m.id === id ? { ...m, approved: true } : m));
    setItems(next);
    saveCache(next);
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        await refresh();
        return;
      }
    } catch {
      // Fallback below
    }
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      await postDesktopHelper("/db/memories/delete", { id });
      await refresh();
      return;
    }
    const next = items.filter((m) => m.id !== id);
    setItems(next);
    saveCache(next);
  };

  const handleSearch = async () => {
    const q = searchQ.trim();
    if (!q) {
      await refresh();
      return;
    }
    try {
      const apiRes = await fetch(`/api/memories/search?q=${encodeURIComponent(q)}&limit=15`, {
        credentials: "include",
      });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as { results?: ApiMemoryRow[] };
        if (Array.isArray(json.results)) {
          setItems(json.results.map(mapApiMemory));
          setStatus(`Retrieved ${json.results.length} relevant memory match(es).`);
          return;
        }
      }
    } catch {
      // Fallback below
    }
    const snap = getDesktopHelperSnapshot();
    if (snap.status === "connected") {
      const res = await postDesktopHelper("/db/memories/search", { query: q, limit: 15 });
      if (res.ok && Array.isArray(res.data?.results)) {
        setItems(res.data.results as LongTermMemoryEntry[]);
        setStatus(`TF-IDF retrieved ${(res.data.results as unknown[]).length} memory match(es).`);
        return;
      }
    }
    const ql = q.toLowerCase();
    setItems(loadCache().filter((m) => `${m.title} ${m.content} ${m.category}`.toLowerCase().includes(ql)));
  };

  const handleExport = async () => {
    let payload: unknown = { app: "mayra-ai", schema_version: 2, exported_at: new Date().toISOString(), tables: { memories: items } };
    try {
      const apiRes = await fetch("/api/memories/backup", { credentials: "include" });
      if (apiRes.ok) {
        payload = await apiRes.json();
      }
    } catch {
      // Fallback below
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mayra-memories-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Memories JSON backup downloaded (secrets redacted).");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        app?: string;
        memories?: ApiMemoryRow[];
        tables?: { memories?: LongTermMemoryEntry[] };
      };
      if (parsed.app !== "mayra-ai") {
        setStatus("Invalid backup JSON.");
        return;
      }
      if (Array.isArray(parsed.memories)) {
        const res = await fetch("/api/memories/restore", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ memories: parsed.memories }),
        });
        if (res.ok) {
          const json = (await res.json()) as { inserted?: number; updated?: number };
          setStatus(`Restored ${json.inserted || 0} new and merged ${json.updated || 0} memories.`);
          await refresh();
          return;
        }
      }
      const snap = getDesktopHelperSnapshot();
      if (snap.status === "connected" && parsed.tables) {
        const res = await postDesktopHelper("/db/restore", { backup: parsed, merge: true });
        if (res.ok) {
          setStatus("Restored memories into SQLite.");
          await refresh();
          return;
        }
      }
      if (Array.isArray(parsed.tables?.memories)) {
        saveCache(parsed.tables.memories);
        setItems(parsed.tables.memories);
        setStatus("Restored memories into offline cache.");
      }
    } catch {
      setStatus("Failed to read backup file.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="mayra-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Database className="w-4 h-4" />
            <span>Long-Term Structured Memory ({backendLabel})</span>
          </h3>
          <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
            Categorized, deduplicated, confidence-scored TF-IDF memory with automatic secret redaction and approval gate for sensitive facts.
          </p>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => void handleExport()} className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /><span>Backup</span>
          </button>
          <label className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /><span>Restore</span>
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </div>

      <form onSubmit={handleSave} className="mayra-panel p-3 space-y-2.5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short title" className="mayra-input px-2.5 py-1.5 text-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="mayra-input px-2.5 py-1.5 text-xs">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <label className="flex items-center gap-2 text-[11px] px-1 cursor-pointer">
            <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} />
            <span>Sensitive (require approval)</span>
          </label>
        </div>
        <div className="flex gap-2">
          <input type="text" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Add permanent memory (secrets are auto-redacted)..." className="mayra-input flex-1 px-2.5 py-1.5 text-xs" />
          <button type="submit" className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /><span>Save</span>
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2 text-xs">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-60" />
          <input type="text" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search memory (TF-IDF)..." className="mayra-input w-full pl-8 pr-3 py-1.5 text-xs" />
        </div>
        <button type="button" onClick={() => void handleSearch()} className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer">Search</button>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="mayra-input px-2.5 py-1.5 text-xs">
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {status && <div className="mayra-panel px-3 py-1.5 text-[11px] text-emerald-300">{status}</div>}

      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-xs">
        {items.length === 0 ? (
          <div className="text-[11px] opacity-70 py-3 text-center">No memories stored yet.</div>
        ) : (
          items.map((m) => (
            <div key={m.id} className="mayra-panel p-2.5 flex items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold truncate">{m.title}</span>
                  <span className="px-1.5 py-0.5 text-[10px] rounded bg-white/10 uppercase">{m.category}</span>
                  <span className="text-[10px] opacity-65 font-mono-tabular">{Math.round(m.confidence * 100)}%</span>
                  {!m.approved && (
                    <span className="text-[10px] text-amber-300 flex items-center gap-0.5"><ShieldAlert className="w-3 h-3" />Pending Approval</span>
                  )}
                </div>
                <p className="text-[11px] opacity-85 break-words">{m.content}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!m.approved && (
                  <button type="button" onClick={() => void handleApprove(m.id)} title="Approve memory" className="mayra-accent-btn p-1.5 rounded cursor-pointer">
                    <Check className="w-3 h-3" />
                  </button>
                )}
                <button type="button" onClick={() => void handleDelete(m.id)} title="Delete memory" className="mayra-card p-1.5 rounded text-rose-400 cursor-pointer">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
