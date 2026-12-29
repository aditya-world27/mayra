import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Info,
  Loader2,
  LogOut,
  Mail,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { User } from "firebase/auth";
import { useAuth } from "../lib/authContext";
import {
  clearWorkspaceAccessToken,
  disconnectAllGoogleServices,
  getWorkspaceAccessTokenSync,
  googleWorkspaceSignIn,
  initWorkspaceAuth,
  isWorkspaceEmergencyStopped,
  subscribeWorkspaceAuth,
  subscribeWorkspaceEmergencyStop,
} from "../lib/workspaceAuth";
import {
  CalendarEventItem,
  GmailMessageSummary,
  GoogleContactItem,
  GoogleDocContent,
  GoogleFormSummary,
  GooglePresentationSummary,
  GoogleTaskItem,
  GoogleTaskList,
  MeetSpaceInfo,
  SpreadsheetMetadata,
  WorkspaceApiError,
  WorkspaceDriveFile,
  appendGoogleDocText,
  appendSpreadsheetRow,
  createCalendarEvent,
  createGoogleContact,
  createGoogleDoc,
  createGoogleForm,
  createGooglePresentation,
  createMeetSpace,
  createSpreadsheet,
  createTask,
  deleteCalendarEvent,
  deleteGoogleContact,
  deleteTask,
  getGmailMessageBody,
  getGoogleDoc,
  getGoogleFormWithResponses,
  getGooglePresentation,
  getSpreadsheetMetadata,
  listCalendarEvents,
  listDriveFilesByType,
  listGmailMessages,
  listGoogleContacts,
  listTaskLists,
  listTasks,
  readSpreadsheetValues,
  sendGmailMessage,
  toggleTaskCompleted,
  trashDriveFile,
  trashGmailMessage,
} from "../lib/workspaceApi";

type WorkspaceTabId =
  | "gmail"
  | "calendar"
  | "tasks"
  | "contacts"
  | "sheets"
  | "docs"
  | "slides_forms";

interface PendingMutation {
  title: string;
  description: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

const SERVICE_TABS: Array<{
  id: WorkspaceTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "gmail", label: "Gmail", icon: Mail },
  { id: "calendar", label: "Calendar & Meet", icon: Calendar },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "contacts", label: "Contacts", icon: Users },
  { id: "sheets", label: "Sheets", icon: FileSpreadsheet },
  { id: "docs", label: "Docs", icon: FileText },
  { id: "slides_forms", label: "Slides & Forms", icon: Presentation },
];

export const GoogleWorkspacePanel: React.FC = () => {
  const { refreshSession } = useAuth();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(() => getWorkspaceAccessTokenSync());
  const [wsUser, setWsUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>("gmail");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingMutation | null>(null);
  const [mutating, setMutating] = useState(false);
  const [emergencyStopped, setEmergencyStopped] = useState<boolean>(() =>
    isWorkspaceEmergencyStopped()
  );

  useEffect(() => {
    return subscribeWorkspaceEmergencyStop(setEmergencyStopped);
  }, []);

  // Gmail state
  const [gmailQuery, setGmailQuery] = useState("");
  const [emails, setEmails] = useState<GmailMessageSummary[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<{
    meta: GmailMessageSummary;
    body: string;
  } | null>(null);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");

  // Calendar & Meet state
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [eventStartTime, setEventStartTime] = useState("10:00");
  const [eventEndTime, setEventEndTime] = useState("11:00");
  const [eventAddMeet, setEventAddMeet] = useState(true);
  const [createdMeet, setCreatedMeet] = useState<MeetSpaceInfo | null>(null);

  // Tasks state
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedTaskListId, setSelectedTaskListId] = useState("@default");
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");

  // Contacts state
  const [contactSearch, setContactSearch] = useState("");
  const [contacts, setContacts] = useState<GoogleContactItem[]>([]);
  const [newContactFirst, setNewContactFirst] = useState("");
  const [newContactEmail, setNewContactEmail] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");

  // Sheets state
  const [sheetFiles, setSheetFiles] = useState<WorkspaceDriveFile[]>([]);
  const [selectedSheetMeta, setSelectedSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedSheetTab, setSelectedSheetTab] = useState("");
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [newSheetTitle, setNewSheetTitle] = useState("");
  const [appendRowCsv, setAppendRowCsv] = useState("");

  // Docs state
  const [docFiles, setDocFiles] = useState<WorkspaceDriveFile[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocContent | null>(null);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocBody, setNewDocBody] = useState("");
  const [appendDocInput, setAppendDocInput] = useState("");

  // Slides & Forms state
  const [slideFiles, setSlideFiles] = useState<WorkspaceDriveFile[]>([]);
  const [selectedSlide, setSelectedSlide] = useState<GooglePresentationSummary | null>(null);
  const [newSlideTitle, setNewSlideTitle] = useState("");
  const [formFiles, setFormFiles] = useState<WorkspaceDriveFile[]>([]);
  const [selectedForm, setSelectedForm] = useState<GoogleFormSummary | null>(null);
  const [newFormTitle, setNewFormTitle] = useState("");

  useEffect(() => {
    const unsubAuth = initWorkspaceAuth(
      (signedUser, accessTok) => {
        setWsUser(signedUser);
        setToken(accessTok);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setWsUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    const unsubMem = subscribeWorkspaceAuth((memTok, memUser) => {
      if (memTok) {
        setToken(memTok);
        setWsUser(memUser);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      } else {
        setToken(null);
        setNeedsAuth(true);
      }
    });
    return () => {
      unsubAuth();
      unsubMem();
    };
  }, []);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof WorkspaceApiError && err.isUnauthorized) {
      clearWorkspaceAccessToken();
      setNeedsAuth(true);
      setAuthNotice("Your Google Workspace session expired or needs permission. Please sign in again.");
      return;
    }
    setErrorMsg(err instanceof Error ? err.message : "Google Workspace request failed.");
  }, []);

  const loadTabData = useCallback(
    async (targetTab: WorkspaceTabId, activeToken: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (targetTab === "gmail") {
          const list = await listGmailMessages(activeToken, gmailQuery, 12);
          setEmails(list);
        } else if (targetTab === "calendar") {
          const evs = await listCalendarEvents(activeToken, 20);
          setEvents(evs);
        } else if (targetTab === "tasks") {
          const lists = await listTaskLists(activeToken);
          setTaskLists(lists);
          const listId = lists.some((l) => l.id === selectedTaskListId)
            ? selectedTaskListId
            : lists[0]?.id || "@default";
          setSelectedTaskListId(listId);
          const items = await listTasks(activeToken, listId);
          setTasks(items);
        } else if (targetTab === "contacts") {
          const list = await listGoogleContacts(activeToken, contactSearch);
          setContacts(list);
        } else if (targetTab === "sheets") {
          const files = await listDriveFilesByType(
            activeToken,
            "application/vnd.google-apps.spreadsheet",
            "",
            20
          );
          setSheetFiles(files);
        } else if (targetTab === "docs") {
          const files = await listDriveFilesByType(
            activeToken,
            "application/vnd.google-apps.document",
            "",
            20
          );
          setDocFiles(files);
        } else if (targetTab === "slides_forms") {
          const [slides, forms] = await Promise.all([
            listDriveFilesByType(
              activeToken,
              "application/vnd.google-apps.presentation",
              "",
              15
            ),
            listDriveFilesByType(activeToken, "application/vnd.google-apps.form", "", 15),
          ]);
          setSlideFiles(slides);
          setFormFiles(forms);
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoading(false);
      }
    },
    [contactSearch, gmailQuery, handleApiError, selectedTaskListId]
  );

  useEffect(() => {
    if (token && !needsAuth) {
      void loadTabData(activeTab, token);
    }
  }, [activeTab, token, needsAuth, loadTabData]);

  const handleWorkspaceLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setErrorMsg(null);
    try {
      const result = await googleWorkspaceSignIn();
      if (result) {
        setToken(result.accessToken);
        setWsUser(result.user);
        setNeedsAuth(false);
        const idToken = await result.user.getIdToken();
        await fetch("/api/auth/google", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        }).catch(() => {});
        await refreshSession();
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setAuthNotice("Sign-in popup was closed. Click 'Sign in with Google' to retry.");
      } else {
        setAuthNotice(
          err instanceof Error
            ? err.message
            : "Sign-in was cancelled or blocked. Please allow pop-ups and try again."
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const runConfirmedMutation = async () => {
    if (!pendingConfirm) return;
    setMutating(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      handleApiError(err);
      setPendingConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  const openSheet = async (spreadsheetId: string) => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      setSelectedSheetMeta(meta);
      const firstTab = meta.sheetTitles[0] || "";
      setSelectedSheetTab(firstTab);
      if (firstTab) {
        const vals = await readSpreadsheetValues(token, spreadsheetId, firstTab);
        setSheetRows(vals);
      } else {
        setSheetRows([]);
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const switchSheetTab = async (tabName: string) => {
    if (!token || !selectedSheetMeta) return;
    setSelectedSheetTab(tabName);
    setLoading(true);
    try {
      const vals = await readSpreadsheetValues(token, selectedSheetMeta.spreadsheetId, tabName);
      setSheetRows(vals);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="mayra-card p-6 flex items-center justify-center gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--m-accent)" }} />
        <span>Checking Google Workspace session...</span>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FolderOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Google Workspace Hub (Live Client-Side OAuth)</span>
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
              Connect your Google account to read and manage real Gmail, Google Calendar, Google Meet,
              Google Tasks, Contacts, Google Sheets, Google Docs, Google Slides, Google Forms, and
              Drive files directly inside MAYRA AI. Every write, send, or delete action requires
              your explicit confirmation first.
            </p>
          </div>

          <button
            type="button"
            disabled={isLoggingIn}
            onClick={() => void handleWorkspaceLogin()}
            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white text-[#1f1f1f] hover:bg-neutral-100 border border-[#747775]/40 shadow-sm text-sm font-medium transition cursor-pointer disabled:opacity-60"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-4 h-4 shrink-0"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{isLoggingIn ? "Connecting..." : "Sign in with Google"}</span>
          </button>
        </div>

        {authNotice && (
          <div className="mayra-panel p-3 border border-amber-500/35 text-xs text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{authNotice}</span>
          </div>
        )}

        <div className="mayra-panel p-3 text-[11px] flex items-start gap-2" style={{ color: "var(--m-muted)" }}>
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--m-accent)" }} />
          <span>
            Note on Google Keep: Google Keep API requires an Enterprise Workspace domain with admin
            domain-wide delegation and is not permitted on consumer Gmail accounts. Use Google Tasks
            or Google Docs here for synced notes and checklists.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mayra-card p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold flex items-center gap-2">
            <FolderOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
            <span>Google Workspace Hub</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300">
              Connected
            </span>
          </div>
          <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
            Signed in as {wsUser?.email || "Google Account"} · Access token cached in memory only
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadTabData(activeTab, token)}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              disconnectAllGoogleServices();
              setNeedsAuth(true);
            }}
            className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 text-rose-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Disconnect All Google</span>
          </button>
        </div>
      </div>

      {emergencyStopped && (
        <div className="mayra-panel p-3 border border-rose-500/45 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Emergency Stop is active: Google Workspace tools and API requests are paused until resumed.</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {SERVICE_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStatusMsg(null);
                setActiveTab(t.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                active ? "mayra-accent-btn" : "mayra-panel"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="mayra-panel p-3 border border-rose-500/40 text-xs text-rose-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadTabData(activeTab, token)}
            className="mayra-card px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="mayra-panel p-3 border border-emerald-500/35 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Confirmation Modal */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="mayra-card w-full max-w-md p-5 space-y-4 border border-amber-500/45">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    pendingConfirm.destructive ? "text-rose-400" : "text-amber-400"
                  }`}
                />
                <div>
                  <h4 className="text-sm font-bold">{pendingConfirm.title}</h4>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--m-muted)" }}>
                    {pendingConfirm.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingConfirm(null)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setPendingConfirm(null)}
                className="mayra-panel px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void runConfirmedMutation()}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  pendingConfirm.destructive
                    ? "bg-rose-600 hover:bg-rose-500 text-white"
                    : "mayra-accent-btn"
                }`}
              >
                {mutating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{mutating ? "Applying..." : "Confirm"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="mayra-panel p-3 space-y-2 animate-pulse">
              <div className="h-3 bg-white/10 rounded w-2/3" />
              <div className="h-2.5 bg-white/5 rounded w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* GMAIL TAB */}
      {!loading && activeTab === "gmail" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={gmailQuery}
              onChange={(e) => setGmailQuery(e.target.value)}
              placeholder="Search Gmail (e.g. is:unread, from:boss, invoice)"
              className="mayra-input flex-1 min-w-[200px] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void loadTabData("gmail", token)}
              className="mayra-accent-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search Inbox</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 space-y-2 max-h-80 overflow-y-auto pr-1">
              {emails.length === 0 ? (
                <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                  No emails matched your filter.
                </div>
              ) : (
                emails.map((em) => (
                  <div
                    key={em.id}
                    className="mayra-panel p-3 flex items-start justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        setLoading(true);
                        try {
                          const body = await getGmailMessageBody(token, em.id);
                          setSelectedEmail({ meta: em, body });
                        } catch (err) {
                          handleApiError(err);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="font-bold truncate">
                        {em.unread ? "● " : ""}
                        {em.subject}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                        {em.from}
                      </div>
                      <div className="text-[11px] truncate opacity-75 mt-0.5">{em.snippet}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Move Email to Trash?",
                          description: `Move "${em.subject}" from ${em.from} to your Gmail Trash?`,
                          destructive: true,
                          onConfirm: async () => {
                            await trashGmailMessage(token, em.id);
                            setStatusMsg(`Moved "${em.subject}" to Gmail Trash.`);
                            if (selectedEmail?.meta.id === em.id) setSelectedEmail(null);
                            await loadTabData("gmail", token);
                          },
                        })
                      }
                      className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer"
                      title="Move to Trash"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-6 space-y-3">
              {selectedEmail && (
                <div className="mayra-panel p-3 space-y-1.5 text-xs max-h-44 overflow-y-auto">
                  <div className="font-bold">{selectedEmail.meta.subject}</div>
                  <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                    {selectedEmail.meta.from} · {selectedEmail.meta.date}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[11px] pt-1">
                    {selectedEmail.body}
                  </pre>
                </div>
              )}

              <div className="mayra-panel p-3 space-y-2">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                  <span>Compose Email</span>
                </div>
                <input
                  type="email"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="Recipient email (to@example.com)"
                  className="mayra-input w-full px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Subject"
                  className="mayra-input w-full px-3 py-1.5 text-xs"
                />
                <textarea
                  rows={3}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Message body..."
                  className="mayra-input w-full px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={!composeTo.trim() || !composeSubject.trim()}
                  onClick={() =>
                    setPendingConfirm({
                      title: "Send Email via Gmail?",
                      description: `Send email "${composeSubject}" to ${composeTo}?`,
                      onConfirm: async () => {
                        await sendGmailMessage(token, {
                          to: composeTo,
                          subject: composeSubject,
                          body: composeBody,
                        });
                        setStatusMsg(`Email sent to ${composeTo}.`);
                        setComposeTo("");
                        setComposeSubject("");
                        setComposeBody("");
                        await loadTabData("gmail", token);
                      },
                    })
                  }
                  className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Email</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CALENDAR & MEET TAB */}
      {!loading && activeTab === "calendar" && (
        <div className="space-y-4">
          <div className="mayra-panel p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <Video className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Instant Google Meet Space</span>
              {createdMeet?.meetingUri && (
                <a
                  href={createdMeet.meetingUri}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-300 underline flex items-center gap-1"
                >
                  <span>{createdMeet.meetingUri}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                setPendingConfirm({
                  title: "Create New Google Meet Space?",
                  description: "Create a new Google Meet conference space under your account?",
                  onConfirm: async () => {
                    const space = await createMeetSpace(token);
                    setCreatedMeet(space);
                    setStatusMsg(`Google Meet space created: ${space.meetingUri}`);
                  },
                })
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Create Meet Link</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 mayra-panel p-3 items-center">
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="New event title"
              className="mayra-input px-3 py-1.5 text-xs md:col-span-2"
            />
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <input
              type="time"
              value={eventStartTime}
              onChange={(e) => setEventStartTime(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <input
              type="time"
              value={eventEndTime}
              onChange={(e) => setEventEndTime(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={!eventTitle.trim()}
              onClick={() => {
                const startIso = `${eventDate}T${eventStartTime}:00`;
                const endIso = `${eventDate}T${eventEndTime}:00`;
                setPendingConfirm({
                  title: "Create Calendar Event?",
                  description: `Add "${eventTitle}" on ${eventDate} (${eventStartTime} - ${eventEndTime})${eventAddMeet ? " with Google Meet" : ""}?`,
                  onConfirm: async () => {
                    await createCalendarEvent(token, {
                      summary: eventTitle,
                      startIso,
                      endIso,
                      addMeet: eventAddMeet,
                    });
                    setStatusMsg(`Event "${eventTitle}" created on Google Calendar.`);
                    setEventTitle("");
                    await loadTabData("calendar", token);
                  },
                });
              }}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event</span>
            </button>
            <label className="flex items-center gap-1.5 text-[11px] md:col-span-6 cursor-pointer">
              <input
                type="checkbox"
                checked={eventAddMeet}
                onChange={(e) => setEventAddMeet(e.target.checked)}
              />
              <span>Attach Google Meet link to new event</span>
            </label>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {events.length === 0 ? (
              <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                No upcoming calendar events found.
              </div>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="mayra-panel p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{ev.summary}</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                      {new Date(ev.start).toLocaleString()}
                      {ev.location ? ` · ${ev.location}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ev.hangoutLink && (
                      <a
                        href={ev.hangoutLink}
                        target="_blank"
                        rel="noreferrer"
                        className="mayra-card px-2 py-1 text-[10px] font-semibold text-sky-300"
                      >
                        Join Meet
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Delete Calendar Event?",
                          description: `Permanently delete event "${ev.summary}" from your primary Google Calendar?`,
                          destructive: true,
                          onConfirm: async () => {
                            await deleteCalendarEvent(token, ev.id);
                            setStatusMsg(`Deleted calendar event "${ev.summary}".`);
                            await loadTabData("calendar", token);
                          },
                        })
                      }
                      className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TASKS TAB */}
      {!loading && activeTab === "tasks" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTaskListId}
              onChange={async (e) => {
                const nextId = e.target.value;
                setSelectedTaskListId(nextId);
                setLoading(true);
                try {
                  setTasks(await listTasks(token, nextId));
                } catch (err) {
                  handleApiError(err);
                } finally {
                  setLoading(false);
                }
              }}
              className="mayra-input px-3 py-1.5 text-xs"
            >
              {taskLists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="New Google Task title"
              className="mayra-input flex-1 min-w-[180px] px-3 py-1.5 text-xs"
            />
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="mayra-input px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={!newTaskTitle.trim()}
              onClick={() =>
                setPendingConfirm({
                  title: "Create Google Task?",
                  description: `Add task "${newTaskTitle}" to your Google Tasks list?`,
                  onConfirm: async () => {
                    await createTask(token, selectedTaskListId, {
                      title: newTaskTitle,
                      dueDate: newTaskDue || undefined,
                    });
                    setStatusMsg(`Added task "${newTaskTitle}".`);
                    setNewTaskTitle("");
                    setNewTaskDue("");
                    await loadTabData("tasks", token);
                  },
                })
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {tasks.length === 0 ? (
              <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                No tasks in this list yet.
              </div>
            ) : (
              tasks.map((task) => (
                <div key={task.id} className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const nextDone = task.status !== "completed";
                      setPendingConfirm({
                        title: nextDone ? "Mark Task Completed?" : "Reopen Task?",
                        description: `Update "${task.title}" as ${nextDone ? "completed" : "pending"} in Google Tasks?`,
                        onConfirm: async () => {
                          await toggleTaskCompleted(token, selectedTaskListId, task.id, nextDone);
                          await loadTabData("tasks", token);
                        },
                      });
                    }}
                    className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <CheckSquare
                      className={`w-4 h-4 shrink-0 ${
                        task.status === "completed" ? "text-emerald-400" : "opacity-60"
                      }`}
                    />
                    <span className={task.status === "completed" ? "line-through opacity-60" : ""}>
                      {task.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingConfirm({
                        title: "Delete Google Task?",
                        description: `Permanently delete task "${task.title}"?`,
                        destructive: true,
                        onConfirm: async () => {
                          await deleteTask(token, selectedTaskListId, task.id);
                          setStatusMsg(`Deleted task "${task.title}".`);
                          await loadTabData("tasks", token);
                        },
                      })
                    }
                    className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CONTACTS TAB */}
      {!loading && activeTab === "contacts" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search Google Contacts by name, email, or phone"
              className="mayra-input flex-1 min-w-[200px] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void loadTabData("contacts", token)}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 mayra-panel p-3">
            <input
              type="text"
              value={newContactFirst}
              onChange={(e) => setNewContactFirst(e.target.value)}
              placeholder="Full name"
              className="mayra-input px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              value={newContactEmail}
              onChange={(e) => setNewContactEmail(e.target.value)}
              placeholder="Email"
              className="mayra-input px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newContactPhone}
              onChange={(e) => setNewContactPhone(e.target.value)}
              placeholder="Phone"
              className="mayra-input px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={!newContactFirst.trim()}
              onClick={() =>
                setPendingConfirm({
                  title: "Create Google Contact?",
                  description: `Add "${newContactFirst}" (${newContactEmail || newContactPhone || "no email/phone"}) to your Google Contacts?`,
                  onConfirm: async () => {
                    await createGoogleContact(token, {
                      givenName: newContactFirst,
                      email: newContactEmail,
                      phone: newContactPhone,
                    });
                    setStatusMsg(`Added contact "${newContactFirst}".`);
                    setNewContactFirst("");
                    setNewContactEmail("");
                    setNewContactPhone("");
                    await loadTabData("contacts", token);
                  },
                })
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Contact</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
            {contacts.length === 0 ? (
              <div className="mayra-panel p-4 text-xs text-center sm:col-span-2" style={{ color: "var(--m-muted)" }}>
                No Google Contacts found.
              </div>
            ) : (
              contacts.map((c) => (
                <div key={c.resourceName || c.name} className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{c.name}</div>
                    <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                      {[c.email, c.phone].filter(Boolean).join(" · ") || "No contact info"}
                    </div>
                  </div>
                  {c.resourceName && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Delete Google Contact?",
                          description: `Permanently delete "${c.name}" from your Google Contacts?`,
                          destructive: true,
                          onConfirm: async () => {
                            await deleteGoogleContact(token, c.resourceName);
                            setStatusMsg(`Deleted contact "${c.name}".`);
                            await loadTabData("contacts", token);
                          },
                        })
                      }
                      className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SHEETS TAB */}
      {!loading && activeTab === "sheets" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 mayra-panel p-3">
            <input
              type="text"
              value={newSheetTitle}
              onChange={(e) => setNewSheetTitle(e.target.value)}
              placeholder="New Google Sheet title"
              className="mayra-input flex-1 min-w-[180px] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={!newSheetTitle.trim()}
              onClick={() =>
                setPendingConfirm({
                  title: "Create New Google Sheet?",
                  description: `Create spreadsheet "${newSheetTitle}" in your Google Drive?`,
                  onConfirm: async () => {
                    const created = await createSpreadsheet(token, newSheetTitle);
                    setStatusMsg(`Created spreadsheet "${newSheetTitle}".`);
                    setNewSheetTitle("");
                    await loadTabData("sheets", token);
                    await openSheet(created.spreadsheetId);
                  },
                })
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Sheet</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 space-y-2 max-h-72 overflow-y-auto">
              {sheetFiles.length === 0 ? (
                <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                  No Google Sheets found in Drive.
                </div>
              ) : (
                sheetFiles.map((f) => (
                  <div key={f.id} className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => void openSheet(f.id)}
                      className="text-left min-w-0 flex-1 font-semibold truncate cursor-pointer"
                    >
                      {f.name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Move Spreadsheet to Trash?",
                          description: `Move Google Sheet "${f.name}" to Google Drive Trash?`,
                          destructive: true,
                          onConfirm: async () => {
                            await trashDriveFile(token, f.id);
                            if (selectedSheetMeta?.spreadsheetId === f.id) setSelectedSheetMeta(null);
                            await loadTabData("sheets", token);
                          },
                        })
                      }
                      className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-8 mayra-panel p-3 space-y-2.5">
              {!selectedSheetMeta ? (
                <div className="text-xs text-center py-8" style={{ color: "var(--m-muted)" }}>
                  Select a spreadsheet on the left to inspect its tabs and cells.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold">{selectedSheetMeta.title}</div>
                    <div className="flex flex-wrap gap-1">
                      {selectedSheetMeta.sheetTitles.map((tabName) => (
                        <button
                          key={tabName}
                          type="button"
                          onClick={() => void switchSheetTab(tabName)}
                          className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                            selectedSheetTab === tabName ? "mayra-accent-btn" : "mayra-card"
                          }`}
                        >
                          {tabName}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={appendRowCsv}
                      onChange={(e) => setAppendRowCsv(e.target.value)}
                      placeholder="Append row (comma-separated, e.g. Task 1, Done, 2026)"
                      className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!appendRowCsv.trim() || !selectedSheetTab}
                      onClick={() => {
                        const vals = appendRowCsv.split(",").map((s) => s.trim());
                        setPendingConfirm({
                          title: "Append Row to Sheet?",
                          description: `Append [${vals.join(", ")}] to "${selectedSheetMeta.title}" (${selectedSheetTab})?`,
                          onConfirm: async () => {
                            await appendSpreadsheetRow(
                              token,
                              selectedSheetMeta.spreadsheetId,
                              selectedSheetTab,
                              vals
                            );
                            setAppendRowCsv("");
                            setStatusMsg("Row appended to spreadsheet.");
                            await switchSheetTab(selectedSheetTab);
                          },
                        });
                      }}
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Append Row
                    </button>
                  </div>

                  <div className="overflow-auto max-h-52 border border-white/10 rounded">
                    {sheetRows.length === 0 ? (
                      <div className="p-3 text-xs" style={{ color: "var(--m-muted)" }}>
                        This sheet tab is empty.
                      </div>
                    ) : (
                      <table className="w-full text-[11px] border-collapse">
                        <tbody>
                          {sheetRows.slice(0, 25).map((row, ri) => (
                            <tr key={ri} className="border-b border-white/10">
                              {row.map((cell, ci) => (
                                <td key={ci} className="px-2 py-1 border-r border-white/10">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DOCS TAB */}
      {!loading && activeTab === "docs" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mayra-panel p-3">
            <input
              type="text"
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
              placeholder="New Google Doc title"
              className="mayra-input px-3 py-1.5 text-xs md:col-span-2"
            />
            <input
              type="text"
              value={newDocBody}
              onChange={(e) => setNewDocBody(e.target.value)}
              placeholder="Initial paragraph (optional)"
              className="mayra-input px-3 py-1.5 text-xs md:col-span-2"
            />
            <button
              type="button"
              disabled={!newDocTitle.trim()}
              onClick={() =>
                setPendingConfirm({
                  title: "Create Google Doc?",
                  description: `Create new Google Doc "${newDocTitle}" in your Google Drive?`,
                  onConfirm: async () => {
                    const created = await createGoogleDoc(token, newDocTitle, newDocBody);
                    setStatusMsg(`Created Google Doc "${created.title}".`);
                    setNewDocTitle("");
                    setNewDocBody("");
                    await loadTabData("docs", token);
                    setSelectedDoc(await getGoogleDoc(token, created.documentId));
                  },
                })
              }
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Doc</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 space-y-2 max-h-72 overflow-y-auto">
              {docFiles.length === 0 ? (
                <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                  No Google Docs found in Drive.
                </div>
              ) : (
                docFiles.map((f) => (
                  <div key={f.id} className="mayra-panel p-2.5 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        setLoading(true);
                        try {
                          setSelectedDoc(await getGoogleDoc(token, f.id));
                        } catch (err) {
                          handleApiError(err);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="text-left min-w-0 flex-1 font-semibold truncate cursor-pointer"
                    >
                      {f.name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          title: "Move Document to Trash?",
                          description: `Move Google Doc "${f.name}" to Google Drive Trash?`,
                          destructive: true,
                          onConfirm: async () => {
                            await trashDriveFile(token, f.id);
                            if (selectedDoc?.documentId === f.id) setSelectedDoc(null);
                            await loadTabData("docs", token);
                          },
                        })
                      }
                      className="p-1 opacity-70 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-8 mayra-panel p-3 space-y-2.5">
              {!selectedDoc ? (
                <div className="text-xs text-center py-8" style={{ color: "var(--m-muted)" }}>
                  Select a Google Doc on the left to read or append text.
                </div>
              ) : (
                <>
                  <div className="text-xs font-bold">{selectedDoc.title}</div>
                  <pre className="mayra-card p-3 text-xs whitespace-pre-wrap font-sans max-h-44 overflow-y-auto">
                    {selectedDoc.text || "(Empty document)"}
                  </pre>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={appendDocInput}
                      onChange={(e) => setAppendDocInput(e.target.value)}
                      placeholder="Append text to the end of this document..."
                      className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!appendDocInput.trim()}
                      onClick={() =>
                        setPendingConfirm({
                          title: "Append Text to Google Doc?",
                          description: `Append new text to "${selectedDoc.title}"?`,
                          onConfirm: async () => {
                            await appendGoogleDocText(token, selectedDoc.documentId, appendDocInput);
                            setAppendDocInput("");
                            setStatusMsg("Appended text to Google Doc.");
                            setSelectedDoc(await getGoogleDoc(token, selectedDoc.documentId));
                          },
                        })
                      }
                      className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Append
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SLIDES & FORMS TAB */}
      {!loading && activeTab === "slides_forms" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Slides */}
          <div className="mayra-panel p-3 space-y-3">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Presentation className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Google Slides</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSlideTitle}
                onChange={(e) => setNewSlideTitle(e.target.value)}
                placeholder="New presentation title"
                className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={!newSlideTitle.trim()}
                onClick={() =>
                  setPendingConfirm({
                    title: "Create Google Slides Presentation?",
                    description: `Create presentation "${newSlideTitle}" in your Google Drive?`,
                    onConfirm: async () => {
                      const created = await createGooglePresentation(token, newSlideTitle);
                      setNewSlideTitle("");
                      setStatusMsg(`Created presentation "${created.title}".`);
                      await loadTabData("slides_forms", token);
                    },
                  })
                }
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Create
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {slideFiles.length === 0 ? (
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  No presentations found.
                </div>
              ) : (
                slideFiles.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={async () => {
                      setLoading(true);
                      try {
                        setSelectedSlide(await getGooglePresentation(token, s.id));
                      } catch (err) {
                        handleApiError(err);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="mayra-card w-full p-2 text-left text-xs truncate cursor-pointer"
                  >
                    {s.name}
                  </button>
                ))
              )}
            </div>
            {selectedSlide && (
              <div className="mayra-card p-2.5 space-y-1 text-[11px] max-h-36 overflow-y-auto">
                <div className="font-bold">{selectedSlide.title} ({selectedSlide.slides.length} slides)</div>
                {selectedSlide.slides.map((sl) => (
                  <div key={sl.objectId} style={{ color: "var(--m-muted)" }}>
                    Slide {sl.index}: {sl.text || "(No text)"}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Forms */}
          <div className="mayra-panel p-3 space-y-3">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Google Forms</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFormTitle}
                onChange={(e) => setNewFormTitle(e.target.value)}
                placeholder="New Google Form title"
                className="mayra-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={!newFormTitle.trim()}
                onClick={() =>
                  setPendingConfirm({
                    title: "Create Google Form?",
                    description: `Create Google Form "${newFormTitle}" in your Google Drive?`,
                    onConfirm: async () => {
                      await createGoogleForm(token, newFormTitle);
                      setNewFormTitle("");
                      setStatusMsg(`Created Google Form "${newFormTitle}".`);
                      await loadTabData("slides_forms", token);
                    },
                  })
                }
                className="mayra-accent-btn px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Create
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {formFiles.length === 0 ? (
                <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  No Google Forms found.
                </div>
              ) : (
                formFiles.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={async () => {
                      setLoading(true);
                      try {
                        setSelectedForm(await getGoogleFormWithResponses(token, f.id));
                      } catch (err) {
                        handleApiError(err);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="mayra-card w-full p-2 text-left text-xs truncate cursor-pointer"
                  >
                    {f.name}
                  </button>
                ))
              )}
            </div>
            {selectedForm && (
              <div className="mayra-card p-2.5 space-y-1 text-[11px] max-h-36 overflow-y-auto">
                <div className="font-bold">
                  {selectedForm.title} · {selectedForm.questions.length} question(s) · {selectedForm.responsesCount} response(s)
                </div>
                {selectedForm.recentResponses.map((r) => (
                  <div key={r.responseId} style={{ color: "var(--m-muted)" }}>
                    • {r.answersText}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
