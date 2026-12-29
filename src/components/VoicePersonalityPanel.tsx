import React, { useMemo, useState } from "react";
import {
  AudioLines,
  Check,
  Download,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  EmotionMode,
  GreetingCategory,
  GreetingPersonality,
  HumorFrequency,
  LanguageId,
  VoiceModelId,
  VoiceModelInfo,
  VoicePersonalitySettings,
  WelcomeLanguage,
  WelcomeSentenceItem,
} from "../types/mayra";
import {
  DEFAULT_WELCOME_SENTENCES,
  parseImportedWelcomeSentencesJson,
  pickNextWelcomeSentence,
  renderWelcomeSentence,
} from "../data/welcomeSentences";

interface VoicePersonalityPanelProps {
  userName: string;
  voicePersonality: VoicePersonalitySettings;
  onUpdateVoicePersonality: (next: VoicePersonalitySettings) => void;
  onSpeakSample: (text: string, sentenceLanguage?: WelcomeLanguage) => void;
  onTestStartupVoice: () => void;
  language: LanguageId;
  onSelectLanguage: (l: LanguageId) => void;
  voiceModel: VoiceModelId;
  onSelectVoiceModel: (v: VoiceModelId) => void;
  voiceModels: VoiceModelInfo[];
  voiceSpeed: number;
  onChangeVoiceSpeed: (n: number) => void;
  voicePitch: number;
  onChangeVoicePitch: (n: number) => void;
  voiceVolume: number;
  onChangeVoiceVolume: (n: number) => void;
}

export const VoicePersonalityPanel: React.FC<VoicePersonalityPanelProps> = ({
  userName,
  voicePersonality,
  onUpdateVoicePersonality,
  onSpeakSample,
  onTestStartupVoice,
  language,
  onSelectLanguage,
  voiceModel,
  onSelectVoiceModel,
  voiceModels,
  voiceSpeed,
  onChangeVoiceSpeed,
  voicePitch,
  onChangeVoicePitch,
  voiceVolume,
  onChangeVoiceVolume,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [langFilter, setLangFilter] = useState<"All" | WelcomeLanguage>("All");
  const [newText, setNewText] = useState("");
  const [newLang, setNewLang] = useState<WelcomeLanguage>("Hinglish");
  const [newCategory, setNewCategory] = useState<GreetingCategory>("general");
  const [newPersonality, setNewPersonality] = useState<GreetingPersonality>("warm");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editLang, setEditLang] = useState<WelcomeLanguage>("Hinglish");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sentences = voicePersonality.sentences;
  const enabledCount = useMemo(
    () => sentences.filter((s) => s.enabled).length,
    [sentences]
  );

  const filteredSentences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sentences.filter((s) => {
      if (langFilter !== "All" && s.language !== langFilter) return false;
      if (!q) return true;
      return (
        s.text.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q)
      );
    });
  }, [sentences, langFilter, searchQuery]);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleAddSentence = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;
    const item: WelcomeSentenceItem = {
      id: `ws-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      language: newLang,
      enabled: true,
      isCustom: true,
      category: newCategory,
      personality: newPersonality,
    };
    onUpdateVoicePersonality({
      ...voicePersonality,
      sentences: [item, ...sentences],
    });
    setNewText("");
    showNotice(`Added ${newLang} (${newCategory}) welcome sentence.`);
  };

  const handleToggleSentence = (id: string) => {
    onUpdateVoicePersonality({
      ...voicePersonality,
      sentences: sentences.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    });
  };

  const handleDeleteSentence = (id: string) => {
    onUpdateVoicePersonality({
      ...voicePersonality,
      sentences: sentences.filter((s) => s.id !== id),
      recentSpokenIds: voicePersonality.recentSpokenIds.filter((rid) => rid !== id),
    });
    showNotice("Removed welcome sentence.");
  };

  const handleSaveEdit = (id: string) => {
    const clean = editText.trim();
    if (!clean) return;
    onUpdateVoicePersonality({
      ...voicePersonality,
      sentences: sentences.map((s) =>
        s.id === id ? { ...s, text: clean, language: editLang } : s
      ),
    });
    setEditingId(null);
    showNotice("Updated welcome sentence.");
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      startupVoiceEnabled: voicePersonality.startupVoiceEnabled,
      defaultTone: voicePersonality.defaultTone,
      sentences,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mayra-welcome-sentences.json";
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Exported ${sentences.length} welcome sentences as JSON.`);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = parseImportedWelcomeSentencesJson(String(ev.target?.result || ""));
        onUpdateVoicePersonality({
          ...voicePersonality,
          sentences: imported,
          recentSpokenIds: [],
        });
        showNotice(`Imported ${imported.length} welcome sentences.`);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : "Invalid welcome sentences JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleResetDefaults = () => {
    const defaults = DEFAULT_WELCOME_SENTENCES.map((s) => ({ ...s }));
    onUpdateVoicePersonality({
      ...voicePersonality,
      sentences: defaults,
      recentSpokenIds: [],
    });
    showNotice("Restored all 50 default Hindi, Hinglish, and English sentences.");
  };

  const handlePreviewRandom = () => {
    const { picked } = pickNextWelcomeSentence(sentences, voicePersonality.recentSpokenIds);
    if (!picked) {
      showNotice("Enable at least one welcome sentence to preview.");
      return;
    }
    onSpeakSample(renderWelcomeSentence(picked.text, userName), picked.language);
  };

  return (
    <div className="space-y-4">
      {/* Startup Voice & Cadence Controls */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
              <Sparkles className="w-4 h-4" />
              <span>Startup Welcome Voice &amp; Expressive Cadence</span>
            </h3>
            <p className="text-[11px] mt-0.5" style={{ color: "var(--m-muted)" }}>
              Speaks one cute, fast welcome line once after app/desktop initialization · skips the last 5 spoken lines automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTestStartupVoice}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Test Voice</span>
            </button>
            <button
              type="button"
              onClick={handlePreviewRandom}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <AudioLines className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Random Greeting</span>
            </button>
          </div>
        </div>

        <label className="mayra-panel p-3.5 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-bold">Speak Welcome Greeting on Startup</div>
            <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Automatically plays once on fresh launch after initialization (never repeats on quick reconnects).
            </div>
          </div>
          <input
            type="checkbox"
            checked={voicePersonality.startupVoiceEnabled}
            onChange={(e) =>
              onUpdateVoicePersonality({
                ...voicePersonality,
                startupVoiceEnabled: e.target.checked,
              })
            }
            className="w-4 h-4 cursor-pointer"
            style={{ accentColor: "var(--m-accent)" }}
          />
        </label>

        {/* Quiet Mode, Greeting Frequency, Humor & Emotion Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="mayra-panel px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer text-xs">
            <span>
              <span className="font-semibold block">Quiet Mode</span>
              <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>Mute spoken greetings</span>
            </span>
            <input
              type="checkbox"
              checked={Boolean(voicePersonality.quietMode)}
              onChange={(e) =>
                onUpdateVoicePersonality({ ...voicePersonality, quietMode: e.target.checked })
              }
              className="w-4 h-4 cursor-pointer"
              style={{ accentColor: "var(--m-accent)" }}
            />
          </label>

          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
              Greeting Frequency
            </label>
            <select
              value={voicePersonality.greetingFrequency || "once_per_session"}
              onChange={(e) =>
                onUpdateVoicePersonality({
                  ...voicePersonality,
                  greetingFrequency: e.target.value as "once_per_session" | "every_activation",
                })
              }
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              <option value="once_per_session">Once per session</option>
              <option value="every_activation">Every activation</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
              Humor Frequency
            </label>
            <select
              value={voicePersonality.humorFrequency || "low"}
              onChange={(e) =>
                onUpdateVoicePersonality({
                  ...voicePersonality,
                  humorFrequency: e.target.value as HumorFrequency,
                })
              }
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              <option value="off">Off (Professional)</option>
              <option value="low">Low (Subtle)</option>
              <option value="medium">Medium (Playful)</option>
              <option value="high">High (Witty)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
              Emotion Expression
            </label>
            <select
              value={voicePersonality.emotionMode || "auto"}
              onChange={(e) =>
                onUpdateVoicePersonality({
                  ...voicePersonality,
                  emotionMode: e.target.value as EmotionMode,
                })
              }
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              <option value="auto">Auto (Context-aware)</option>
              <option value="happy">Happy</option>
              <option value="excited">Excited</option>
              <option value="curious">Curious</option>
              <option value="calm">Calm</option>
              <option value="confident">Confident</option>
              <option value="playful">Playful</option>
              <option value="concerned">Concerned</option>
              <option value="empathetic">Empathetic</option>
              <option value="surprised">Surprised</option>
              <option value="thoughtful">Thoughtful</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
              Primary Language
            </label>
            <select
              value={language}
              onChange={(e) => onSelectLanguage(e.target.value as LanguageId)}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi / Hinglish</option>
              <option value="Japanese">Japanese</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] mb-1" style={{ color: "var(--m-muted)" }}>
              Voice Selection
            </label>
            <select
              value={voiceModel}
              onChange={(e) => onSelectVoiceModel(e.target.value as VoiceModelId)}
              className="mayra-input w-full px-3 py-2 text-xs"
            >
              {voiceModels.map((vm) => (
                <option key={vm.id} value={vm.id}>
                  {vm.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Voice Speed</span>
              <span className="font-mono-tabular font-semibold">{voiceSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.5"
              step="0.05"
              value={voiceSpeed}
              onChange={(e) => onChangeVoiceSpeed(Number(e.target.value))}
              className="w-full cursor-pointer"
              style={{ accentColor: "var(--m-accent)" }}
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span style={{ color: "var(--m-muted)" }}>Pitch &amp; Volume</span>
              <span className="font-mono-tabular font-semibold">
                {voicePitch.toFixed(2)} · {Math.round(voiceVolume * 100)}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="range"
                aria-label="Voice Pitch"
                min="0.85"
                max="1.3"
                step="0.05"
                value={voicePitch}
                onChange={(e) => onChangeVoicePitch(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: "var(--m-accent)" }}
              />
              <input
                type="range"
                aria-label="Voice Volume"
                min="0"
                max="1"
                step="0.05"
                value={voiceVolume}
                onChange={(e) => onChangeVoiceVolume(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: "var(--m-accent)" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Welcome Sentences Library */}
      <div className="mayra-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold" style={{ color: "var(--m-accent)" }}>
              Startup Welcome Sentences ({enabledCount} active · {sentences.length} total)
            </h4>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Add custom Hindi, Hinglish, or English lines, toggle individual lines ON/OFF, or import/export JSON. Tip: use {"{name}"} to insert your profile name dynamically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3" />
              <span>Export JSON</span>
            </button>
            <label className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3 h-3" />
              <span>Import JSON</span>
              <input
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="mayra-panel px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore 50 Defaults</span>
            </button>
          </div>
        </div>

        {/* Add Custom Sentence */}
        <form onSubmit={handleAddSentence} className="mayra-panel p-3 flex flex-wrap items-center gap-2">
          <select
            value={newLang}
            onChange={(e) => setNewLang(e.target.value as WelcomeLanguage)}
            className="mayra-input px-2.5 py-1.5 text-xs"
          >
            <option value="Hinglish">Hinglish</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Japanese">Japanese</option>
          </select>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as GreetingCategory)}
            className="mayra-input px-2.5 py-1.5 text-xs"
            aria-label="Greeting category"
          >
            <option value="general">Any time</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option>
            <option value="night">Night</option>
            <option value="first_activation">First Activation</option>
            <option value="returning">Returning</option>
          </select>
          <select
            value={newPersonality}
            onChange={(e) => setNewPersonality(e.target.value as GreetingPersonality)}
            className="mayra-input px-2.5 py-1.5 text-xs"
            aria-label="Greeting personality"
          >
            <option value="warm">Warm</option>
            <option value="energetic">Energetic</option>
            <option value="playful">Playful</option>
            <option value="calm">Calm</option>
            <option value="professional">Professional</option>
          </select>
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Add a cute custom welcome line (e.g. Sir, {name} aa gaye! Let's conquer today!)..."
            className="mayra-input flex-1 min-w-[220px] px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={!newText.trim()}
            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Sentence</span>
          </button>
        </form>

        {/* Filter & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--m-muted)" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search welcome sentences..."
              className="mayra-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(["All", "Hinglish", "English", "Hindi", "Japanese"] as const).map((langOpt) => (
              <button
                key={langOpt}
                type="button"
                onClick={() => setLangFilter(langOpt)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                  langFilter === langOpt ? "mayra-accent-btn" : "mayra-panel"
                }`}
              >
                {langOpt}
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="mayra-panel px-3 py-2 text-xs text-emerald-400">{statusMsg}</div>
        )}

        {/* Sentences List */}
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {filteredSentences.length === 0 ? (
            <div className="mayra-panel p-4 text-xs text-center" style={{ color: "var(--m-muted)" }}>
              No welcome sentences match your filter.
            </div>
          ) : (
            filteredSentences.map((item, idx) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="mayra-panel p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 text-xs"
                >
                  {isEditing ? (
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <select
                        value={editLang}
                        onChange={(e) => setEditLang(e.target.value as WelcomeLanguage)}
                        className="mayra-input px-2 py-1 text-xs"
                      >
                        <option value="Hinglish">Hinglish</option>
                        <option value="English">English</option>
                        <option value="Hindi">Hindi</option>
                      </select>
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="mayra-input flex-1 min-w-[200px] px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="mayra-accent-btn px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="mayra-card px-2.5 py-1 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-mono-tabular flex items-center gap-1.5" style={{ color: "var(--m-accent)" }}>
                          <span>#{idx + 1}</span>
                          <span>·</span>
                          <span>{item.language}</span>
                          {item.isCustom && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-400">Custom</span>
                            </>
                          )}
                        </div>
                        <p className={`text-xs mt-0.5 leading-snug ${item.enabled ? "" : "line-through opacity-55"}`}>
                          {item.text}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onSpeakSample(renderWelcomeSentence(item.text, userName), item.language)
                          }
                          className="mayra-card px-2 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          title="Test this welcome line"
                        >
                          <Play className="w-3 h-3" style={{ color: "var(--m-accent)" }} />
                          <span>Test</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditText(item.text);
                            setEditLang(item.language);
                          }}
                          className="p-1.5 opacity-70 hover:opacity-100 cursor-pointer"
                          title="Edit sentence"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSentence(item.id)}
                          aria-label={item.enabled ? "Disable sentence" : "Enable sentence"}
                          className={`w-8 h-4 rounded-full p-0.5 transition-colors cursor-pointer ${
                            item.enabled ? "bg-emerald-500" : "bg-zinc-600"
                          }`}
                          title={item.enabled ? "Enabled in startup pool" : "Disabled"}
                        >
                          <div
                            className={`w-3 h-3 rounded-full bg-white transition-transform ${
                              item.enabled ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSentence(item.id)}
                          className="p-1.5 opacity-70 hover:text-rose-400 cursor-pointer"
                          title="Delete sentence"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
