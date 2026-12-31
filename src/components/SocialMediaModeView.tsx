import React, { useState } from "react";
import { CheckSquare, Copy, MessageSquare, Radio, ShieldCheck, Sparkles } from "lucide-react";
import {
  STREAMING_CHECKLIST,
  analyzePastedComments,
  generateContentIdea,
  type CommentAnalysis,
  type ContentDraft,
} from "../lib/socialMediaPlanner";

export const SocialMediaModeView: React.FC = () => {
  const [niche, setNiche] = useState("Kali Linux & AI");
  const [platform, setPlatform] = useState<ContentDraft["platform"]>("YouTube");
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState<ContentDraft | null>(null);
  const [commentsRaw, setCommentsRaw] = useState("");
  const [analyses, setAnalyses] = useState<CommentAnalysis[]>([]);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const out = generateContentIdea(niche, platform, topic || "Top 5 Linux Commands");
    setDraft(out);
    setToast("Draft generated locally (no auto-posting).");
  };

  const handleCopy = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setToast("Copied to clipboard — review before posting publicly.");
  };

  const handleAnalyzeComments = () => {
    const out = analyzePastedComments(commentsRaw);
    setAnalyses(out);
    setToast(`Analyzed ${out.length} pasted comment(s).`);
  };

  return (
    <div className="space-y-4">
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <Sparkles className="w-4 h-4" />
              <span>Social Media &amp; Creator Mode</span>
            </h2>
            <p className="text-xs" style={{ color: "var(--m-muted)" }}>
              Niche ideas, Hinglish scripts, captions, streaming checklist &amp; comment reply drafts. Manual confirm required before any public post.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 text-[11px] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Zero Auto-Post</span>
          </span>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <input type="text" value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="Your niche" className="mayra-input px-3 py-2 text-xs" />
          <select value={platform} onChange={(e) => setPlatform(e.target.value as ContentDraft["platform"])} className="mayra-input px-3 py-2 text-xs">
            <option value="YouTube">YouTube</option>
            <option value="Instagram">Instagram</option>
            <option value="X / Twitter">X / Twitter</option>
            <option value="LinkedIn">LinkedIn</option>
          </select>
          <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic / video idea" className="mayra-input px-3 py-2 text-xs" />
          <button type="submit" className="mayra-accent-btn px-4 py-2 text-xs font-bold cursor-pointer">Generate Draft</button>
        </form>

        {toast && <div className="mayra-panel px-3 py-2 text-xs text-emerald-300">{toast}</div>}

        {draft && (
          <div className="mayra-panel p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm">{draft.title}</span>
              <button type="button" onClick={() => handleCopy(`${draft.title}\n\n${draft.hook}\n${draft.scriptOutline.join("\n")}\n\n${draft.caption}\n${draft.hashtags.join(" ")}`)} className="mayra-card px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer">
                <Copy className="w-3 h-3" /><span>Copy All</span>
              </button>
            </div>
            <p><span className="font-semibold">Hook:</span> {draft.hook}</p>
            <ul className="list-disc pl-5 space-y-0.5 opacity-90">
              {draft.scriptOutline.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p><span className="font-semibold">Caption:</span> {draft.caption}</p>
            <p className="text-sky-300 font-mono-tabular">{draft.hashtags.join(" ")}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="mayra-card p-4 space-y-3 text-xs">
          <div className="font-bold flex items-center gap-1.5"><Radio className="w-4 h-4 text-rose-400" /><span>Streaming Pre-Flight Checklist</span></div>
          <div className="space-y-1.5">
            {STREAMING_CHECKLIST.map((item, idx) => (
              <label key={item} className="mayra-panel px-3 py-2 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(checkedItems[idx])} onChange={() => setCheckedItems((p) => ({ ...p, [idx]: !p[idx] }))} className="mt-0.5" />
                <span className={checkedItems[idx] ? "line-through opacity-60" : ""}>{item}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mayra-card p-4 space-y-3 text-xs">
          <div className="font-bold flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-sky-400" /><span>Comment Analyzer &amp; Reply Drafter</span></div>
          <textarea
            rows={4}
            value={commentsRaw}
            onChange={(e) => setCommentsRaw(e.target.value)}
            placeholder="Paste viewer comments (one per line)..."
            className="mayra-input w-full px-3 py-2 text-xs"
          />
          <button type="button" onClick={handleAnalyzeComments} className="mayra-accent-btn px-3.5 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5" /><span>Analyze &amp; Draft Replies</span>
          </button>
          {analyses.length > 0 && (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {analyses.map((a, idx) => (
                <div key={idx} className="mayra-panel p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{a.original}</span>
                    <span className="px-1.5 py-0.5 text-[10px] rounded bg-white/10 uppercase">{a.sentiment}</span>
                  </div>
                  <p className="text-[11px] opacity-85">{a.suggestedReply}</p>
                  <button type="button" onClick={() => handleCopy(a.suggestedReply)} className="text-[10px] text-sky-300 underline cursor-pointer">
                    Copy Reply Draft (Confirm Before Posting)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
