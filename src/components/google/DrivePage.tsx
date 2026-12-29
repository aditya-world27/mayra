import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Copy,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  HardDrive,
  Link2,
  Loader2,
  Presentation,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  WorkspaceApiError,
  WorkspaceDriveFile,
  browseDriveFiles,
  createDriveShareLink,
  trashDriveFile,
  uploadDriveFile,
} from "../../lib/workspaceApi";
import {
  GoogleServiceShell,
  PendingWorkspaceMutation,
  useGoogleServiceConnection,
} from "./GoogleServiceShell";
import { drivePlugin } from "../../plugins/manifests/drivePlugin";
import { getPluginSettings } from "../../plugins/store";

interface DrivePageProps {
  onAskMayra: (prompt: string) => void;
}

interface Crumb {
  id: string;
  name: string;
}

const FOLDER_MIME = "application/vnd.google-apps.folder";

function formatBytes(size?: string): string {
  const n = Number(size);
  if (!Number.isFinite(n) || n <= 0) return "Google Workspace Doc";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function DriveFileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType === FOLDER_MIME) {
    return <Folder className="w-4 h-4 text-amber-400 shrink-0" />;
  }
  if (mimeType.includes("spreadsheet")) {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />;
  }
  if (mimeType.includes("presentation")) {
    return <Presentation className="w-4 h-4 text-amber-300 shrink-0" />;
  }
  if (mimeType.includes("document")) {
    return <FileText className="w-4 h-4 text-sky-400 shrink-0" />;
  }
  return <File className="w-4 h-4 shrink-0" style={{ color: "var(--m-accent)" }} />;
}

export const DrivePage: React.FC<DrivePageProps> = ({ onAskMayra }) => {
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
  } = useGoogleServiceConnection("drive");

  const [breadcrumbs, setBreadcrumbs] = useState<Crumb[]>(() => {
    const def = String(getPluginSettings(drivePlugin).defaultFolderId || "root").trim() || "root";
    return [{ id: def, name: def === "root" ? "My Drive" : def }];
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [files, setFiles] = useState<WorkspaceDriveFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<WorkspaceDriveFile | null>(null);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [needsFullDriveScope, setNeedsFullDriveScope] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingWorkspaceMutation | null>(null);
  const [mutating, setMutating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentFolder = breadcrumbs[breadcrumbs.length - 1] || { id: "root", name: "My Drive" };

  const loadFiles = useCallback(async () => {
    if (!token || !hasRequiredScope || emergencyStopped) return;
    setLoading(true);
    setErrorMsg(null);
    setNeedsFullDriveScope(false);
    try {
      const maxResults = Math.max(5, Math.min(50, Number(getPluginSettings(drivePlugin).maxResults) || 40));
      const list = await browseDriveFiles(token, {
        folderId: currentFolder.id,
        query: activeSearch,
        pageSize: maxResults,
      });
      setFiles(list);
    } catch (err) {
      setErrorMsg(parseError(err).message);
    } finally {
      setLoading(false);
    }
  }, [token, hasRequiredScope, emergencyStopped, currentFolder.id, activeSearch, parseError]);

  useEffect(() => {
    if (token && hasRequiredScope && !emergencyStopped) {
      void loadFiles();
    }
  }, [token, hasRequiredScope, emergencyStopped, loadFiles]);

  const handleDriveError = (err: unknown) => {
    if (err instanceof WorkspaceApiError && err.isInsufficientScope) {
      setNeedsFullDriveScope(true);
    }
    setErrorMsg(parseError(err).message);
  };

  const runConfirm = async () => {
    if (!pendingConfirm) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      handleDriveError(err);
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !token) return;

    setPendingConfirm({
      title: "Upload File to Google Drive?",
      description: `Upload "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) into folder "${currentFolder.name}"?`,
      confirmLabel: "Upload File",
      onConfirm: async () => {
        const uploaded = await uploadDriveFile(token, file, currentFolder.id);
        setStatusMsg(`Uploaded "${uploaded.name}" to Google Drive.`);
        setSelectedFile(uploaded);
        await loadFiles();
      },
    });
  };

  return (
    <GoogleServiceShell
      serviceId="drive"
      title="Google Drive"
      subtitle="Browse folders, search files, preview metadata, upload & create share links"
      icon={HardDrive}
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
      onRefresh={() => void loadFiles()}
      onDisconnectAll={disconnectAll}
      onAskMayra={() =>
        onAskMayra(
          selectedFile
            ? `Help me organize or summarize details about this Google Drive file: "${selectedFile.name}" (${selectedFile.mimeType}).`
            : `Help me organize my Google Drive folder "${currentFolder.name}" (${files.length} items shown).`
        )
      }
      onCancelConfirm={() => setPendingConfirm(null)}
      onRunConfirm={() => void runConfirm()}
      connectBenefits="Connect Google Drive with incremental permissions to browse folders, search files, upload documents, and generate shareable links with confirmation."
    >
      <div className="space-y-4">
        {needsFullDriveScope && (
          <div className="mayra-card p-3.5 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-amber-200">
              Modifying or sharing pre-existing files not created by MAYRA requires broader Drive permission (`drive`).
            </span>
            <button
              type="button"
              onClick={() => void connect(["https://www.googleapis.com/auth/drive"])}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              Grant Drive Manage Permission
            </button>
          </div>
        )}

        {/* Toolbar: Search + Breadcrumbs + Upload */}
        <div className="mayra-card p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="mayra-input flex-1 min-w-[200px] px-3 py-1.5 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-muted)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setActiveSearch(searchQuery.trim());
                }}
                placeholder="Search across all Google Drive files..."
                className="bg-transparent text-xs w-full focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveSearch(searchQuery.trim())}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
            {activeSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveSearch("");
                }}
                className="mayra-panel px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Clear Search
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFilePicked}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload File</span>
            </button>
          </div>

          {/* Folder Breadcrumbs */}
          {!activeSearch ? (
            <div className="flex flex-wrap items-center gap-1 text-xs">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-50" />}
                  <button
                    type="button"
                    onClick={() => {
                      setBreadcrumbs((prev) => prev.slice(0, idx + 1));
                      setSelectedFile(null);
                      setSharedUrl(null);
                    }}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      idx === breadcrumbs.length - 1
                        ? "font-bold mayra-panel"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="text-[11px]" style={{ color: "var(--m-accent)" }}>
              Showing Drive search results for "{activeSearch}"
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* File Browser List */}
          <div className="lg:col-span-7 mayra-card p-3 space-y-2 max-h-[520px] overflow-y-auto">
            <div className="text-xs font-bold px-1 flex items-center justify-between">
              <span style={{ color: "var(--m-accent)" }}>
                {activeSearch ? "Search Results" : currentFolder.name} ({files.length})
              </span>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>

            {loading && files.length === 0 ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="mayra-panel p-3 space-y-2 animate-pulse">
                    <div className="h-3 bg-white/10 rounded w-2/3" />
                    <div className="h-2.5 bg-white/5 rounded w-1/3" />
                  </div>
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="mayra-panel p-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                This {activeSearch ? "search" : "folder"} has no files yet.
              </div>
            ) : (
              files.map((file) => {
                const isFolder = file.mimeType === FOLDER_MIME;
                const isSelected = selectedFile?.id === file.id;
                return (
                  <div
                    key={file.id}
                    className={`mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs border ${
                      isSelected ? "border-[var(--m-accent)]" : "border-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSharedUrl(null);
                        if (isFolder) {
                          setActiveSearch("");
                          setSearchQuery("");
                          setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
                          setSelectedFile(null);
                        } else {
                          setSelectedFile(file);
                        }
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <DriveFileIcon mimeType={file.mimeType} />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{file.name}</div>
                        <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                          {isFolder ? "Folder · Click to open" : formatBytes(file.size)}
                          {file.modifiedTime
                            ? ` · ${new Date(file.modifiedTime).toLocaleDateString()}`
                            : ""}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 mayra-card cursor-pointer"
                          title="Open in Google Drive"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {token && !isFolder && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: "Create Public Share Link?",
                              description: `Anyone with the generated link will be able to view "${file.name}". Continue?`,
                              confirmLabel: "Create Share Link",
                              onConfirm: async () => {
                                const res = await createDriveShareLink(token, file.id, "reader");
                                setSelectedFile(file);
                                setSharedUrl(res.webViewLink);
                                setStatusMsg(`Share link ready for "${file.name}".`);
                              },
                            })
                          }
                          className="p-1.5 mayra-card cursor-pointer"
                          title="Create Share Link"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {token && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              title: "Move to Drive Trash?",
                              description: `Move "${file.name}" to your Google Drive Trash?`,
                              destructive: true,
                              confirmLabel: "Move to Trash",
                              onConfirm: async () => {
                                await trashDriveFile(token, file.id);
                                setStatusMsg(`Moved "${file.name}" to Trash.`);
                                if (selectedFile?.id === file.id) setSelectedFile(null);
                                await loadFiles();
                              },
                            })
                          }
                          className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer"
                          title="Move to Trash"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* File Preview & Share Details */}
          <div className="lg:col-span-5 mayra-card p-4 space-y-3">
            <div className="text-xs font-bold" style={{ color: "var(--m-accent)" }}>
              File Details &amp; Preview
            </div>

            {selectedFile ? (
              <div className="space-y-3 text-xs">
                <div className="mayra-panel p-3 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold">
                    <DriveFileIcon mimeType={selectedFile.mimeType} />
                    <span className="truncate">{selectedFile.name}</span>
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Type: {selectedFile.mimeType}
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    Size: {formatBytes(selectedFile.size)}
                  </div>
                  {selectedFile.modifiedTime && (
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      Modified: {new Date(selectedFile.modifiedTime).toLocaleString()}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedFile.webViewLink && (
                    <a
                      href={selectedFile.webViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Preview Tab</span>
                    </a>
                  )}
                  {token && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Create Share Link?",
                          description: `Enable "Anyone with the link can view" for "${selectedFile.name}"?`,
                          confirmLabel: "Create Link",
                          onConfirm: async () => {
                            const res = await createDriveShareLink(token, selectedFile.id, "reader");
                            setSharedUrl(res.webViewLink);
                            setStatusMsg(`Share link created for "${selectedFile.name}".`);
                          },
                        })
                      }
                      className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Share Link</span>
                    </button>
                  )}
                </div>

                {sharedUrl && (
                  <div className="mayra-panel p-3 border border-emerald-500/35 space-y-2">
                    <div className="text-[11px] font-bold text-emerald-300">Shareable Link Ready</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={sharedUrl}
                        className="mayra-input flex-1 px-2.5 py-1 text-[11px] font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(sharedUrl);
                          setCopiedUrl(true);
                          window.setTimeout(() => setCopiedUrl(false), 1800);
                        }}
                        className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedUrl ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mayra-panel p-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                Select any file on the left to inspect its details, open in Drive, or generate a share link.
              </div>
            )}
          </div>
        </div>
      </div>
    </GoogleServiceShell>
  );
};
