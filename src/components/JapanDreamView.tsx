import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  Music,
  Play,
  Sparkles,
  Volume2,
  Youtube,
} from "lucide-react";
import {
  HIRAGANA_46,
  JAPAN_CULTURE_CARDS,
  JAPAN_SONGS_LIST,
  JLPT_N5_KANJI_103,
  KATAKANA_46,
  MIDDLE_CLASS_JAPAN_ROADMAP,
  N5_DAILY_SENTENCES,
  N5_VOCAB_GROUPS,
} from "../lib/japanN5Data";

interface JapanDreamViewProps {
  onSpeakJapanese: (text: string) => void;
  onPlaySong: (query: string) => void;
  onAskMayra: (prompt: string) => void;
}

type JapanTab = "roadmap" | "kana_kanji" | "vocab_sentences" | "culture" | "middle_class";

const PROGRESS_KEY = "mayra_japan_n5_progress_v1";

function openExternal(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const JapanDreamView: React.FC<JapanDreamViewProps> = ({
  onSpeakJapanese,
  onPlaySong,
  onAskMayra,
}) => {
  const [tab, setTab] = useState<JapanTab>("roadmap");
  const [kanaScript, setKanaScript] = useState<"hiragana" | "katakana" | "kanji">("kanji");
  const [kanjiCat, setKanjiCat] = useState<string>("All");
  const [doneSteps, setDoneSteps] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const toggleStep = (key: string) => {
    setDoneSteps((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const kanjiCategories = useMemo(
    () => ["All", ...Array.from(new Set(JLPT_N5_KANJI_103.map((k) => k.category)))],
    []
  );
  const filteredKanji = useMemo(
    () =>
      kanjiCat === "All"
        ? JLPT_N5_KANJI_103
        : JLPT_N5_KANJI_103.filter((k) => k.category === kanjiCat),
    [kanjiCat]
  );

  const studyBars = [
    { label: "Hiragana & Katakana", hrs: 30, target: "Week 1–2", color: "#38bdf8" },
    { label: "Core Vocab (~800 words)", hrs: 75, target: "Week 3–8", color: "#a78bfa" },
    { label: "103 Official N5 Kanji", hrs: 60, target: "Week 3–10", color: "#f472b6" },
    { label: "Grammar (Genki I / Minna)", hrs: 80, target: "Week 4–12", color: "#fbbf24" },
    { label: "Listening & Mock Tests", hrs: 55, target: "Week 10–14", color: "#34d399" },
  ];

  const completionPct = Math.round((doneSteps.length / MIDDLE_CLASS_JAPAN_ROADMAP.length) * 100);

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-6 pb-8">
      {/* Editorial Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden min-h-[220px] flex items-end bg-slate-950">
        <img
          src="/images/japan_kyoto_hero.jpg"
          alt="Kyoto wooden street leading to pagoda and Mount Fuji at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/15" />
        <div className="relative z-10 w-full p-6 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-medium text-amber-200/90">
              My Dream · Japan · Official JLPT N5 Path
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
              Japan Dream Hub — Language, Culture &amp; Roadmap
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 max-w-xl leading-relaxed">
              46 Hiragana, 46 Katakana, 103 official JLPT N5 Kanji, daily sentences with live Japanese voice, culture &amp; photography, aur Indian middle-class students ke liye real ₹0-tuition roadmap.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSpeakJapanese("夢はきっと叶います。一緒に頑張りましょう。")}
              className="px-4 py-2 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Hear Motivation (JP)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean Interactive Tab Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: "roadmap", label: "N5 Study Plan" },
            { id: "kana_kanji", label: "Kana & 103 Kanji" },
            { id: "vocab_sentences", label: "Vocab & Sentences" },
            { id: "culture", label: "Culture, Photos & Songs" },
            { id: "middle_class", label: "Middle-Class India → Japan" },
          ] as Array<{ id: JapanTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors"
            style={{
              backgroundColor: tab === t.id ? "var(--m-accent-soft)" : "var(--m-card)",
              borderColor: tab === t.id ? "var(--m-accent)" : "var(--m-border)",
              color: tab === t.id ? "var(--m-text)" : "var(--m-muted)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: JLPT N5 Official Roadmap */}
      {tab === "roadmap" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 mayra-panel p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold">JLPT N5 Official Scope (~300 Study Hours)</h2>
              <p className="text-xs mt-1" style={{ color: "var(--m-muted)" }}>
                Random 1,000 kanji ratne ki zaroorat nahi — exact official JLPT N5 syllabus follow karo (3–4 months daily 2.5 hrs).
              </p>
            </div>
            <div className="space-y-3">
              {studyBars.map((b) => (
                <div key={b.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{b.label}</span>
                    <span className="font-mono text-[11px] tabular-nums" style={{ color: "var(--m-muted)" }}>
                      {b.hrs} hrs · {b.target}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.round((b.hrs / 85) * 100)}%`, backgroundColor: b.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 mayra-panel p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Compass className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Recommended Free Resources</span>
            </h3>
            <div className="space-y-2 text-xs">
              {[
                { name: "Minna no Nihongo I / Genki I", note: "Core grammar & daily dialogues" },
                { name: "Tae Kim's Grammar Guide", note: "Crystal clear free online grammar" },
                { name: "Japanese Ammo with Misa", note: "Best free YouTube explanations" },
                { name: "Anki (Core 2k/6k N5 Deck)", note: "Spaced repetition for vocab & Kanji" },
                { name: "JLPT Official Practice Workbook", note: "Real exam format & listening audio" },
              ].map((r) => (
                <div key={r.name} className="mayra-card p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>{r.note}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openExternal(`https://www.youtube.com/results?search_query=${encodeURIComponent(r.name + " JLPT N5")}`)}
                    className="text-[11px] font-semibold cursor-pointer hover:underline shrink-0"
                    style={{ color: "var(--m-accent)" }}
                  >
                    Open →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Hiragana, Katakana & 103 Official Kanji */}
      {tab === "kana_kanji" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "kanji", label: `103 N5 Kanji (${JLPT_N5_KANJI_103.length})` },
                  { id: "hiragana", label: "46 Hiragana" },
                  { id: "katakana", label: "46 Katakana" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setKanaScript(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                    kanaScript === s.id ? "bg-white text-slate-950 border-white" : "mayra-card"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {kanaScript === "kanji" && (
              <select
                value={kanjiCat}
                onChange={(e) => setKanjiCat(e.target.value)}
                className="mayra-input px-3 py-1.5 text-xs"
              >
                {kanjiCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </div>

          {kanaScript === "hiragana" && (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {HIRAGANA_46.map((k) => (
                <button
                  key={k.char}
                  type="button"
                  onClick={() => onSpeakJapanese(k.char)}
                  className="mayra-card p-3 text-center hover:border-white/40 cursor-pointer transition-colors"
                >
                  <div className="text-2xl font-bold">{k.char}</div>
                  <div className="text-[11px] font-semibold mt-0.5" style={{ color: "var(--m-accent)" }}>{k.romaji}</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>{k.hindi}</div>
                </button>
              ))}
            </div>
          )}

          {kanaScript === "katakana" && (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {KATAKANA_46.map((k) => (
                <button
                  key={k.char}
                  type="button"
                  onClick={() => onSpeakJapanese(k.char)}
                  className="mayra-card p-3 text-center hover:border-white/40 cursor-pointer transition-colors"
                >
                  <div className="text-2xl font-bold">{k.char}</div>
                  <div className="text-[11px] font-semibold mt-0.5" style={{ color: "var(--m-accent)" }}>{k.romaji}</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>{k.hindi}</div>
                </button>
              ))}
            </div>
          )}

          {kanaScript === "kanji" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {filteredKanji.map((k, idx) => (
                <button
                  key={`${k.kanji}-${idx}`}
                  type="button"
                  onClick={() => onSpeakJapanese(k.example.split(" ")[0] || k.kanji)}
                  className="mayra-card p-3 text-left space-y-1 hover:bg-white/[0.06] cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-3xl font-bold text-white">{k.kanji}</span>
                    <Volume2 className="w-3.5 h-3.5 opacity-55 shrink-0 mt-1" />
                  </div>
                  <div className="text-xs font-semibold">{k.meaning} · {k.hindi}</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                    On: {k.on} / Kun: {k.kun}
                  </div>
                  <div className="text-[10px] text-amber-200/90 truncate">{k.example}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Vocab & Daily Sentences */}
      {tab === "vocab_sentences" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {N5_VOCAB_GROUPS.map((g) => (
              <div key={g.title} className="mayra-panel p-4 space-y-2.5">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BookOpen className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                  <span>{g.title}</span>
                </h3>
                <div className="divide-y divide-white/5">
                  {g.words.map((w) => (
                    <button
                      key={w.jp}
                      type="button"
                      onClick={() => onSpeakJapanese(w.jp)}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] px-1 rounded cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold">{w.jp}</div>
                        <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>{w.romaji}</div>
                      </div>
                      <span className="text-xs text-slate-200 shrink-0">{w.meaning}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mayra-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold">Essential Daily JLPT N5 Sentences (Click to Hear Native Voice)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {N5_DAILY_SENTENCES.map((s) => (
                <button
                  key={s.jp}
                  type="button"
                  onClick={() => onSpeakJapanese(s.jp)}
                  className="mayra-card p-3 text-left space-y-1 hover:bg-white/[0.05] cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{s.jp}</span>
                    <Volume2 className="w-3.5 h-3.5 opacity-60 shrink-0 mt-0.5" />
                  </div>
                  <div className="text-[11px] font-medium" style={{ color: "var(--m-accent)" }}>{s.romaji}</div>
                  <div className="text-[11px] text-slate-200">{s.hindi}</div>
                  <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>{s.english} · {s.pattern}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Culture, People Photos, Videos & Japanese Songs */}
      {tab === "culture" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {JAPAN_CULTURE_CARDS.map((card) => (
              <div key={card.title} className="mayra-panel overflow-hidden flex flex-col">
                <div className="relative aspect-[16/10] bg-slate-900">
                  <img
                    src={card.image}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-4">
                    <div>
                      <div className="text-[11px] text-amber-200/90 font-medium">{card.subtitle}</div>
                      <h3 className="text-base font-bold text-white">{card.title}</h3>
                    </div>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-xs leading-relaxed text-slate-200">{card.summary}</p>
                    <div className="text-[11px] font-medium" style={{ color: "var(--m-accent)" }}>
                      {card.japaneseTerms.join("  ·  ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openExternal(card.videoUrl)}
                    className="self-start px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-[11px] font-semibold text-rose-100 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    <span>Watch Culture Videos</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mayra-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Music className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Play Japanese Songs (Great for Listening Practice!)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {JAPAN_SONGS_LIST.map((song) => (
                <button
                  key={song.title}
                  type="button"
                  onClick={() => onPlaySong(song.query)}
                  className="mayra-card p-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="text-xs font-medium truncate">{song.title}</span>
                  <Play className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--m-accent)" }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Realistic Middle-Class India -> Japan Roadmap */}
      {tab === "middle_class" && (
        <div className="space-y-5">
          <div className="mayra-panel p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Middle-Class Indian Family Roadmap to Japan</h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
                  Bina loan burden ke step-by-step Japan jaane ka honest, practical plan — progress auto-saved.
                </p>
              </div>
              <div className="text-xs font-mono font-bold tabular-nums" style={{ color: "var(--m-accent)" }}>
                {completionPct}% Complete ({doneSteps.length}/{MIDDLE_CLASS_JAPAN_ROADMAP.length})
              </div>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${completionPct}%`, backgroundColor: "var(--m-accent)" }}
              />
            </div>

            <div className="space-y-2.5 pt-2">
              {MIDDLE_CLASS_JAPAN_ROADMAP.map((item) => {
                const checked = doneSteps.includes(item.step);
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => toggleStep(item.step)}
                    className="w-full mayra-card p-4 text-left flex items-start gap-3 hover:bg-white/[0.05] cursor-pointer transition-colors"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="text-[11px] font-medium" style={{ color: "var(--m-accent)" }}>{item.step}</div>
                      <div className={`text-sm font-semibold ${checked ? "line-through opacity-70" : "text-white"}`}>
                        {item.title}
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAskMayra("Make a personalized 12-month JLPT N5 to N4 + Linux/IT developer study & MEXT scholarship plan for an Indian middle-class student in Hinglish")}
              className="px-4 py-2 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate My Custom Plan</span>
            </button>
            <button
              type="button"
              onClick={() => openExternal("https://www.in.emb-japan.go.jp/Education/japanese_government_scholarships.html")}
              className="px-4 py-2 rounded-lg mayra-card text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Official MEXT India Portal</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
