import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  clearMayraIssues,
  formatMayraIssuesReport,
  getMayraIssues,
  logMayraIssue,
  markMayraIssueStatus,
  MayraIssueEntry,
  subscribeMayraIssues,
} from "../lib/mayraIssuesLog";

export const MayraIssuesPanel: React.FC = () => {
  const [issues, setIssues] = useState<MayraIssueEntry[]>(() => getMayraIssues());
  const [copied, setCopied] = useState(false);

  useEffect(() => subscribeMayraIssues(setIssues), []);

  const openCount = issues.filter((i) => i.status === "open" || i.status === "retried" || i.status === "blocked").length;

  const handleCopyReport = async () => {
    const report = formatMayraIssuesReport(issues);
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = report;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } finally {
        ta.remove();
      }
    }
  };

  const handleForceTestError = () => {
    logMayraIssue({
      command: "Test command password=mySuperSecret123 token=sk-test1234567890123456789012",
      step: "test_redaction_check",
      error: "Forced test error: API key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz12345 and Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abcDEF123456 failed",
      status: "open",
      source: "MayraIssuesPanel",
    });
  };

  return (
    <div className="space-y-4">
      <section className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
              <Bug className="w-4 h-4 text-rose-400" />
              <span>MAYRA Issues ({issues.length})</span>
            </h2>
            <p className="text-xs flex items-center gap-1.5" style={{ color: "var(--m-muted)" }}>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Auto-logs failed tasks &amp; tool errors with passwords, API keys, tokens, and card numbers automatically redacted.
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleForceTestError}
              className="mayra-panel px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              Force Test Error
            </button>
            <button
              type="button"
              onClick={() => void handleCopyReport()}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied Report" : "Copy report"}</span>
            </button>
            {issues.length > 0 && (
              <button
                type="button"
                onClick={() => clearMayraIssues()}
                className="mayra-panel px-3 py-1.5 text-xs font-medium text-rose-400 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t" style={{ borderColor: "var(--m-border)" }}>
          <div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Total Logged</div>
            <div className="text-sm font-bold tabular-nums" style={{ color: "var(--m-text)" }}>{issues.length}</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Open / Blocked</div>
            <div className="text-sm font-bold tabular-nums text-rose-400">{openCount}</div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Resolved</div>
            <div className="text-sm font-bold tabular-nums text-emerald-400">
              {issues.filter((i) => i.status === "resolved").length}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>Secret Filter</div>
            <div className="text-sm font-bold text-emerald-400">Active</div>
          </div>
        </div>
      </section>

      <section className="mayra-card p-5 space-y-3">
        {issues.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
            <div className="text-xs font-semibold" style={{ color: "var(--m-text)" }}>
              No issues logged yet.
            </div>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Any failed desktop action, tool error, or blocked duplicate step will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b text-[11px]" style={{ borderColor: "var(--m-border)", color: "var(--m-muted)" }}>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Time</th>
                  <th className="py-2 pr-3 font-semibold">Command</th>
                  <th className="py-2 pr-3 font-semibold whitespace-nowrap">Step</th>
                  <th className="py-2 pr-3 font-semibold">Error</th>
                  <th className="py-2 pr-3 font-semibold">Likely Cause</th>
                  <th className="py-2 font-semibold whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--m-border)" }}>
                {issues.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap text-[11px]" style={{ color: "var(--m-muted)" }}>
                      {new Date(item.time).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 pr-3 max-w-[200px] break-words" style={{ color: "var(--m-text)" }}>
                      {item.command}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px]" style={{ color: "var(--m-accent)" }}>
                      {item.step}
                    </td>
                    <td className="py-2.5 pr-3 max-w-[260px] break-words text-rose-300">
                      <span className="inline-flex items-start gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                        <span>{item.error}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[210px] break-words text-[11px]" style={{ color: "var(--m-muted)" }}>
                      {item.likelyCause}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`text-[11px] font-semibold uppercase ${
                            item.status === "resolved"
                              ? "text-emerald-400"
                              : item.status === "blocked"
                                ? "text-amber-400"
                                : "text-rose-400"
                          }`}
                        >
                          {item.status}
                        </span>
                        {item.status !== "resolved" && (
                          <button
                            type="button"
                            onClick={() => markMayraIssueStatus(item.id, "resolved")}
                            className="text-[10px] underline text-left cursor-pointer"
                            style={{ color: "var(--m-muted)" }}
                          >
                            Mark resolved
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
