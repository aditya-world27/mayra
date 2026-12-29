import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Reply,
  Search,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  GmailMessageDetail,
  GmailMessageSummary,
  getGmailMessageDetail,
  listGmailMessages,
  logWorkspaceActivity,
  markGmailReadState,
  sendGmailMessage,
  trashGmailMessage,
} from "../../lib/workspaceApi";
import {
  GoogleServiceShell,
  PendingWorkspaceMutation,
  useGoogleServiceConnection,
} from "./GoogleServiceShell";
import { gmailPlugin } from "../../plugins/manifests/gmailPlugin";
import { getPluginSettings } from "../../plugins/store";

interface GmailPageProps {
  onAskMayra: (prompt: string) => void;
  onRunAiText: (prompt: string) => Promise<string>;
}

export const GmailPage: React.FC<GmailPageProps> = ({ onAskMayra, onRunAiText }) => {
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
  } = useGoogleServiceConnection("gmail");

  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [emails, setEmails] = useState<GmailMessageSummary[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<GmailMessageDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState<"summary" | "draft" | null>(null);

  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>(undefined);
  const [replyMessageId, setReplyMessageId] = useState<string | undefined>(undefined);

  const [pendingConfirm, setPendingConfirm] = useState<PendingWorkspaceMutation | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadInbox = useCallback(async () => {
    if (!token || !hasRequiredScope || emergencyStopped) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const pluginCfg = getPluginSettings(gmailPlugin);
      const maxEmails = Math.max(5, Math.min(50, Number(pluginCfg.maxEmails) || 20));
      const effectiveQuery = [unreadOnly ? "is:unread" : "", query.trim()]
        .filter(Boolean)
        .join(" ");
      const items = await listGmailMessages(token, effectiveQuery, maxEmails);
      setEmails(items);
    } catch (err) {
      setErrorMsg(parseError(err).message);
    } finally {
      setLoading(false);
    }
  }, [token, hasRequiredScope, emergencyStopped, unreadOnly, query, parseError]);

  useEffect(() => {
    if (token && hasRequiredScope && !emergencyStopped) {
      void loadInbox();
    }
  }, [token, hasRequiredScope, emergencyStopped, loadInbox]);

  const openEmail = async (em: GmailMessageSummary) => {
    if (!token) return;
    setDetailLoading(true);
    setAiSummary(null);
    setErrorMsg(null);
    try {
      const detail = await getGmailMessageDetail(token, em.id);
      setSelectedEmail(detail);
    } catch (err) {
      setErrorMsg(parseError(err).message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAiSummarize = async () => {
    if (!selectedEmail) return;
    setAiBusy("summary");
    setErrorMsg(null);
    try {
      const summary = await onRunAiText(
        `Summarize this email concisely in 3-4 clear bullet points (sender intent, key facts, and any action items):\n\nFrom: ${selectedEmail.from}\nSubject: ${selectedEmail.subject}\nDate: ${selectedEmail.date}\n\n${selectedEmail.body.slice(0, 6000)}`
      );
      setAiSummary(summary);
      logWorkspaceActivity(
        "Gmail · AI Email Summary",
        `Summarized "${selectedEmail.subject.slice(0, 50)}"`,
        "ok",
        "g_gmail"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI summary failed.");
    } finally {
      setAiBusy(null);
    }
  };

  const handleAiDraftReply = async () => {
    if (!selectedEmail) return;
    setAiBusy("draft");
    setErrorMsg(null);
    try {
      const pluginCfg = getPluginSettings(gmailPlugin);
      const tone = String(pluginCfg.replyTone || "warm_professional").replace(/_/g, " ");
      const sig = String(pluginCfg.defaultSignature || "").trim();
      const draft = await onRunAiText(
        `Write a ${tone} email reply body only (no subject line) responding to this email. Keep placeholders minimal if needed:\n\nFrom: ${selectedEmail.from}\nSubject: ${selectedEmail.subject}\n\n${selectedEmail.body.slice(0, 5000)}`
      );
      setComposeTo(selectedEmail.replyTo || selectedEmail.from);
      setComposeSubject(
        selectedEmail.subject.toLowerCase().startsWith("re:")
          ? selectedEmail.subject
          : `Re: ${selectedEmail.subject}`
      );
      setComposeBody(sig && !draft.includes(sig) ? `${draft.trim()}\n\n${sig}` : draft.trim());
      setReplyThreadId(selectedEmail.threadId);
      setReplyMessageId(selectedEmail.messageIdHeader || undefined);
      setStatusMsg("AI drafted a reply in the Compose box below. Review before sending.");
      logWorkspaceActivity(
        "Gmail · AI Drafted Reply",
        `Prepared reply draft for "${selectedEmail.subject.slice(0, 50)}"`,
        "ok",
        "g_gmail"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI draft generation failed.");
    } finally {
      setAiBusy(null);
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
      serviceId="gmail"
      title="Gmail"
      subtitle="Search inbox, read threads, generate AI summaries/replies & send with confirmation"
      icon={Mail}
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
      onRefresh={() => void loadInbox()}
      onDisconnectAll={disconnectAll}
      onAskMayra={() =>
        onAskMayra(
          selectedEmail
            ? `Help me with this Gmail message:\nFrom: ${selectedEmail.from}\nSubject: ${selectedEmail.subject}\nSnippet: ${selectedEmail.snippet}`
            : `Help me organize my Gmail inbox (${emails.length} recent emails currently loaded).`
        )
      }
      onCancelConfirm={() => setPendingConfirm(null)}
      onRunConfirm={() => void runConfirm()}
      connectBenefits="Connect Gmail with incremental OAuth permissions to search your inbox, read emails, generate MAYRA AI summaries and reply drafts, and send or trash messages with confirmation."
    >
      <div className="space-y-4">
        {/* Search + Filter */}
        <div className="mayra-card p-3 flex flex-wrap items-center gap-2">
          <div className="mayra-input flex-1 min-w-[200px] px-3 py-1.5 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-muted)" }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void loadInbox();
              }}
              placeholder="Search Gmail (e.g. from:alex, subject:invoice, has:attachment)"
              className="bg-transparent text-xs w-full focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold cursor-pointer border rounded-lg ${
              unreadOnly ? "mayra-accent-btn" : "mayra-panel"
            }`}
          >
            {unreadOnly ? "Unread Only ✓" : "All Mail"}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadInbox()}
            className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Inbox List */}
          <div className="lg:col-span-5 mayra-card p-3 space-y-2 max-h-[540px] overflow-y-auto">
            <div className="text-xs font-bold px-1 flex items-center justify-between">
              <span style={{ color: "var(--m-accent)" }}>Inbox ({emails.length})</span>
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            </div>

            {loading && emails.length === 0 ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="mayra-panel p-3 space-y-2 animate-pulse">
                    <div className="h-3 bg-white/10 rounded w-3/4" />
                    <div className="h-2.5 bg-white/5 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : emails.length === 0 ? (
              <div className="mayra-panel p-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                No emails matched this filter.
              </div>
            ) : (
              emails.map((em) => {
                const active = selectedEmail?.id === em.id;
                return (
                  <div
                    key={em.id}
                    className={`mayra-panel p-3 flex items-start justify-between gap-2 text-xs border transition ${
                      active ? "border-[var(--m-accent)]" : "border-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void openEmail(em)}
                      className="text-left min-w-0 flex-1 cursor-pointer space-y-0.5"
                    >
                      <div className="font-bold truncate flex items-center gap-1.5">
                        {em.unread && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: "var(--m-accent)" }}
                          />
                        )}
                        <span className="truncate">{em.subject}</span>
                      </div>
                      <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                        {em.from}
                      </div>
                      <div className="text-[11px] truncate opacity-75">{em.snippet}</div>
                    </button>
                    {token && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: "Move Email to Trash?",
                            description: `Move "${em.subject}" from ${em.from} to Gmail Trash?`,
                            destructive: true,
                            confirmLabel: "Move to Trash",
                            onConfirm: async () => {
                              await trashGmailMessage(token, em.id);
                              setStatusMsg(`Moved "${em.subject}" to Gmail Trash.`);
                              if (selectedEmail?.id === em.id) setSelectedEmail(null);
                              await loadInbox();
                            },
                          })
                        }
                        className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer shrink-0"
                        title="Move to Trash"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Reader + AI Tools + Compose */}
          <div className="lg:col-span-7 space-y-4">
            <div className="mayra-card p-4 space-y-3">
              {detailLoading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--m-accent)" }} />
                  <span>Loading full message...</span>
                </div>
              ) : selectedEmail ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--m-border)" }}>
                    <div className="min-w-0 space-y-0.5">
                      <h3 className="text-sm font-bold break-words">{selectedEmail.subject}</h3>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        From: {selectedEmail.from}
                      </div>
                      {selectedEmail.date && (
                        <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                          {selectedEmail.date}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={aiBusy !== null}
                        onClick={() => void handleAiSummarize()}
                        className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        {aiBusy === "summary" ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>AI Summary</span>
                      </button>
                      <button
                        type="button"
                        disabled={aiBusy !== null}
                        onClick={() => void handleAiDraftReply()}
                        className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--m-accent)" }}
                      >
                        {aiBusy === "draft" ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Reply className="w-3 h-3" />
                        )}
                        <span>AI Draft Reply</span>
                      </button>
                      {token && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextUnread = !selectedEmail.unread;
                            setPendingConfirm({
                              title: nextUnread ? "Mark as Unread?" : "Mark as Read?",
                              description: `Update read status of "${selectedEmail.subject}"?`,
                              onConfirm: async () => {
                                await markGmailReadState(token, selectedEmail.id, nextUnread);
                                setSelectedEmail((prev) =>
                                  prev ? { ...prev, unread: nextUnread } : prev
                                );
                                await loadInbox();
                              },
                            });
                          }}
                          className="mayra-panel px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {selectedEmail.unread ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{selectedEmail.unread ? "Mark Read" : "Mark Unread"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {aiSummary && (
                    <div className="mayra-panel p-3 border border-sky-500/35 space-y-1">
                      <div className="text-[11px] font-bold flex items-center gap-1.5 text-sky-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>MAYRA AI Summary</span>
                      </div>
                      <div className="text-xs whitespace-pre-wrap leading-relaxed">{aiSummary}</div>
                    </div>
                  )}

                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed max-h-60 overflow-y-auto pr-1">
                    {selectedEmail.body}
                  </pre>
                </>
              ) : (
                <div className="py-6 text-xs text-center" style={{ color: "var(--m-muted)" }}>
                  Select any email on the left to read its content, generate an AI Summary, or draft an AI Reply.
                </div>
              )}
            </div>

            {/* Compose / Send Email */}
            <div className="mayra-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                  <span>{replyThreadId ? "Reply in Thread" : "Compose New Email"}</span>
                </div>
                {replyThreadId && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyThreadId(undefined);
                      setReplyMessageId(undefined);
                      setComposeTo("");
                      setComposeSubject("");
                      setComposeBody("");
                    }}
                    className="text-[11px] underline cursor-pointer"
                    style={{ color: "var(--m-muted)" }}
                  >
                    Switch to New Email
                  </button>
                )}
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
                rows={4}
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                placeholder="Write your email or click 'AI Draft Reply' on an open message..."
                className="mayra-input w-full px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={!token || !composeTo.trim() || !composeSubject.trim()}
                onClick={() =>
                  token &&
                  setPendingConfirm({
                    title: "Confirm Send Email",
                    description: `Send email via Gmail from ${wsUser?.email || "your account"}?`,
                    previewText: `To: ${composeTo.trim()}\nSubject: ${composeSubject.trim()}\n\n${composeBody.slice(0, 300)}${composeBody.length > 300 ? "..." : ""}`,
                    confirmLabel: "Send Email",
                    onConfirm: async () => {
                      await sendGmailMessage(token, {
                        to: composeTo,
                        subject: composeSubject,
                        body: composeBody,
                        threadId: replyThreadId,
                        inReplyTo: replyMessageId,
                      });
                      setStatusMsg(`Email sent to ${composeTo.trim()}.`);
                      setComposeTo("");
                      setComposeSubject("");
                      setComposeBody("");
                      setReplyThreadId(undefined);
                      setReplyMessageId(undefined);
                      await loadInbox();
                    },
                  })
                }
                className="mayra-accent-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Review &amp; Send Email</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </GoogleServiceShell>
  );
};
