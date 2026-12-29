import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  MousePointer2,
  Shield,
  ShoppingBag,
  Terminal,
  Youtube,
} from "lucide-react";

export interface VisualExplainerPayload {
  kind: "shopping" | "linux_fs" | "windows_fs" | "networking" | "security" | "japan" | "web_visual";
  query: string;
  title: string;
  subtitle: string;
}

interface LiveVisualItem {
  id: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  url: string;
  source: string;
}

export function detectVisualExplainer(text: string): VisualExplainerPayload | null {
  const q = text.trim().toLowerCase();
  if (!q || q.length < 4) return null;

  // Shopping / product show requests ("shoes dikhao", "show me laptops", etc.)
  const shopMatch = q.match(
    /\b(shoes?|sneakers?|joota|joote|laptops?|phones?|mobile|headphones?|earbuds?|watches?|ghadi|keyboard|mouse|monitor|jacket|t-?shirt|shirt|bag|backpack|chair|camera|tablet|hoodie)\b/
  );
  if (shopMatch && /\b(dikhao|dikha|show|photo|image|pic|search|khareed|buy|price|best|sasta|recommend)\b/.test(q)) {
    const item = shopMatch[1];
    return {
      kind: "shopping",
      query: q.replace(/\b(mujhe|please|dikhao|dikha|show|me|karo|bhai|yaar|photo|image|pic)\b/g, "").trim() || item,
      title: `Visual Product Finder: ${item.charAt(0).toUpperCase() + item.slice(1)}`,
      subtitle: "Compare live photos, ratings & prices directly on Flipkart, Amazon & Google Images",
    };
  }

  // Linux filesystem visual explainer
  if (/\blinux\b/.test(q) && /\b(file\s*system|directory|folder|structure|samajh|nahi\s+samajh|diagram|photo|tree|fhs|explain)\b/.test(q)) {
    return {
      kind: "linux_fs",
      query: "Linux filesystem hierarchy",
      title: "Linux Filesystem Hierarchy (Visual Map)",
      subtitle: "Everything in Linux starts from root / — click any folder concept below to explore",
    };
  }

  // Windows filesystem visual explainer
  if (/\bwindows\b/.test(q) && /\b(file\s*system|directory|folder|structure|c\s+drive|samajh|diagram|explain)\b/.test(q)) {
    return {
      kind: "windows_fs",
      query: "Microsoft Windows file system",
      title: "Windows Filesystem Structure (C:\\ Map)",
      subtitle: "How Windows separates OS binaries, user profiles, apps, and hidden AppData",
    };
  }

  // Networking OSI / TCP-IP visual explainer
  if (/\b(osi\s+model|networking|tcp\s*\/?\s*ip|network\s+layers|how\s+internet\s+works)\b/.test(q)) {
    return {
      kind: "networking",
      query: "OSI model",
      title: "OSI 7-Layer Networking Stack",
      subtitle: "Visual data journey from physical cables all the way to browser apps",
    };
  }

  // Cybersecurity visual explainer
  if (/\b(cyber\s*security|security\s+kaise|firewall\s+kaise|cia\s+triad|hacking\s+basics)\b/.test(q)) {
    return {
      kind: "security",
      query: "Computer security",
      title: "Cybersecurity Defense Architecture",
      subtitle: "How Confidentiality, Integrity, Availability & Firewalls protect real systems",
    };
  }

  // Japan visual explainer
  if (/\bjapan\b/.test(q) && /\b(dikhao|photo|image|culture|kyoto|tokyo|ramen|festival|dream|samjhao)\b/.test(q)) {
    return {
      kind: "japan",
      query: "Japan culture Kyoto Tokyo",
      title: "Japan Culture & JLPT N5 Visual Preview",
      subtitle: "Open the full My Dream — Japan hub for 103 Kanji, Kana, songs & middle-class roadmap",
    };
  }

  // General real-image web visual search ("taj mahal dikhao", "show me black hole", "search quantum computer", "explain photosynthesis")
  if (/\b(dikhao|dikha|photo|photos|image|images|pic|picture|search\s+about|wikipedia|samjhao)\b/.test(q)) {
    const cleaned = q
      .replace(/\b(mujhe|please|dikhao|dikha|show|me|karo|bhai|yaar|photo|photos|image|images|pic|picture|search|about|wikipedia|samjhao|ka|ki|ke|ek|ye|yeh)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 2) {
      return {
        kind: "web_visual",
        query: cleaned,
        title: `Visual Search: ${cleaned.charAt(0).toUpperCase() + cleaned.slice(1)}`,
        subtitle: "Live images, summaries & official links with MAYRA AI Cursor guidance",
      };
    }
  }

  // Auto-visual explanations for factual/educational questions ("what is black hole", "taj mahal kya hai", "who is einstein")
  const isCommandOrGreeting =
    /^(hi|hello|hey|hii+|namaste|ok|okay|thanks|thank you|bye|good|stop|pause|resume|mute|unmute|dance|wave|spin|jump|open|kholo|type|likho|close|hide|band)\b/.test(q);
  if (
    !isCommandOrGreeting &&
    q.length >= 8 &&
    q.length <= 120 &&
    /\b(what\s+is|what\s+are|who\s+is|where\s+is|how\s+does|how\s+do|explain|tell\s+me\s+about|history\s+of|kya\s+hai|kya\s+hota|kaun\s+hai|kahan\s+hai|kaise\s+kaam|ke\s+bare\s+mein|batao)\b/.test(q)
  ) {
    const cleaned = q
      .replace(/\b(what\s+is|what\s+are|who\s+is|where\s+is|how\s+does|how\s+do|explain|tell\s+me\s+about|history\s+of|kya\s+hai|kya\s+hota\s+hai|kya\s+hota|kaun\s+hai|kahan\s+hai|kaise\s+kaam\s+karta\s+hai|kaise\s+kaam|ke\s+bare\s+mein|batao|mujhe|please|a|an|the|hai|mein|ka|ki|ke)\b/g, " ")
      .replace(/[?!.,]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 3 && cleaned.split(" ").length <= 6) {
      return {
        kind: "web_visual",
        query: cleaned,
        title: `Visual Answer: ${cleaned.charAt(0).toUpperCase() + cleaned.slice(1)}`,
        subtitle: "Automatic image cards & quick facts fetched live for easier understanding",
      };
    }
  }

  return null;
}

function openSafe(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const LINUX_NODES = [
  { path: "/", role: "Root — top of every file & device", color: "#38bdf8" },
  { path: "/bin & /usr/bin", role: "Essential commands (ls, cat, grep, python3)", color: "#34d399" },
  { path: "/etc", role: "System configs (fstab, sshd, network, passwd)", color: "#fbbf24" },
  { path: "/home", role: "Personal user folders (/home/aditya/Downloads)", color: "#a78bfa" },
  { path: "/var", role: "Logs, caches, web servers, databases", color: "#fb7185" },
  { path: "/tmp", role: "Temporary scratch files (cleared on reboot)", color: "#94a3b8" },
  { path: "/dev & /proc", role: "Hardware devices & live RAM/CPU kernel info", color: "#f97316" },
  { path: "/root", role: "Administrator (superuser) home folder", color: "#ef4444" },
];

const WINDOWS_NODES = [
  { path: "C:\\Windows\\System32", role: "Core OS binaries, DLLs & drivers (don't delete!)", color: "#ef4444" },
  { path: "C:\\Program Files", role: "Installed 64-bit desktop apps (Chrome, VS Code)", color: "#38bdf8" },
  { path: "C:\\Users\\<Name>", role: "Your Desktop, Documents, Downloads, Pictures", color: "#a78bfa" },
  { path: "AppData (Hidden)", role: "App settings, caches, browser profiles (Local/Roaming)", color: "#fbbf24" },
  { path: "C:\\ProgramData", role: "Shared config/data used by all user accounts", color: "#34d399" },
  { path: "Registry (regedit)", role: "Centralized Windows configuration database", color: "#fb7185" },
];

const OSI_LAYERS = [
  { num: 7, name: "Application", proto: "HTTP, DNS, SSH, SMTP", pct: 100, color: "#38bdf8" },
  { num: 6, name: "Presentation", proto: "TLS/SSL, JSON, JPEG", pct: 92, color: "#60a5fa" },
  { num: 5, name: "Session", proto: "Sockets, Auth Tokens", pct: 84, color: "#818cf8" },
  { num: 4, name: "Transport", proto: "TCP (reliable) / UDP (fast)", pct: 76, color: "#a78bfa" },
  { num: 3, name: "Network", proto: "IP, Routers, ICMP", pct: 68, color: "#c084fc" },
  { num: 2, name: "Data Link", proto: "MAC Address, Switches, Wi-Fi", pct: 60, color: "#f472b6" },
  { num: 1, name: "Physical", proto: "Fiber, Ethernet Cables, Radio", pct: 52, color: "#fb7185" },
];

export const VisualExplainerCard: React.FC<{
  payload: VisualExplainerPayload;
  onOpenJapan?: () => void;
}> = ({ payload, onOpenJapan }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [liveItems, setLiveItems] = useState<LiveVisualItem[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const encQ = useMemo(() => encodeURIComponent(payload.query), [payload.query]);

  useEffect(() => {
    let active = true;
    const shouldFetch = payload.kind === "web_visual" || payload.kind === "shopping";
    if (!shouldFetch) return;
    setLoadingLive(true);
    const fetchDirectWikipedia = async (): Promise<LiveVisualItem[]> => {
      const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(payload.query)}&gsrlimit=4&prop=pageimages|extracts|info&piprop=thumbnail&pithumbsize=560&exintro=1&explaintext=1&exchars=240&inprop=url&format=json&origin=*`;
      const wpRes = await fetch(url);
      if (!wpRes.ok) return [];
      const data = (await wpRes.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid?: number;
              title?: string;
              extract?: string;
              fullurl?: string;
              index?: number;
              thumbnail?: { source?: string };
            }
          >;
        };
      };
      return Object.values(data.query?.pages || {})
        .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
        .slice(0, 4)
        .map((p) => ({
          id: String(p.pageid || p.title || Math.random()),
          title: String(p.title || payload.query),
          summary: String(p.extract || "").trim(),
          imageUrl: p.thumbnail?.source || null,
          url:
            p.fullurl ||
            `https://en.wikipedia.org/wiki/${encodeURIComponent(String(p.title || payload.query))}`,
          source: "Wikipedia",
        }));
    };
    (async () => {
      try {
        const res = await fetch(`/api/visual-search?q=${encodeURIComponent(payload.query)}`);
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = (await res.json()) as { ok?: boolean; items?: LiveVisualItem[] };
          if (active && data?.ok && Array.isArray(data.items) && data.items.length > 0) {
            setLiveItems(data.items);
            return;
          }
        }
        const direct = await fetchDirectWikipedia();
        if (active) setLiveItems(direct);
      } catch {
        try {
          const direct = await fetchDirectWikipedia();
          if (active) setLiveItems(direct);
        } catch {
          if (active) setLiveItems([]);
        }
      } finally {
        if (active) setLoadingLive(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [payload.kind, payload.query]);

  const handlePointCursorHere = (customLabel?: string) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent("mayra:visual-point", {
        detail: {
          x: Math.round(rect.left + Math.min(rect.width * 0.5, 220)),
          y: Math.round(rect.top + Math.min(rect.height * 0.35, 90)),
          rect: {
            x: Math.round(rect.left),
            y: Math.round(rect.top),
            width: Math.round(Math.min(rect.width, 520)),
            height: Math.round(Math.min(rect.height, 260)),
          },
          label: customLabel || payload.title,
        },
      })
    );
  };

  return (
    <div
      ref={cardRef}
      className="mt-3 rounded-xl border overflow-hidden"
      style={{
        borderColor: "var(--m-border)",
        backgroundColor: "rgba(10, 14, 24, 0.78)",
      }}
    >
      <div
        className="px-4 py-2.5 border-b flex items-center justify-between gap-3"
        style={{ borderColor: "var(--m-border)" }}
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white flex items-center gap-2 truncate">
            {payload.kind === "shopping" ? (
              <ShoppingBag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : payload.kind === "security" ? (
              <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : payload.kind === "networking" ? (
              <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            ) : payload.kind === "web_visual" ? (
              <Globe className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : (
              <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            )}
            <span className="truncate">{payload.title}</span>
          </div>
          <div className="text-[11px] text-slate-400 truncate mt-0.5">{payload.subtitle}</div>
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          {(payload.kind === "shopping" || payload.kind === "web_visual") && (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("mayra:open-showcase", {
                    detail: {
                      query: payload.query,
                      mode: payload.kind === "shopping" ? "shopping" : "visual",
                    },
                  })
                )
              }
              className="px-2.5 py-1 rounded-md border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-[10px] font-semibold text-amber-100 flex items-center gap-1 cursor-pointer transition-colors"
              title="Open autonomous scroll & AI Cursor product tour"
            >
              <ShoppingBag className="w-3 h-3" />
              <span>Interactive Tour</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handlePointCursorHere(payload.title)}
            className="shrink-0 px-2.5 py-1 rounded-md border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-[10px] font-semibold text-sky-100 flex items-center gap-1 cursor-pointer transition-colors"
            title="Glide MAYRA AI Cursor to highlight this card"
          >
            <MousePointer2 className="w-3 h-3" />
            <span>Point Cursor</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-3">
        {(payload.kind === "web_visual" || payload.kind === "shopping") && (
          <div>
            {loadingLive ? (
              <div className="text-[11px] text-slate-400 py-2">Loading live images &amp; sources...</div>
            ) : liveItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {liveItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden flex flex-col"
                  >
                    {item.imageUrl && (
                      <div className="relative aspect-[16/9] bg-slate-900 overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-semibold text-white line-clamp-1">
                          {item.title}
                        </div>
                        {item.summary && (
                          <p className="text-[11px] text-slate-300 leading-snug line-clamp-2 mt-0.5">
                            {item.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-300 hover:underline"
                        >
                          <span>Open {item.source}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handlePointCursorHere(item.title)}
                          className="text-[10px] text-slate-400 hover:text-sky-200 cursor-pointer"
                        >
                          Point
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : payload.kind === "web_visual" ? (
              <div className="text-[11px] text-slate-400 py-1">
                No direct thumbnail preview returned — use the live buttons below to view photos &amp; websites.
              </div>
            ) : null}
          </div>
        )}

        {payload.kind === "linux_fs" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LINUX_NODES.map((n, i) => (
              <button
                key={n.path}
                type="button"
                onClick={() => setSelectedIdx(i)}
                className="text-left p-2.5 rounded-lg border transition-colors cursor-pointer"
                style={{
                  borderColor: selectedIdx === i ? n.color : "rgba(255,255,255,0.08)",
                  backgroundColor: selectedIdx === i ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.02)",
                }}
              >
                <div className="font-mono text-xs font-bold" style={{ color: n.color }}>
                  {n.path}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{n.role}</div>
              </button>
            ))}
          </div>
        )}

        {payload.kind === "windows_fs" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {WINDOWS_NODES.map((n) => (
              <div
                key={n.path}
                className="p-2.5 rounded-lg border border-white/10 bg-white/[0.02]"
              >
                <div className="font-mono text-xs font-bold" style={{ color: n.color }}>
                  {n.path}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{n.role}</div>
              </div>
            ))}
          </div>
        )}

        {payload.kind === "networking" && (
          <div className="space-y-1.5">
            {OSI_LAYERS.map((l) => (
              <div key={l.num} className="flex items-center gap-2 text-[11px]">
                <span className="w-5 font-mono font-bold text-slate-400 tabular-nums">L{l.num}</span>
                <div className="flex-1 h-7 rounded-md overflow-hidden bg-white/5 relative flex items-center">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${l.pct}%`, backgroundColor: `${l.color}28`, borderRight: `2px solid ${l.color}` }}
                  />
                  <div className="absolute inset-0 px-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{l.name}</span>
                    <span className="text-slate-300 truncate">{l.proto}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {payload.kind === "security" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { name: "Confidentiality", desc: "AES/TLS encryption + Auth keeps secrets hidden from attackers.", pct: 95, color: "#38bdf8" },
              { name: "Integrity", desc: "SHA-256 hashes & signatures guarantee data wasn't tampered.", pct: 90, color: "#34d399" },
              { name: "Availability", desc: "Backups, rate-limiting & DDoS shields keep systems online.", pct: 85, color: "#fbbf24" },
            ].map((p) => (
              <div key={p.name} className="p-3 rounded-lg border border-white/10 bg-white/[0.03] space-y-1.5">
                <div className="text-xs font-semibold" style={{ color: p.color }}>{p.name}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{p.desc}</p>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${p.pct}%`, backgroundColor: p.color }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {payload.kind === "japan" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { img: "/images/japan_kyoto_hero.jpg", label: "Kyoto & Fuji" },
              { img: "/images/japan_culture_street.jpg", label: "Tokyo Life" },
              { img: "/images/japan_food_tradition.jpg", label: "Ramen Etiquette" },
              { img: "/images/japan_festival_matsuri.jpg", label: "Matsuri Festival" },
            ].map((card) => (
              <div key={card.label} className="relative rounded-lg overflow-hidden aspect-[4/3] bg-slate-900">
                <img src={card.img} alt={card.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2">
                  <span className="text-[11px] font-semibold text-white">{card.label}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Quick Live Photo / Shopping / Video Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => openSafe(`https://www.google.com/search?tbm=isch&q=${encQ}`)}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ImageIcon className="w-3.5 h-3.5 text-sky-300" />
            <span>Open Live Photos</span>
          </button>
          <button
            type="button"
            onClick={() => openSafe(`https://www.google.com/search?q=${encQ}`)}
            className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-semibold text-sky-100 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Open Web Results</span>
          </button>
          {payload.kind === "shopping" && (
            <>
              <button
                type="button"
                onClick={() => openSafe(`https://www.flipkart.com/search?q=${encQ}`)}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/30 text-[11px] font-semibold text-amber-100 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Search Flipkart</span>
              </button>
              <button
                type="button"
                onClick={() => openSafe(`https://www.amazon.in/s?k=${encQ}`)}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/30 text-[11px] font-semibold text-emerald-100 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Search Amazon</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => openSafe(`https://www.youtube.com/results?search_query=${encQ}`)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-[11px] font-semibold text-rose-100 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Youtube className="w-3.5 h-3.5" />
            <span>Watch Videos</span>
          </button>
          {payload.kind === "japan" && onOpenJapan && (
            <button
              type="button"
              onClick={onOpenJapan}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              Open Full Japan Hub
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
