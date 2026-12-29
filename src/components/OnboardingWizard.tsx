import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  FolderKanban,
  Globe,
  Key,
  Loader2,
  Moon,
  Palette,
  Rocket,
  Shield,
  Sparkles,
  Sun,
  Terminal,
  Volume2,
} from "lucide-react";
import { THEME_DEFINITIONS } from "../styles/themes";
import { testDirectProviderConnection } from "../lib/directProviderClient";
import type {
  LanguageId,
  PermissionEntry,
  PermissionKey,
  ProviderId,
  StudioConfig,
  ThemeId,
  UserProfile,
  VoiceModelId,
  VoiceModelInfo,
} from "../types/mayra";

interface OnboardingWizardProps {
  open: boolean;
  initialStep?: number;
  profile: UserProfile;
  language: LanguageId;
  studio: StudioConfig;
  voiceModel: VoiceModelId;
  voiceModels: VoiceModelInfo[];
  voiceSpeed: number;
  autoSpeak: boolean;
  permissions: PermissionEntry[];
  isAuthenticated: boolean;
  onUpdateProfile: (next: Partial<UserProfile>) => void;
  onChangeLanguage: (lang: LanguageId) => void;
  onSelectTheme: (theme: ThemeId) => void;
  onToggleLightDark?: () => void;
  onSelectVoiceModel: (v: VoiceModelId) => void;
  onChangeVoiceSpeed: (n: number) => void;
  onToggleAutoSpeak: () => void;
  onTestVoice: () => void;
  onRequestPermission: (key: PermissionKey) => Promise<void> | void;
  onSaveKeys?: (geminiKey: string, groqKey: string) => Promise<void>;
  onSelectProvider?: (provider: ProviderId) => void;
  onSeedSampleWorkspace?: () => void;
  onStepChange?: (step: number) => void;
  onComplete: () => Promise<void>;
  onSkip: () => void;
}

const TOTAL_STEPS = 9;
const THEMES: ThemeId[] = ["obsidian-luxe", "dark-dev", "ethical-hacker", "sakura", "enterprise"];
const STEP_TITLES = [
  "Welcome",
  "Language",
  "AI Mode",
  "Cloud Keys",
  "Local AI",
  "Voice",
  "Permissions",
  "Theme",
  "Launch",
];

const OPTIONAL_STEPS = new Set([4, 5, 6, 7]);

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  initialStep = 1,
  profile,
  language,
  studio,
  voiceModel,
  voiceModels,
  voiceSpeed,
  autoSpeak,
  permissions,
  isAuthenticated,
  onUpdateProfile,
  onChangeLanguage,
  onSelectTheme,
  onToggleLightDark,
  onSelectVoiceModel,
  onChangeVoiceSpeed,
  onToggleAutoSpeak,
  onTestVoice,
  onRequestPermission,
  onSaveKeys,
  onSelectProvider,
  onSeedSampleWorkspace,
  onStepChange,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState(Math.max(1, Math.min(TOTAL_STEPS, initialStep)));
  const [name, setName] = useState(profile.name || "");
  const [aiName, setAiName] = useState(profile.aiName || "MAYRA AI");
  const [langPreset, setLangPreset] = useState<"English" | "Hindi" | "Hinglish">(
    language === "Hindi" ? "Hindi" : "English"
  );
  const [aiMode, setAiMode] = useState<"cloud" | "local">("cloud");
  const [geminiKey, setGeminiKey] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [keyTestMsg, setKeyTestMsg] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState(false);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [checkingOllama, setCheckingOllama] = useState(false);
  const [includeSampleWorkspace, setIncludeSampleWorkspace] = useState(false);
  const [sampleSeeded, setSampleSeeded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(Math.max(1, Math.min(TOTAL_STEPS, initialStep || 1)));
      setName(profile.name || "");
      setAiName(profile.aiName || "MAYRA AI");
    }
  }, [open, initialStep, profile.name, profile.aiName]);

  const checkOllamaHealth = async () => {
    setCheckingOllama(true);
    try {
      const res = await fetch("/api/providers/health", { credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as { ollamaOnline?: boolean };
        setOllamaOnline(Boolean(data.ollamaOnline));
      } else {
        setOllamaOnline(false);
      }
    } catch {
      setOllamaOnline(false);
    } finally {
      setCheckingOllama(false);
    }
  };

  useEffect(() => {
    if (open && step === 5 && ollamaOnline === null) {
      void checkOllamaHealth();
    }
  }, [open, step, ollamaOnline]);

  if (!open) return null;

  const goStep = (next: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_STEPS, next));
    setStep(clamped);
    onStepChange?.(clamped);
  };

  const handleNext = () => {
    if (step === 2) {
      onUpdateProfile({
        name: name.trim() || profile.name,
        aiName: aiName.trim() || "MAYRA AI",
      });
      onChangeLanguage(langPreset === "Hindi" ? "Hindi" : "English");
    }
    if (step === 3) {
      if (aiMode === "local") {
        onSelectProvider?.("ollama");
      } else {
        onSelectProvider?.("gemini");
      }
    }
    goStep(step + 1);
  };

  const handleTestCloudKey = async () => {
    const targetProvider: "gemini" | "groq" = geminiKey.trim() ? "gemini" : "groq";
    const keyVal = geminiKey.trim() || groqKey.trim();
    if (!keyVal) {
      setKeyTestMsg("Paste a Gemini or Groq key first to test it.");
      return;
    }
    setTestingKey(true);
    setKeyTestMsg(null);
    try {
      const res = await testDirectProviderConnection({
        provider: targetProvider,
        model: targetProvider === "gemini" ? "gemini-3.5-flash-lite" : "llama-3.3-70b-versatile",
        apiKey: keyVal,
      });
      setKeyTestMsg(
        res.ok
          ? `${targetProvider.toUpperCase()} key verified and working!`
          : res.error || "Key test failed."
      );
    } catch (err) {
      setKeyTestMsg(err instanceof Error ? err.message : "Key test failed.");
    } finally {
      setTestingKey(false);
    }
  };

  const finish = async () => {
    setSaving(true);
    try {
      onUpdateProfile({
        name: name.trim() || profile.name,
        aiName: aiName.trim() || "MAYRA AI",
      });
      if (includeSampleWorkspace && !sampleSeeded && onSeedSampleWorkspace) {
        onSeedSampleWorkspace();
        setSampleSeeded(true);
      }
      if (isAuthenticated && onSaveKeys && (geminiKey.trim() || groqKey.trim())) {
        await onSaveKeys(geminiKey.trim(), groqKey.trim());
      }
      await onComplete();
    } finally {
      setSaving(false);
    }
  };

  const keyPermissions = permissions.filter((p) =>
    ["microphone", "camera", "notifications", "screen_capture"].includes(p.key)
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="mayra-panel w-full max-w-2xl p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl mayra-accent-btn flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">MAYRA AI Smart Setup</h2>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Step {step} of {TOTAL_STEPS} · {STEP_TITLES[step - 1]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="text-xs opacity-75 hover:opacity-100 cursor-pointer"
          >
            Finish Later
          </button>
        </div>

        {/* 9-Step Progress Bar */}
        <div className="grid grid-cols-9 gap-1.5">
          {STEP_TITLES.map((label, idx) => {
            const s = idx + 1;
            const active = s === step;
            const done = s < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => goStep(s)}
                title={`${s}. ${label}`}
                className="space-y-1 text-left cursor-pointer group"
              >
                <div
                  className="h-1.5 rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      done || active ? "var(--m-accent)" : "var(--m-border)",
                    opacity: active ? 1 : done ? 0.75 : 0.45,
                  }}
                />
                <div
                  className="text-[9px] truncate hidden sm:block font-semibold"
                  style={{ color: active ? "var(--m-accent)" : "var(--m-muted)" }}
                >
                  {s}. {label}
                </div>
              </button>
            );
          })}
        </div>

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="mayra-card p-4 space-y-2">
              <h3 className="text-sm font-extrabold" style={{ color: "var(--m-accent)" }}>
                Welcome to your personal AI workspace
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                MAYRA AI brings together free local AI (Ollama) and fast cloud models (Gemini, Groq, Grok, OpenRouter), hands-free Hindi/English/Hinglish voice, Kali Linux desktop automation, and private multi-user workspaces. Let&apos;s set everything up in under 2 minutes.
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
              <div className="mayra-card p-3 space-y-1">
                <div className="font-bold">100% Free Core</div>
                <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Use free Ollama local models or free-tier Gemini / Groq APIs with zero lock-in.
                </p>
              </div>
              <div className="mayra-card p-3 space-y-1">
                <div className="font-bold">Voice &amp; Vision</div>
                <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Natural Hindi, English &amp; Hinglish speech plus live Voice Mode HUD.
                </p>
              </div>
              <div className="mayra-card p-3 space-y-1">
                <div className="font-bold">Private Isolation</div>
                <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                  Your chats, knowledge docs, memories, and encrypted API keys stay strictly yours.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Language (Hindi / English / Hinglish) & Name */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Globe className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Language &amp; Personal Profile</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Your Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mayra-input w-full px-3 py-2 text-xs"
                  placeholder="Enter your name"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Assistant Name</span>
                <input
                  value={aiName}
                  onChange={(e) => setAiName(e.target.value)}
                  className="mayra-input w-full px-3 py-2 text-xs"
                  placeholder="MAYRA AI"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {(
                [
                  { id: "English", sub: "Clear international English" },
                  { id: "Hindi", sub: "Natural Devanagari Hindi" },
                  { id: "Hinglish", sub: "Friendly Hindi + English mix" },
                ] as Array<{ id: "English" | "Hindi" | "Hinglish"; sub: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setLangPreset(item.id);
                    onChangeLanguage(item.id === "Hindi" ? "Hindi" : "English");
                  }}
                  className={`p-3.5 text-left rounded-xl border cursor-pointer ${
                    langPreset === item.id ? "mayra-accent-btn" : "mayra-card"
                  }`}
                >
                  <div className="text-xs font-extrabold">{item.id}</div>
                  <div className="text-[10px] opacity-80 mt-0.5">{item.sub}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Free / Local vs Cloud AI Mode */}
        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Sparkles className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Choose Your AI Mode</span>
            </div>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Pick how MAYRA should answer by default. You can mix providers or enable Auto-Failover anytime in Settings → AI Providers.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAiMode("cloud")}
                className={`p-4 text-left rounded-xl border cursor-pointer space-y-1.5 ${
                  aiMode === "cloud" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <Cloud className="w-4 h-4" />
                  <span>Cloud AI (Gemini / Groq)</span>
                </div>
                <p className="text-[11px] opacity-85">
                  Fastest responses, web search grounding, vision, and free-tier cloud keys.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setAiMode("local")}
                className={`p-4 text-left rounded-xl border cursor-pointer space-y-1.5 ${
                  aiMode === "local" ? "mayra-accent-btn" : "mayra-card"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <Cpu className="w-4 h-4" />
                  <span>Free &amp; Private Local AI (Ollama)</span>
                </div>
                <p className="text-[11px] opacity-85">
                  100% offline &amp; zero API costs on your PC using Ollama local models.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Cloud API Key Input + Test */}
        {step === 4 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Key className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Cloud API Keys (BYOK · Encrypted · Optional)</span>
            </div>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {aiMode === "local"
                ? "You chose Free Local AI, so cloud keys are completely optional. Add one only if you also want cloud fallback."
                : "Your personal keys are encrypted on the server with AES-256-GCM. Paste a free Gemini or Groq key and click Test Key."}
            </p>
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Google Gemini API Key</span>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Groq API Key</span>
                <input
                  type="password"
                  value={groqKey}
                  onChange={(e) => setGroqKey(e.target.value)}
                  placeholder="gsk_..."
                  className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular"
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testingKey}
                  onClick={() => void handleTestCloudKey()}
                  className="mayra-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {testingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>Test Key</span>
                </button>
                {keyTestMsg && (
                  <span className="text-[11px]" style={{ color: "var(--m-accent)" }}>
                    {keyTestMsg}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Free / Ollama Local Status & Command */}
        {step === 5 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Terminal className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>Free Local Ollama Status (Optional)</span>
              </div>
              <button
                type="button"
                disabled={checkingOllama}
                onClick={() => void checkOllamaHealth()}
                className="mayra-card px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                {checkingOllama ? "Checking..." : "Re-check Ollama"}
              </button>
            </div>
            <div className="mayra-card p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    ollamaOnline ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                <span>
                  {ollamaOnline === null
                    ? "Checking http://127.0.0.1:11434..."
                    : ollamaOnline
                      ? "Ollama is ONLINE and ready for free local AI!"
                      : "Ollama not detected on localhost:11434 yet"}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Run these commands on Kali Linux or Windows to enable completely free offline models:
              </p>
              <pre className="mayra-panel p-2.5 text-[11px] font-mono-tabular overflow-x-auto">
                curl -fsSL https://ollama.com/install.sh | sh{"\n"}ollama pull llama3.2 &amp;&amp; ollama serve
              </pre>
            </div>
          </div>
        )}

        {/* Step 6: Voice Assistant Toggle & Test */}
        {step === 6 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold">
                <AudioLines className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>Voice Assistant &amp; Speech Test (Optional)</span>
              </div>
              <button
                type="button"
                onClick={onTestVoice}
                className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
                <span>Test Voice</span>
              </button>
            </div>
            <div className="grid sm:grid-cols-3 gap-2">
              {voiceModels.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVoiceModel(v.id)}
                  className={`p-3 text-left rounded-xl border cursor-pointer ${
                    voiceModel === v.id ? "mayra-accent-btn" : "mayra-card"
                  }`}
                >
                  <div className="text-xs font-bold">{v.label}</div>
                  <div className="text-[10px] opacity-80">{v.language}</div>
                </button>
              ))}
            </div>
            <div className="mayra-card p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span>Speech Speed ({voiceSpeed.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={voiceSpeed}
                  onChange={(e) => onChangeVoiceSpeed(Number(e.target.value))}
                  className="w-36"
                  style={{ accentColor: "var(--m-accent)" }}
                />
              </div>
              <label className="flex items-center justify-between cursor-pointer pt-1">
                <span>Automatically speak AI replies</span>
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={onToggleAutoSpeak}
                  className="w-4 h-4 cursor-pointer"
                  style={{ accentColor: "var(--m-accent)" }}
                />
              </label>
            </div>
          </div>
        )}

        {/* Step 7: Desktop & Browser Permissions Overview */}
        {step === 7 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Shield className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>Desktop &amp; Browser Permissions Overview (Optional)</span>
            </div>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              Grant only the capabilities you want to use. Destructive desktop tools always ask before running and can be customized per tool.
            </p>
            <div className="space-y-2">
              {keyPermissions.map((p) => (
                <div key={p.key} className="mayra-card p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold">{p.label}</div>
                    <div className="text-[11px] truncate" style={{ color: "var(--m-muted)" }}>
                      {p.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        p.status === "granted"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : p.status === "denied"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {p.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onRequestPermission(p.key)}
                      className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                    >
                      Request
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 8: Theme Selection Across 5 Presets */}
        {step === 8 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Palette className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>Choose Visual Theme (5 Built-In Presets)</span>
              </div>
              {onToggleLightDark && (
                <button
                  type="button"
                  onClick={onToggleLightDark}
                  className="mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {studio.isLight ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{studio.isLight ? "Light Mode" : "Dark Mode"}</span>
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {THEMES.map((id) => {
                const def = THEME_DEFINITIONS[id];
                const active = studio.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTheme(id)}
                    className="mayra-card p-3 flex items-center justify-between text-left cursor-pointer border"
                    style={{
                      borderColor: active ? "var(--m-accent)" : "var(--m-border)",
                      backgroundColor: active ? "var(--m-accent-soft)" : undefined,
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-5 h-5 rounded-full border border-white/20"
                        style={{ backgroundColor: def.badgeColor }}
                      />
                      <div>
                        <div className="text-xs font-bold">{def.name}</div>
                        <div className="text-[10px]" style={{ color: "var(--m-muted)" }}>
                          {def.subtitle}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4" style={{ color: "var(--m-accent)" }} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 9: Finish & Launch */}
        {step === 9 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Rocket className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
              <span>All Set — Launch MAYRA AI</span>
            </div>
            <div className="mayra-card p-4 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Your workspace is ready!</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                <div className="mayra-panel p-2.5">
                  <span style={{ color: "var(--m-muted)" }}>Name:</span>{" "}
                  <strong>{name || profile.name}</strong>
                </div>
                <div className="mayra-panel p-2.5">
                  <span style={{ color: "var(--m-muted)" }}>Language:</span>{" "}
                  <strong>{langPreset}</strong>
                </div>
                <div className="mayra-panel p-2.5">
                  <span style={{ color: "var(--m-muted)" }}>AI Mode:</span>{" "}
                  <strong>{aiMode === "local" ? "Free Local (Ollama)" : "Cloud (Gemini/Groq)"}</strong>
                </div>
                <div className="mayra-panel p-2.5">
                  <span style={{ color: "var(--m-muted)" }}>Theme:</span>{" "}
                  <strong>{THEME_DEFINITIONS[studio.theme]?.name || studio.theme}</strong>
                </div>
              </div>
              {onSeedSampleWorkspace && (
                <label className="mayra-panel p-3 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <FolderKanban className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                    <div>
                      <div className="font-bold">Include starter routine, goal &amp; project</div>
                      <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                        Optional starter templates you can edit or delete anytime.
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeSampleWorkspace}
                    onChange={(e) => setIncludeSampleWorkspace(e.target.checked)}
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: "var(--m-accent)" }}
                  />
                </label>
              )}
              <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                Reopen this wizard anytime from Settings → General or Help &amp; Feedback.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--m-border)" }}>
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goStep(step - 1)}
            className="px-4 py-2 mayra-card text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            Back
          </button>

          <div className="flex items-center gap-2">
            {step < TOTAL_STEPS && OPTIONAL_STEPS.has(step) && (
              <button
                type="button"
                onClick={() => goStep(step + 1)}
                className="px-3 py-2 mayra-card text-xs font-semibold cursor-pointer opacity-80 hover:opacity-100"
              >
                Skip Step
              </button>
            )}
            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-4 py-2 mayra-accent-btn text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={finish}
                className="px-5 py-2 mayra-accent-btn text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? "Finishing..." : "Finish & Open Dashboard"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
