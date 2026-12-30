import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Code2,
  Copy,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Globe,
  Layers,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import {
  CustomShortcut,
  KnowledgeCollection,
  KnowledgeDocument,
  MemoryItem,
  PageId,
  VaultState,
} from "../../types/mayra";
import { useAuth } from "../../lib/authContext";
import {
  desktopBridge,
  isDesktopBridgeUsable,
} from "../../lib/desktopBridge";
import { OsFileSystemGuide } from "../OsFileSystemGuide";
import { LocalSearchAndMonitorPanel } from "../LocalSearchAndMonitorPanel";

interface FileKnowledgeCenterProps {
  memories: MemoryItem[];
  onAskMayra: (prompt: string) => void;
  onLogActivity: (title: string, detail: string, status: "ok" | "error" | "restricted") => void;
  vault?: VaultState;
  onUpdateVault?: (next: VaultState) => void;
  onKnowledgeDocsChange?: (docs: KnowledgeDocument[]) => void;
  onAttachDocToChat?: (docId: string) => void;
}

export const FileKnowledgeCenterView: React.FC<FileKnowledgeCenterProps> = ({
  memories,
  onAskMayra,
  onLogActivity,
  vault,
  onUpdateVault,
  onKnowledgeDocsChange,
  onAttachDocToChat,
}) => {
  const { getAuthHeaders } = useAuth();
  const [subTab, setSubTab] = useState<"documents" | "files" | "knowledge" | "smart_tools" | "os_guide">("documents");
  const [kbTitle, setKbTitle] = useState("");
  const [kbCategory, setKbCategory] = useState("Notes");
  const [kbSummary, setKbSummary] = useState("");
  const [currentPath, setCurrentPath] = useState(".");
  const [entries, setEntries] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [filePreview, setFilePreview] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<string[] | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [knowledgeQuery, setKnowledgeQuery] = useState("");

  // Knowledge Collections, Documents, Summarization & Q&A State
  const [collections, setCollections] = useState<KnowledgeCollection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [docQuestion, setDocQuestion] = useState("");
  const [askingQa, setAskingQa] = useState(false);
  const [qaResult, setQaResult] = useState<{
    answer: string;
    citations: Array<{ docId: string; docName: string; section: number; excerpt: string }>;
    providerUsed?: string;
    modelUsed?: string;
  } | null>(null);
  const [docErr, setDocErr] = useState<string | null>(null);

  const loadDir = useCallback(
    async (target: string) => {
      setSearchMatches(null);
      setStatusMsg(null);
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch("/api/files/op", {
          method: "POST",
          credentials: "include",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({ operation: "list", targetPath: target }),
        });
        if (res.status === 401) {
          setStatusMsg("Sign in to browse your isolated file sandbox.");
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          detail?: string;
          data?: { path?: string; entries?: string[] };
        };
        if (data.ok && data.data) {
          setCurrentPath(data.data.path || target);
          setEntries(data.data.entries || []);
        } else {
          setStatusMsg(data.detail || "Unable to list folder.");
        }
      } catch (err: unknown) {
        setStatusMsg(err instanceof Error ? err.message : "File API error");
      }
    },
    [getAuthHeaders]
  );

  const loadKnowledgeLibrary = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const [colRes, docRes] = await Promise.all([
        fetch("/api/knowledge/collections", { credentials: "include", headers }),
        fetch("/api/knowledge/documents", { credentials: "include", headers }),
      ]);
      if (colRes.ok) {
        const colData = (await colRes.json()) as { collections?: KnowledgeCollection[] };
        setCollections(colData.collections || []);
      }
      if (docRes.ok) {
        const docData = (await docRes.json()) as { documents?: KnowledgeDocument[] };
        const nextDocs = docData.documents || [];
        setDocuments(nextDocs);
        onKnowledgeDocsChange?.(nextDocs);
        setActiveDocId((prev) => prev || nextDocs[0]?.id || null);
      }
    } catch {
      // Signed-out fallback handled cleanly
    }
  }, [getAuthHeaders, onKnowledgeDocsChange]);

  useEffect(() => {
    void loadDir(".");
    void loadKnowledgeLibrary();
  }, [loadDir, loadKnowledgeLibrary]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    setDocErr(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/knowledge/collections", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ name: newColName.trim(), description: newColDesc.trim() }),
      });
      const data = (await res.json()) as { collection?: KnowledgeCollection; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to create collection");
      if (data.collection) {
        setCollections((prev) => [data.collection!, ...prev]);
        setSelectedCollectionId(data.collection.id);
      }
      setNewColName("");
      setNewColDesc("");
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : "Collection creation failed");
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`/api/knowledge/collections/${encodeURIComponent(colId)}`, {
        method: "DELETE",
        credentials: "include",
        headers,
      });
      setCollections((prev) => prev.filter((c) => c.id !== colId));
      setDocuments((prev) => prev.map((d) => (d.collectionId === colId ? { ...d, collectionId: null } : d)));
      if (selectedCollectionId === colId) setSelectedCollectionId(null);
    } catch {
      // Ignore
    }
  };

  const handleUploadKnowledgeFile = async (file: File) => {
    setUploadingDoc(true);
    setDocErr(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
      });
      const headers = await getAuthHeaders();
      const res = await fetch("/api/knowledge/upload", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          base64Data,
          collectionId: selectedCollectionId,
        }),
      });
      const data = (await res.json()) as { document?: KnowledgeDocument; error?: string };
      if (!res.ok || !data.document) throw new Error(data.error || "Upload failed");
      const next = [data.document, ...documents];
      setDocuments(next);
      onKnowledgeDocsChange?.(next);
      setActiveDocId(data.document.id);
      onLogActivity("Uploaded knowledge file", file.name, "ok");
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSummarizeDoc = async (docId: string) => {
    setSummarizingId(docId);
    setDocErr(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/knowledge/documents/${encodeURIComponent(docId)}/summarize`, {
        method: "POST",
        credentials: "include",
        headers,
      });
      const data = (await res.json()) as {
        summaryShort?: string;
        summaryDetailed?: string;
        keyPoints?: string[];
        actionItems?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Summarization failed");
      setDocuments((prev) => {
        const next = prev.map((d) =>
          d.id === docId
            ? {
                ...d,
                summaryShort: data.summaryShort,
                summaryDetailed: data.summaryDetailed,
                keyPoints: data.keyPoints,
                actionItems: data.actionItems,
              }
            : d
        );
        onKnowledgeDocsChange?.(next);
        return next;
      });
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : "Summarization failed");
    } finally {
      setSummarizingId(null);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`/api/knowledge/documents/${encodeURIComponent(docId)}`, {
        method: "DELETE",
        credentials: "include",
        headers,
      });
      const next = documents.filter((d) => d.id !== docId);
      setDocuments(next);
      onKnowledgeDocsChange?.(next);
      if (activeDocId === docId) setActiveDocId(next[0]?.id || null);
    } catch {
      // Ignore
    }
  };

  const handleAskDocuments = async (e: React.FormEvent, singleDocOnly = false) => {
    e.preventDefault();
    if (!docQuestion.trim()) return;
    setAskingQa(true);
    setDocErr(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/knowledge/ask", {
        method: "POST",
        credentials: "include",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          question: docQuestion.trim(),
          collectionId: singleDocOnly ? null : selectedCollectionId,
          documentId: singleDocOnly ? activeDocId : null,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        citations?: Array<{ docId: string; docName: string; section: number; excerpt: string }>;
        providerUsed?: string;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Document Q&A failed");
      setQaResult({
        answer: data.answer || "",
        citations: data.citations || [],
        providerUsed: data.providerUsed,
        modelUsed: data.modelUsed,
      });
    } catch (err) {
      setDocErr(err instanceof Error ? err.message : "Document Q&A failed");
    } finally {
      setAskingQa(false);
    }
  };

  const handleOpenEntry = async (rawEntry: string) => {
    const isDir = rawEntry.startsWith("[DIR] ");
    const name = rawEntry.replace(/^\[(DIR|FILE)\]\s*/, "");
    const nextPath = currentPath === "." ? name : `${currentPath}/${name}`;
    if (isDir) {
      await loadDir(nextPath);
      return;
    }
    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/files/op", {
      method: "POST",
      credentials: "include",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "read", targetPath: nextPath }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      detail?: string;
      data?: { content?: string; path?: string };
    };
    if (data.ok && data.data) {
      setSelectedFile(data.data.path || nextPath);
      setFilePreview(data.data.content || "");
      onLogActivity(`Opened file ${name}`, data.data.path || nextPath, "ok");
    } else {
      setStatusMsg(data.detail || "Could not read file");
    }
  };

  const handleSearchFiles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/files/op", {
      method: "POST",
      credentials: "include",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        operation: "search",
        targetPath: currentPath,
        query: searchQuery.trim(),
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      detail?: string;
      data?: { matches?: string[] };
    };
    if (data.ok) {
      setSearchMatches(data.data?.matches || []);
      setStatusMsg(data.detail || null);
    } else {
      setStatusMsg(data.detail || "Search failed");
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const target = `${currentPath}/${newFolderName.trim()}`;
    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/files/op", {
      method: "POST",
      credentials: "include",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "mkdir", targetPath: target }),
    });
    const data = (await res.json()) as { ok?: boolean; detail?: string };
    setStatusMsg(data.detail || null);
    setNewFolderName("");
    if (data.ok) await loadDir(currentPath);
  };

  const filteredKnowledge = memories.filter((m) => {
    const q = knowledgeQuery.trim().toLowerCase();
    if (!q) return true;
    return m.key.toLowerCase().includes(q) || m.text.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <FolderOpen className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>09. File &amp; Knowledge Center</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Explore workspace &amp; local folders, search documents, browse saved knowledge, and generate AI summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 mayra-panel p-1">
            <button
              type="button"
              onClick={() => setSubTab("documents")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "documents" ? "mayra-accent-btn" : ""}`}
            >
              Knowledge Docs &amp; Q&amp;A ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("files")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "files" ? "mayra-accent-btn" : ""}`}
            >
              File Explorer
            </button>
            <button
              type="button"
              onClick={() => setSubTab("knowledge")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "knowledge" ? "mayra-accent-btn" : ""}`}
            >
              Notes Vault ({vault?.knowledge.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("smart_tools")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "smart_tools" ? "mayra-accent-btn" : ""}`}
            >
              Offline Search &amp; Watch
            </button>
            <button
              type="button"
              onClick={() => setSubTab("os_guide")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "os_guide" ? "mayra-accent-btn" : ""}`}
            >
              Linux &amp; Windows FS
            </button>
          </div>
          {subTab === "files" && [
            { label: "Workspace", path: "." },
            { label: "Drafts", path: "drafts" },
            { label: "Downloads", path: "downloads" },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => void loadDir(b.path)}
              className="mayra-card px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === "documents" && (() => {
        const visibleDocs = selectedCollectionId
          ? documents.filter((d) => d.collectionId === selectedCollectionId)
          : documents;
        const activeDoc = visibleDocs.find((d) => d.id === activeDocId) || visibleDocs[0] || null;
        const isCsv = activeDoc && (activeDoc.name.toLowerCase().endsWith(".csv") || activeDoc.mimeType.includes("csv"));
        const isImage = activeDoc && activeDoc.previewText.startsWith("data:image/");

        return (
          <div className="space-y-4">
            {docErr && (
              <div className="mayra-card p-3 border border-rose-500/40 text-xs text-rose-300">
                {docErr}
              </div>
            )}

            {/* Upload Bar + Collection Selector */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="mayra-card p-3.5 space-y-2">
                <div className="text-xs font-bold flex items-center justify-between">
                  <span>Knowledge Collections</span>
                  {selectedCollectionId && (
                    <button
                      type="button"
                      onClick={() => setSelectedCollectionId(null)}
                      className="text-[10px] underline cursor-pointer"
                      style={{ color: "var(--m-accent)" }}
                    >
                      All Docs
                    </button>
                  )}
                </div>
                <form onSubmit={handleCreateCollection} className="flex gap-1.5">
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New collection (e.g. Kali Notes)"
                    className="mayra-input flex-1 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!newColName.trim()}
                    className="mayra-accent-btn px-2.5 py-1 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {collections.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-xs ${
                        selectedCollectionId === c.id ? "mayra-accent-btn" : "mayra-panel"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCollectionId(selectedCollectionId === c.id ? null : c.id)}
                        className="flex-1 text-left truncate font-semibold cursor-pointer"
                      >
                        {c.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCollection(c.id)}
                        className="opacity-70 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {collections.length === 0 && (
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Create collections to group PDFs, docs, spreadsheets, and code.
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 mayra-card p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">Upload Documents for Preview, Summary &amp; Q&amp;A</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Supports TXT, MD, CSV, JSON, code, DOCX, XLSX, PDF, and Images (up to 12 MB)
                    </div>
                  </div>
                  <label className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    {uploadingDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{uploadingDoc ? "Extracting..." : "Upload File"}</span>
                    <input
                      type="file"
                      accept=".txt,.md,.csv,.json,.ts,.tsx,.js,.py,.sh,.sql,.html,.css,.docx,.xlsx,.pdf,image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadKnowledgeFile(file);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Ask Documents Q&A */}
                <form onSubmit={(e) => void handleAskDocuments(e, false)} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={docQuestion}
                    onChange={(e) => setDocQuestion(e.target.value)}
                    placeholder="Ask a question across your uploaded documents (returns cited sources)..."
                    className="mayra-input flex-1 min-w-[220px] px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={askingQa || !docQuestion.trim() || visibleDocs.length === 0}
                    className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {askingQa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>Ask Knowledge Base</span>
                  </button>
                  {activeDoc && (
                    <button
                      type="button"
                      disabled={askingQa || !docQuestion.trim()}
                      onClick={(e) => void handleAskDocuments(e, true)}
                      className="mayra-panel px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Ask This File Only
                    </button>
                  )}
                </form>

                {qaResult && (
                  <div className="mayra-panel p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Document Q&amp;A Answer</span>
                      </span>
                      {qaResult.modelUsed && (
                        <span className="text-[10px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                          {qaResult.providerUsed}/{qaResult.modelUsed}
                        </span>
                      )}
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed">{qaResult.answer}</div>
                    {qaResult.citations.length > 0 && (
                      <div className="pt-2 border-t space-y-1" style={{ borderColor: "var(--m-border)" }}>
                        <div className="text-[10px] font-bold uppercase" style={{ color: "var(--m-muted)" }}>
                          Retrieved Citations
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {qaResult.citations.map((c, idx) => (
                            <button
                              key={`${c.docId}-${c.section}-${idx}`}
                              type="button"
                              onClick={() => setActiveDocId(c.docId)}
                              title={c.excerpt}
                              className="mayra-card px-2 py-1 text-[10px] font-semibold cursor-pointer"
                              style={{ color: "var(--m-accent)" }}
                            >
                              {c.docName} §{c.section}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Documents List + Preview + AI Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="mayra-card p-3.5 space-y-2">
                <div className="text-xs font-bold">Uploaded Documents ({visibleDocs.length})</div>
                {visibleDocs.length === 0 ? (
                  <div className="text-xs py-6 text-center" style={{ color: "var(--m-muted)" }}>
                    Upload a document above to preview, summarize, or ask questions.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-96 overflow-y-auto">
                    {visibleDocs.map((d) => {
                      const active = activeDoc?.id === d.id;
                      return (
                        <div
                          key={d.id}
                          className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                            active ? "mayra-accent-btn" : "mayra-panel"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveDocId(d.id)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="text-xs font-bold truncate flex items-center gap-1.5">
                              {d.name.endsWith(".csv") || d.name.endsWith(".xlsx") ? (
                                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{d.name}</span>
                            </div>
                            <div className="text-[10px] opacity-75 font-mono-tabular">
                              {Math.max(1, Math.round(d.sizeBytes / 1024))} KB
                              {d.summaryShort ? " · Summarized" : ""}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDoc(d.id)}
                            className="p-1 opacity-70 hover:text-rose-400 cursor-pointer shrink-0"
                            title="Delete document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-2 mayra-card p-4 space-y-3">
                {!activeDoc ? (
                  <div className="text-xs py-12 text-center" style={{ color: "var(--m-muted)" }}>
                    Select an uploaded document to inspect its preview and generate AI summaries.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--m-border)" }}>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{activeDoc.name}</div>
                        <div className="text-[11px] font-mono-tabular" style={{ color: "var(--m-muted)" }}>
                          {activeDoc.mimeType} · {Math.max(1, Math.round(activeDoc.sizeBytes / 1024))} KB
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={summarizingId === activeDoc.id}
                          onClick={() => void handleSummarizeDoc(activeDoc.id)}
                          className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {summarizingId === activeDoc.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>{activeDoc.summaryShort ? "Refresh Summary" : "Summarize Document"}</span>
                        </button>
                        {onAttachDocToChat && (
                          <button
                            type="button"
                            onClick={() => onAttachDocToChat(activeDoc.id)}
                            className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            style={{ color: "var(--m-accent)" }}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Use in Chat</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Structured AI Summary */}
                    {activeDoc.summaryShort && (
                      <div className="mayra-panel p-3 space-y-2.5 text-xs">
                        <div>
                          <div className="font-bold text-[11px]" style={{ color: "var(--m-accent)" }}>
                            Short Summary
                          </div>
                          <p className="mt-0.5 leading-relaxed">{activeDoc.summaryShort}</p>
                        </div>
                        {activeDoc.summaryDetailed && (
                          <div>
                            <div className="font-bold text-[11px]" style={{ color: "var(--m-accent)" }}>
                              Detailed Summary
                            </div>
                            <p className="mt-0.5 leading-relaxed" style={{ color: "var(--m-muted)" }}>
                              {activeDoc.summaryDetailed}
                            </p>
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {activeDoc.keyPoints && activeDoc.keyPoints.length > 0 && (
                            <div>
                              <div className="font-bold text-[11px] mb-1" style={{ color: "var(--m-accent)" }}>
                                Key Points
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                                {activeDoc.keyPoints.map((kp, i) => (
                                  <li key={i}>{kp}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {activeDoc.actionItems && activeDoc.actionItems.length > 0 && (
                            <div>
                              <div className="font-bold text-[11px] mb-1" style={{ color: "var(--m-accent)" }}>
                                Action Items
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                                {activeDoc.actionItems.map((ai, i) => (
                                  <li key={i}>{ai}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Formatted File Preview */}
                    {isImage ? (
                      <img
                        src={activeDoc.previewText}
                        alt={activeDoc.name}
                        className="max-h-72 rounded-xl border object-contain"
                        style={{ borderColor: "var(--m-border)" }}
                      />
                    ) : isCsv ? (
                      <div className="mayra-panel p-2 max-h-64 overflow-auto">
                        <table className="w-full text-[11px] font-mono-tabular border-collapse">
                          <tbody>
                            {activeDoc.previewText
                              .split(/\r?\n/)
                              .slice(0, 40)
                              .filter(Boolean)
                              .map((row, rIdx) => (
                                <tr key={rIdx} className="border-b" style={{ borderColor: "var(--m-border)" }}>
                                  {row.split(",").map((cell, cIdx) => (
                                    <td key={cIdx} className="px-2 py-1">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <pre className="mayra-panel p-3 text-[11px] font-mono-tabular max-h-64 overflow-auto whitespace-pre-wrap">
                        {activeDoc.previewText || "No readable preview extracted."}
                      </pre>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {subTab === "knowledge" && vault && onUpdateVault && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!kbTitle.trim() || !kbSummary.trim()) return;
              onUpdateVault({
                ...vault,
                knowledge: [
                  {
                    id: `kb-${Date.now()}`,
                    title: kbTitle.trim(),
                    category: kbCategory,
                    summary: kbSummary.trim(),
                    updatedAt: new Date().toISOString(),
                  },
                  ...vault.knowledge,
                ],
              });
              setKbTitle("");
              setKbSummary("");
            }}
            className="mayra-card p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Save Knowledge Entry</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder="Topic or document title..."
                className="mayra-input sm:col-span-2 px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                placeholder="Category"
                className="mayra-input px-3 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={kbSummary}
              onChange={(e) => setKbSummary(e.target.value)}
              placeholder="Concise summary, reference notes, or key concepts..."
              className="mayra-input w-full px-3 py-1.5 text-xs"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Save Knowledge
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vault.knowledge
              .filter((k) => {
                const q = knowledgeQuery.trim().toLowerCase();
                return !q || k.title.toLowerCase().includes(q) || k.summary.toLowerCase().includes(q);
              })
              .map((k) => (
                <div key={k.id} className="mayra-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{k.title}</div>
                      <div className="text-[10px]" style={{ color: "var(--m-accent)" }}>{k.category}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAskMayra(`Expand and quiz me on this knowledge note:\n${k.title}\n${k.summary}`)}
                        className="mayra-panel px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>AI Study</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateVault({
                            ...vault,
                            knowledge: vault.knowledge.filter((x) => x.id !== k.id),
                          })
                        }
                        className="p-1 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs whitespace-pre-wrap" style={{ color: "var(--m-muted)" }}>{k.summary}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {subTab === "smart_tools" && (
        <LocalSearchAndMonitorPanel
          documents={documents}
          memories={memories}
          vault={vault}
          onLogActivity={onLogActivity}
        />
      )}

      {subTab === "os_guide" && (
        <OsFileSystemGuide onAskMayra={onAskMayra} />
      )}

      {subTab === "files" && (
      <>

      {/* Search & Folder Toolbar */}
      <div className="mayra-card p-3 flex flex-wrap items-center gap-2.5">
        <form onSubmit={handleSearchFiles} className="flex items-center gap-1.5 flex-1 min-w-[200px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files by name..."
            className="mayra-input flex-1 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>
        </form>

        <form onSubmit={handleCreateFolder} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="New folder..."
            className="mayra-input px-3 py-1.5 text-xs w-36"
          />
          <button
            type="submit"
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Create</span>
          </button>
        </form>
      </div>

      {statusMsg && (
        <div className="text-xs px-2" style={{ color: "var(--m-accent)" }}>
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Directory Listing */}
        <div className="mayra-card p-4 space-y-2">
          <div className="text-[11px] font-mono-tabular truncate" style={{ color: "var(--m-muted)" }}>
            Path: {currentPath}
          </div>
          <div className="space-y-1 max-h-80 overflow-y-auto">
            {searchMatches !== null ? (
              searchMatches.length === 0 ? (
                <div className="text-xs" style={{ color: "var(--m-muted)" }}>No matching files found.</div>
              ) : (
                searchMatches.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => void handleOpenEntry(`[FILE] ${m.replace(`${currentPath}/`, "")}`)}
                    className="w-full mayra-panel px-2.5 py-1.5 text-left text-xs truncate cursor-pointer"
                  >
                    {m}
                  </button>
                ))
              )
            ) : (
              entries.map((entry) => {
                const isDir = entry.startsWith("[DIR]");
                return (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => void handleOpenEntry(entry)}
                    className="w-full mayra-panel mayra-card-interactive px-2.5 py-1.5 text-left text-xs flex items-center gap-2 cursor-pointer"
                  >
                    {isDir ? (
                      <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                    ) : (
                      <Code2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    )}
                    <span className="truncate">{entry.replace(/^\[(DIR|FILE)\]\s*/, "")}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* File Preview + AI Summary */}
        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold truncate">
              {selectedFile ? selectedFile.split("/").pop() : "Document Preview"}
            </h3>
            {selectedFile && filePreview && (
              <button
                type="button"
                onClick={() =>
                  onAskMayra(
                    `Summarize this file clearly and extract key takeaways:\nFile: ${selectedFile}\n\n${filePreview.slice(0, 6000)}`
                  )
                }
                className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                <span>AI Summary</span>
              </button>
            )}
          </div>
          {filePreview ? (
            <pre className="mayra-panel p-3 text-[11px] font-mono-tabular max-h-72 overflow-auto whitespace-pre-wrap">
              {filePreview}
            </pre>
          ) : (
            <div className="text-xs py-12 text-center" style={{ color: "var(--m-muted)" }}>
              Select any file from the left directory browser to inspect or summarize it with MAYRA.
            </div>
          )}
        </div>

        {/* Saved Knowledge */}
        <div className="mayra-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Saved Knowledge ({filteredKnowledge.length})</span>
            </h3>
          </div>
          <input
            type="text"
            value={knowledgeQuery}
            onChange={(e) => setKnowledgeQuery(e.target.value)}
            placeholder="Filter saved knowledge..."
            className="mayra-input w-full px-2.5 py-1.5 text-xs"
          />
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {filteredKnowledge.map((m) => (
              <div key={m.id} className="mayra-panel p-2.5 text-xs space-y-0.5">
                <div className="font-bold" style={{ color: "var(--m-accent)" }}>
                  {m.key}
                </div>
                <div className="text-[11px]">{m.text}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

interface PersonalCommandCenterProps {
  shortcuts: CustomShortcut[];
  onUpdateShortcuts: (next: CustomShortcut[]) => void;
  onAskMayra: (prompt: string) => void;
  onNavigate: (page: PageId) => void;
  onLogActivity: (title: string, detail: string, status: "ok" | "error" | "restricted") => void;
  vault?: VaultState;
  onUpdateVault?: (next: VaultState) => void;
}

const BUILTIN_APPS = [
  { id: "firefox", label: "Firefox" },
  { id: "chrome", label: "Google Chrome" },
  { id: "terminal", label: "Kali Terminal" },
  { id: "files", label: "Thunar / Files" },
  { id: "mousepad", label: "Mousepad Editor" },
  { id: "vscode", label: "VS Code" },
  { id: "vlc", label: "VLC Player" },
  { id: "calculator", label: "Calculator" },
];

export const PersonalCommandCenterView: React.FC<PersonalCommandCenterProps> = ({
  shortcuts,
  onUpdateShortcuts,
  onAskMayra,
  onNavigate,
  onLogActivity,
  vault,
  onUpdateVault,
}) => {
  const { getAuthHeaders } = useAuth();
  const [subTab, setSubTab] = useState<"launcher" | "vault">("launcher");
  const [appSearch, setAppSearch] = useState("");
  const [appStatus, setAppStatus] = useState<string | null>(null);
  const [scLabel, setScLabel] = useState("");
  const [scKind, setScKind] = useState<CustomShortcut["kind"]>("prompt");
  const [scTarget, setScTarget] = useState("");
  const [cmdTitle, setCmdTitle] = useState("");
  const [cmdText, setCmdText] = useState("");
  const [cmdTags, setCmdTags] = useState("linux");

  const handleAppAction = async (action: "open" | "close", appName: string) => {
    setAppStatus(`Sending ${action} request for ${appName}...`);
    if (action === "open" && isDesktopBridgeUsable()) {
      const bridgeRes = await desktopBridge.call("/open_app", { name: appName });
      if (bridgeRes.ok) {
        setAppStatus(`Launched ${appName} on Kali desktop via 127.0.0.1:8765`);
      } else {
        setAppStatus(bridgeRes.error || `Could not open ${appName}`);
      }
      return;
    }

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/desktop/app", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ action, appName }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: string; error?: string; status?: string };
      setAppStatus(data.detail || data.error || "Done");
      onLogActivity(
        `App ${action}: ${appName}`,
        data.detail || data.error || "",
        data.ok ? "ok" : "restricted"
      );
    } catch (err: unknown) {
      setAppStatus(err instanceof Error ? err.message : "Failed");
    }
  };

  const runShortcut = async (sc: CustomShortcut) => {
    const authHeaders = await getAuthHeaders();
    if (sc.kind === "prompt") {
      onAskMayra(sc.target);
    } else if (sc.kind === "app") {
      await handleAppAction("open", sc.target);
    } else if (sc.kind === "media") {
      if (isDesktopBridgeUsable()) {
        const mapped = sc.target === "previous" ? "prev" : sc.target;
        const r = await desktopBridge.call("/media", { action: mapped });
        setAppStatus(r.ok ? `Triggered media: ${sc.target}` : r.error || "Media failed");
        return;
      }
      await fetch("/api/desktop/media", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ command: sc.target }),
      });
      setAppStatus(`Triggered media command: ${sc.target}`);
    } else if (sc.kind === "terminal") {
      if (isDesktopBridgeUsable()) {
        const r = await desktopBridge.call("/run_shell", { command: sc.target });
        setAppStatus(
          r.ok
            ? String(r.data?.stdout || r.data?.stderr || "Executed")
            : r.error || "Shell command blocked or failed"
        );
        return;
      }
      const res = await fetch("/api/desktop/command", {
        method: "POST",
        credentials: "include",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ command: sc.target }),
      });
      const data = (await res.json()) as { detail?: string; error?: string; data?: { stdout?: string } };
      setAppStatus(data.data?.stdout || data.detail || data.error || "Executed");
    } else if (sc.kind === "url") {
      if (isDesktopBridgeUsable()) {
        const r = await desktopBridge.call("/open_url", { url: sc.target });
        setAppStatus(r.ok ? `Opened ${sc.target} in Kali browser` : r.error || "Failed");
        return;
      }
      onAskMayra(`Open and summarize ${sc.target}`);
    }
  };

  const addShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scLabel.trim() || !scTarget.trim()) return;
    onUpdateShortcuts([
      {
        id: `sc-${Date.now()}`,
        label: scLabel.trim(),
        kind: scKind,
        target: scTarget.trim(),
        iconKey: "Zap",
      },
      ...shortcuts,
    ]);
    setScLabel("");
    setScTarget("");
  };

  const filteredApps = BUILTIN_APPS.filter((a) =>
    a.label.toLowerCase().includes(appSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Zap className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
            <span>10. Personal Command Center — App Launcher &amp; Command Vault</span>
          </h2>
          <p className="text-xs" style={{ color: "var(--m-muted)" }}>
            Launch desktop applications, run quick system actions, and store reusable commands.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 mayra-panel p-1 text-xs">
            <button
              type="button"
              onClick={() => setSubTab("launcher")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "launcher" ? "mayra-accent-btn" : ""}`}
            >
              Launcher &amp; Shortcuts
            </button>
            <button
              type="button"
              onClick={() => setSubTab("vault")}
              className={`px-2.5 py-1 font-semibold cursor-pointer ${subTab === "vault" ? "mayra-accent-btn" : ""}`}
            >
              Code &amp; Command Vault ({vault?.commands.length || 0})
            </button>
          </div>
        </div>
      </div>

      {appStatus && (
        <div className="mayra-card p-3 text-xs font-medium" style={{ color: "var(--m-accent)" }}>
          {appStatus}
        </div>
      )}

      {subTab === "vault" && vault && onUpdateVault && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cmdTitle.trim() || !cmdText.trim()) return;
              onUpdateVault({
                ...vault,
                commands: [
                  {
                    id: `cmd-${Date.now()}`,
                    title: cmdTitle.trim(),
                    command: cmdText.trim(),
                    tags: cmdTags.trim() || "linux",
                  },
                  ...vault.commands,
                ],
              });
              setCmdTitle("");
              setCmdText("");
            }}
            className="mayra-card p-4 space-y-2.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Terminal className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Save Code or Terminal Command</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={cmdTitle}
                onChange={(e) => setCmdTitle(e.target.value)}
                placeholder="Command title..."
                className="mayra-input sm:col-span-2 px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={cmdTags}
                onChange={(e) => setCmdTags(e.target.value)}
                placeholder="Tags (e.g. linux, git)"
                className="mayra-input px-3 py-1.5 text-xs"
              />
            </div>
            <input
              type="text"
              value={cmdText}
              onChange={(e) => setCmdText(e.target.value)}
              placeholder="e.g. df -h"
              className="mayra-input w-full px-3 py-1.5 text-xs font-mono-tabular"
            />
            <button type="submit" className="mayra-accent-btn px-4 py-1.5 text-xs font-bold cursor-pointer">
              Save Command
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vault.commands.map((c) => (
              <div key={c.id} className="mayra-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">{c.title}</div>
                    <div className="text-[10px]" style={{ color: "var(--m-accent)" }}>{c.tags}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(c.command)}
                      className="mayra-panel px-2 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runShortcut({
                          id: c.id,
                          label: c.title,
                          kind: "terminal",
                          target: c.command,
                          iconKey: "Terminal",
                        })
                      }
                      className="mayra-accent-btn px-2 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Run</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVault({
                          ...vault,
                          commands: vault.commands.filter((x) => x.id !== c.id),
                        })
                      }
                      className="p-1 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <pre className="mayra-panel p-2 text-[11px] font-mono-tabular overflow-x-auto">{c.command}</pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "launcher" && (
      <>

      {/* App Launcher Grid */}
      <div className="mayra-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Layers className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Linux Desktop Application Launcher</span>
          </h3>
          <input
            type="text"
            value={appSearch}
            onChange={(e) => setAppSearch(e.target.value)}
            placeholder="Filter apps..."
            className="mayra-input px-3 py-1.5 text-xs w-48"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {filteredApps.map((app) => (
            <div key={app.id} className="mayra-panel p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">{app.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleAppAction("open", app.id)}
                  className="mayra-accent-btn px-2 py-1 text-[10px] font-bold cursor-pointer"
                  title={`Open ${app.label}`}
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => void handleAppAction("close", app.id)}
                  className="mayra-card px-1.5 py-1 text-[10px] text-rose-400 cursor-pointer"
                  title={`Close ${app.label}`}
                >
                  Close
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mayra-card p-4 space-y-2.5">
        <h3 className="text-sm font-bold">Quick Actions</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("plugins")}
            className="mayra-accent-btn px-3 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Plugins Manager</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("chat")}
            className="mayra-panel px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Open AI Chat</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("map")}
            className="mayra-panel px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Explore Maps</span>
          </button>
          <button
            type="button"
            onClick={() => onAskMayra("Check the current time in India and Japan, and summarize my tasks for today.")}
            className="mayra-panel px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Daily AI Briefing</span>
          </button>
          <button
            type="button"
            onClick={() => onAskMayra("Play lo-fi focus music on YouTube")}
            className="mayra-panel px-3 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
            <span>Focus Music</span>
          </button>
        </div>
      </div>

      {/* Custom Shortcuts Builder */}
      <div className="mayra-card p-4 space-y-3">
        <h3 className="text-sm font-bold">Custom Command Shortcuts</h3>
        <form onSubmit={addShortcut} className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            value={scLabel}
            onChange={(e) => setScLabel(e.target.value)}
            placeholder="Shortcut label..."
            className="mayra-input px-3 py-2 text-xs"
          />
          <select
            value={scKind}
            onChange={(e) => setScKind(e.target.value as CustomShortcut["kind"])}
            className="mayra-input px-3 py-2 text-xs"
          >
            <option value="prompt">Ask MAYRA Prompt</option>
            <option value="app">Launch Desktop App</option>
            <option value="terminal">Safe Terminal Command</option>
            <option value="media">Audio / Media Command</option>
            <option value="url">Read Website URL</option>
          </select>
          <input
            type="text"
            value={scTarget}
            onChange={(e) => setScTarget(e.target.value)}
            placeholder="Prompt, app name, URL, or command..."
            className="mayra-input px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="mayra-accent-btn px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Shortcut</span>
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {shortcuts.map((sc) => (
            <div key={sc.id} className="mayra-panel p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{sc.label}</div>
                <div className="text-[10px] font-mono-tabular truncate" style={{ color: "var(--m-muted)" }}>
                  {sc.kind}: {sc.target}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void runShortcut(sc)}
                  className="mayra-accent-btn p-1.5 cursor-pointer"
                  title="Execute shortcut"
                >
                  <Play className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateShortcuts(shortcuts.filter((x) => x.id !== sc.id))}
                  className="p-1.5 text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      </>
      )}
    </div>
  );
};
