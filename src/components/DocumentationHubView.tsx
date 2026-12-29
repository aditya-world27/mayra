import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Crown,
  Hand,
  Info,
  Mic,
  Power,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { BUILTIN_AGENTS } from "../agents/catalog";
import { HANDS_FREE_AUTOMATIONS } from "../lib/handsFreeAutomations";
import { PageId } from "../types/mayra";

interface DocumentationHubViewProps {
  onNavigate: (page: PageId) => void;
  onRunCommand: (command: string) => void;
}

const FEATURE_MAP: Array<{
  title: string;
  location: string;
  page: PageId;
  summary: string;
  keywords: string;
}> = [
  {
    title: "Clap Mode & Activation Deck",
    location: "Dashboard → Top Command Core",
    page: "dashboard",
    summary: "Single/double clap ON/OFF toggle, 5 activation modes (Clap, Wake Word, Manual, Push-to-Talk, Hybrid), live mic meter & test button.",
    keywords: "clap tali activation wake word mic sound meter dashboard",
  },
  {
    title: "Multi-Agent Hub (MAYRA Leader + Specialists)",
    location: "Sidebar → Multi-Agent Hub",
    page: "agents_hub",
    summary: "See MAYRA (Supreme Leader), live command router tester, all named specialist agents, customize prompts/models, or run multi-step Orchestrator goals.",
    keywords: "multi agent leader mayra hana aria vault sentinel sakura titan orchestrator custom builder",
  },
  {
    title: "Active Chat & Leader Routing Trace",
    location: "Sidebar → Active Chat",
    page: "chat",
    summary: "Chat in English/Hindi/Hinglish/Japanese. Every reply displays which specialist MAYRA delegated to, plus safe Restart / Power Off confirmation cards.",
    keywords: "chat trace power off restart flipkart youtube api",
  },
  {
    title: "Continuous Voice Mode",
    location: "Sidebar → Voice Mode",
    page: "voice",
    summary: "Real-time Gemini Live voice conversation with interruption ('stop', 'bas'), mute, speaker toggle, and chat history sync.",
    keywords: "voice orb call gemini live microphone speaker",
  },
  {
    title: "Greeting Studio & Personality",
    location: "Sidebar → Settings → Personalization / Voice",
    page: "settings",
    summary: "Customize greetings (English, Hindi, Hinglish, Japanese), time-of-day messages, quiet mode, humor frequency & emotions.",
    keywords: "greeting welcome japanese personality humor voice settings",
  },
  {
    title: "API Keys (Gemini / Groq)",
    location: "Sidebar → Settings → AI Providers",
    page: "settings",
    summary: "Save your own Gemini or Groq API key. Chat forwards it securely on every request and falls back automatically if server quota (429) hits.",
    keywords: "api key gemini groq quota 429 400 403 error",
  },
  {
    title: "Kali Linux & Windows Desktop Helper",
    location: "Sidebar → 05. Linux Desktop",
    page: "linux",
    summary: "Pair the local helper (127.0.0.1:8765) for apps, screen lock, screenshot, media controls, file management, and desktop restart/power off.",
    keywords: "linux kali windows helper install token 8765 restart lock power",
  },
  {
    title: "Memory Vault & Notes",
    location: "Sidebar → Memory",
    page: "memory",
    summary: "Saved preferences, personal context, and quick notes added via 'Note likho: ...' voice/chat commands.",
    keywords: "memory notes yaad rakho save",
  },
  {
    title: "Plugins & Google Workspace",
    location: "Sidebar → Plugins",
    page: "plugins",
    summary: "Connect Gmail, Calendar, Drive, Docs, Sheets, Tasks, Cloud SQL, or custom tools. All tool schemas are validated as OBJECT type.",
    keywords: "plugins google workspace gmail calendar drive",
  },
];

const TROUBLESHOOTING_ITEMS = [
  {
    title: "HTTP 400 'only allowed for OBJECT type'",
    cause: "Plugin tool declarations previously sent string type instead of OBJECT type.",
    fix: "Fixed in plugin & server tool serializers. Refresh the app once so the new bundle loads.",
  },
  {
    title: "HTTP 403 on Chat (while Voice works)",
    cause: "Reverse proxy Origin vs Host header mismatch triggered CSRF block on POST /api/chat/stream.",
    fix: "Fixed in server origin protection to trust X-Forwarded-Host, APP_URL, and browser same-origin headers.",
  },
  {
    title: "HTTP 429 / Quota Exceeded",
    cause: "Shared or exhausted API key hit its rate/quota limit.",
    fix: "Open Settings → AI Providers, save a fresh Gemini or Groq key, or pick Flash-Lite / Fast mode. Chat now auto-falls back to your device key.",
  },
  {
    title: "Floating Orb / Multiple Duplicate Tabs",
    cause: "Desktop helper auto-opened mini-orb and fallback URL on every activation burst.",
    fix: "Mini-orb now defaults OFF with strict singleton + 15–20s cooldown. Restart your local desktop-helper/mayra_desktop.py to apply.",
  },
];

export const DocumentationHubView: React.FC<DocumentationHubViewProps> = ({
  onNavigate,
  onRunCommand,
}) => {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filteredFeatures = useMemo(
    () =>
      FEATURE_MAP.filter(
        (f) =>
          !q ||
          f.title.toLowerCase().includes(q) ||
          f.location.toLowerCase().includes(q) ||
          f.summary.toLowerCase().includes(q) ||
          f.keywords.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredAutomations = useMemo(
    () =>
      HANDS_FREE_AUTOMATIONS.filter(
        (a) =>
          !q ||
          a.title.toLowerCase().includes(q) ||
          a.hindiTitle.toLowerCase().includes(q) ||
          a.commandExample.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.triggerKeywords.some((k) => k.toLowerCase().includes(q))
      ),
    [q]
  );

  const filteredAgents = useMemo(
    () =>
      BUILTIN_AGENTS.filter(
        (ag) =>
          !q ||
          ag.name.toLowerCase().includes(q) ||
          (ag.codename || "").toLowerCase().includes(q) ||
          (ag.workSummary || ag.description).toLowerCase().includes(q)
      ),
    [q]
  );

  return (
    <div className="space-y-4 overflow-y-auto h-full pr-1">
      {/* Header & Search */}
      <div className="mayra-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
              <BookOpen className="w-5 h-5" style={{ color: "var(--m-accent)" }} />
              <span>MAYRA AI — Documentation &amp; Feature Guide</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--m-muted)" }}>
              Kaun sa feature kahan hai, kaise use karein, 10 hands-free automations, Multi-Agent map, aur troubleshooting — sab ek jagah.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("agents_hub")}
              className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Open Multi-Agent Hub</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="mayra-panel px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Clap Mode</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--m-muted)" }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documentation (e.g. clap, restart, multi-agent, sakura, mute, api key, 400)..."
            className="mayra-input w-full pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Feature Map */}
      <section className="mayra-card p-5 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
          <Sparkles className="w-4 h-4" />
          <span>1. Feature Map — Kaun sa option kahan hai?</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredFeatures.map((item) => (
            <div key={item.title} className="mayra-panel p-3.5 rounded-xl flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="text-xs font-bold" style={{ color: "var(--m-text)" }}>
                  {item.title}
                </div>
                <div className="text-[10px] font-semibold" style={{ color: "var(--m-accent)" }}>
                  {item.location}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  {item.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(item.page)}
                className="self-start mayra-card px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>Open</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 10 Hands-Free Zero-Click Automations */}
      <section className="mayra-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Zap className="w-4 h-4" />
            <span>2. 10 Hands-Free Zero-Click Automations (Click to Try)</span>
          </h3>
          <span className="text-[10px]" style={{ color: "var(--m-muted)" }}>
            Voice ya Active Chat mein seedha bolo/likho
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredAutomations.map((auto, idx) => (
            <div key={auto.id} className="mayra-panel p-3.5 rounded-xl flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: "var(--m-text)" }}>
                    {idx + 1}. {auto.title}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      auto.requiresHelper
                        ? "bg-amber-500 text-slate-950"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {auto.requiresHelper ? "Desktop Helper" : "Instant Built-in"}
                  </span>
                </div>
                <div className="text-[10px] font-semibold" style={{ color: "var(--m-accent)" }}>
                  {auto.hindiTitle}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                  {auto.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <code className="mayra-card px-2 py-0.5 text-[10px] font-mono-tabular">
                  &quot;{auto.commandExample}&quot;
                </code>
                <button
                  type="button"
                  onClick={() => onRunCommand(auto.commandExample.split(" / ")[0])}
                  className="mayra-accent-btn px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                >
                  Run Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Power-ON & Hardware Note */}
      <section className="mayra-card p-5 space-y-2.5 border" style={{ borderColor: "var(--m-accent)" }}>
        <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-text)" }}>
          <Power className="w-4 h-4 text-rose-500" />
          <span>3. Desktop Power Off / Restart &amp; Power ON Truth</span>
        </h3>
        <div className="text-xs space-y-1.5 leading-relaxed" style={{ color: "var(--m-muted)" }}>
          <p>
            <strong style={{ color: "var(--m-text)" }}>Power Off &amp; Restart:</strong> Chat/Voice mein{" "}
            <code>&quot;desktop ko restart karo&quot;</code> ya <code>&quot;pc band karo&quot;</code> bolo → safe confirmation card aayega → confirm karte hi local Desktop Helper Linux (<code>systemctl</code>) ya Windows (<code>shutdown</code>) par command run karega.
          </p>
          <p className="flex items-start gap-1.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--m-accent)" }} />
            <span>
              <strong style={{ color: "var(--m-text)" }}>Important hardware limit:</strong> Jab PC poori tarah <strong>POWERED OFF</strong> ho to OS aur microphone band rehte hain, isliye clapping se dead PC on nahi ho sakta. Iske liye hardware <strong>Wake-on-LAN (WoL)</strong>, BIOS power-on timer/keyboard wake, ya smart plug use karna padta hai. Standby/Sleep ya khule hue PC par Clap/Voice activation 100% kaam karta hai.
            </span>
          </p>
        </div>
      </section>

      {/* Multi-Agent Roster */}
      <section className="mayra-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
            <Bot className="w-4 h-4" />
            <span>4. Multi-Agent Team (Led by MAYRA)</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigate("agents_hub")}
            className="mayra-panel px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
          >
            Customize Agents
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredAgents.map((ag) => (
            <div key={ag.id} className="mayra-panel p-3 rounded-xl space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: ag.badgeColor || "var(--m-accent)" }}
                >
                  {ag.codename || ag.role}
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--m-text)" }}>
                  {ag.isLeader ? "Supreme Leader" : ag.role}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {ag.workSummary || ag.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Troubleshooting */}
      <section className="mayra-card p-5 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--m-accent)" }}>
          <ShieldCheck className="w-4 h-4" />
          <span>5. Error Fixes &amp; Quick Troubleshooting</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TROUBLESHOOTING_ITEMS.map((item) => (
            <div key={item.title} className="mayra-panel p-3.5 rounded-xl space-y-1">
              <div className="text-xs font-bold" style={{ color: "var(--m-text)" }}>
                {item.title}
              </div>
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                <strong>Cause:</strong> {item.cause}
              </div>
              <div className="text-[11px]" style={{ color: "var(--m-text)" }}>
                <strong>Fix:</strong> {item.fix}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]" style={{ color: "var(--m-muted)" }}>
          <Mic className="w-3.5 h-3.5" />
          <span>Voice / Clap tip: Desktop helper update ke baad</span>
          <code className="mayra-panel px-1.5 py-0.5 font-mono-tabular flex items-center gap-1">
            <Terminal className="w-3 h-3" />
            python3 desktop-helper/mayra_desktop.py
          </code>
          <span>dobara restart karein.</span>
        </div>
      </section>
    </div>
  );
};
