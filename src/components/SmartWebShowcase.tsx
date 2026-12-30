import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  MousePointer2,
  Pause,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Volume2,
  X,
  Youtube,
} from "lucide-react";

export interface ShowcaseStoreLink {
  label: string;
  url: string;
  kind: string;
}

export interface ShowcaseItem {
  id: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  url: string;
  source: string;
  highlights?: string[];
  storeLinks?: ShowcaseStoreLink[];
}

export interface SmartShowcaseState {
  open: boolean;
  query: string;
  mode: "shopping" | "visual";
}

interface SmartWebShowcaseProps {
  state: SmartShowcaseState | null;
  onClose: () => void;
  onSpeak?: (text: string) => void;
  onChangeQuery?: (nextQuery: string, mode: "shopping" | "visual") => void;
}

function openExternalSafe(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return;
    const a = document.createElement("a");
    a.href = parsed.toString();
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    // Ignore invalid URL
  }
}

function dispatchCursorToEl(el: HTMLElement | null, label: string) {
  if (!el) return;
  try {
    el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  } catch {
    // Ignore scroll errors
  }
  window.setTimeout(() => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    window.dispatchEvent(
      new CustomEvent("mayra:visual-point", {
        detail: {
          x: Math.round(rect.left + rect.width * 0.5),
          y: Math.round(rect.top + Math.min(rect.height * 0.45, 90)),
          rect: {
            x: Math.round(rect.left),
            y: Math.round(rect.top),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          },
          label: label.slice(0, 44),
        },
      })
    );
  }, 240);
}

export const SmartWebShowcase: React.FC<SmartWebShowcaseProps> = ({
  state,
  onClose,
  onSpeak,
  onChangeQuery,
}) => {
  const [items, setItems] = useState<ShowcaseItem[]>([]);
  const [topStoreLinks, setTopStoreLinks] = useState<ShowcaseStoreLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [statusStep, setStatusStep] = useState<string>("Ready");
  const [autoTour, setAutoTour] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");
  const [cartConfirmState, setCartConfirmState] = useState<"idle" | "added" | "skipped">("idle");
  const [understoodState, setUnderstoodState] = useState<"idle" | "yes" | "no">("idle");
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const spokenIdsRef = useRef<Set<string>>(new Set());

  const query = state?.query?.trim() || "";
  const mode = state?.mode || "shopping";
  const activeItem = items[activeIdx] || null;

  useEffect(() => {
    if (query) setSearchDraft(query);
  }, [query]);

  // Fetch live images & summaries whenever query changes
  useEffect(() => {
    if (!state?.open || !query) return;
    let alive = true;
    setLoading(true);
    setItems([]);
    setActiveIdx(0);
    setDetailOpen(false);
    setAutoTour(false);
    setStatusStep(`Searching "${query}"...`);
    spokenIdsRef.current.clear();

    const fallbackWiki = async (): Promise<ShowcaseItem[]> => {
      const wpUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6&prop=pageimages|extracts|info&piprop=thumbnail&pithumbsize=640&exintro=1&explaintext=1&exchars=320&inprop=url&format=json&origin=*`;
      const res = await fetch(wpUrl);
      if (!res.ok) return [];
      const data = (await res.json()) as {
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
        .slice(0, 6)
        .map((p) => {
          const title = String(p.title || query);
          const enc = encodeURIComponent(title);
          return {
            id: `wp-${String(p.pageid || title)}`,
            title,
            summary: String(p.extract || `Visual details for ${title}.`).trim(),
            imageUrl: p.thumbnail?.source || null,
            url: p.fullurl || `https://en.wikipedia.org/wiki/${enc}`,
            source: "Wikipedia",
            storeLinks:
              mode === "shopping"
                ? [
                    { label: "Flipkart", url: `https://www.flipkart.com/search?q=${enc}`, kind: "flipkart" },
                    { label: "Amazon", url: `https://www.amazon.in/s?k=${enc}`, kind: "amazon" },
                    { label: "Myntra", url: `https://www.myntra.com/${enc.replace(/%20/g, "-")}`, kind: "myntra" },
                    { label: "Google Images", url: `https://www.google.com/search?tbm=isch&q=${enc}`, kind: "images" },
                  ]
                : undefined,
          };
        });
    };

    (async () => {
      try {
        const res = await fetch(
          `/api/visual-search?q=${encodeURIComponent(query)}&mode=${encodeURIComponent(mode)}`
        );
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = (await res.json()) as {
            ok?: boolean;
            items?: ShowcaseItem[];
            storeLinks?: ShowcaseStoreLink[];
          };
          if (alive && data?.items && data.items.length > 0) {
            setItems(data.items);
            setTopStoreLinks(data.storeLinks || []);
            setStatusStep(`Found ${data.items.length} results · Scanning option 1...`);
            return;
          }
        }
        const wiki = await fallbackWiki();
        if (alive) {
          setItems(wiki);
          setStatusStep(
            wiki.length > 0
              ? `Found ${wiki.length} results · Scanning option 1...`
              : "Direct web store links ready below."
          );
        }
      } catch {
        const wiki = await fallbackWiki().catch(() => []);
        if (alive) {
          setItems(wiki);
          setStatusStep(
            wiki.length > 0 ? `Found ${wiki.length} results · Scanning option 1...` : "Use store links below."
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [state?.open, query, mode]);

  const focusAndOpenItem = useCallback(
    (idx: number, speakNow: boolean) => {
      if (items.length === 0) return;
      const wrapped = ((idx % items.length) + items.length) % items.length;
      setActiveIdx(wrapped);
      const item = items[wrapped];
      setStatusStep(`Scrolling to option ${wrapped + 1}/${items.length}: ${item.title}`);

      // Step 1: Glide AI cursor to the card in the scrollable strip
      window.setTimeout(() => {
        dispatchCursorToEl(
          cardRefs.current[wrapped] || null,
          `Checking ${wrapped + 1}/${items.length}: ${item.title}`
        );
      }, 80);

      // Step 2: Open detailed view & shift AI cursor onto the details panel
      window.setTimeout(() => {
        setDetailOpen(true);
        setStatusStep(`Opened details (${wrapped + 1}/${items.length}): ${item.title}`);
        window.setTimeout(() => {
          dispatchCursorToEl(detailRef.current, `Opened: ${item.title}`);
        }, 160);
      }, 650);

      setCartConfirmState("idle");
      setUnderstoodState("idle");

      // Step 3: Speak concise natural explanation out loud
      if (speakNow && onSpeak && !spokenIdsRef.current.has(`${item.id}-${Date.now().toString().slice(0, -4)}`)) {
        spokenIdsRef.current.add(item.id);
        const shortSummary = (item.summary || "").replace(/\s+/g, " ").slice(0, 175);
        const followUpPrompt =
          mode === "shopping"
            ? " Cart mein add karun? Main buy ya pay kabhi nahi karungi."
            : " Samajh aaya? Agar nahi toh 'naya example' bolo.";
        const nextHint =
          items.length > 1 ? " Agla dekhne ke liye 'dusra dikhao' bolo." : "";
        onSpeak(`Option ${wrapped + 1}: ${item.title}. ${shortSummary}${followUpPrompt}${nextHint}`);
      }
    },
    [items, onSpeak, mode]
  );

  // Automatic first tour step once results load
  useEffect(() => {
    if (!state?.open || loading || items.length === 0) return;
    const t = window.setTimeout(() => {
      focusAndOpenItem(0, true);
    }, 320);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.open, loading, items.length, query]);

  // Auto-tour mode: cycle through options automatically every 6.5s
  useEffect(() => {
    if (!autoTour || !state?.open || items.length < 2) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => {
        const next = (prev + 1) % items.length;
        focusAndOpenItem(next, true);
        return next;
      });
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoTour, state?.open, items.length, focusAndOpenItem]);

  // Listen to voice/chat navigation commands ("dusra dikhao", "next", "pichla", "open karo", "detail batao", "auto tour")
  useEffect(() => {
    if (!state?.open) return;
    const onNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{
        dir?: "next" | "prev" | "open" | "flipkart" | "amazon" | "myntra" | "images" | "detail" | "autotour" | "stop_tour" | "example";
      }>).detail;
      if (!detail?.dir) return;
      if (detail.dir === "next") {
        setAutoTour(false);
        focusAndOpenItem(activeIdx + 1, true);
      } else if (detail.dir === "prev") {
        setAutoTour(false);
        focusAndOpenItem(activeIdx - 1, true);
      } else if (detail.dir === "detail" && activeItem) {
        setDetailOpen(true);
        dispatchCursorToEl(detailRef.current, `Details: ${activeItem.title}`);
        onSpeak?.(`${activeItem.title}. ${activeItem.summary.slice(0, 260)}`);
      } else if (detail.dir === "example" && activeItem) {
        setUnderstoodState("no");
        onSpeak?.(`Simple example: ${activeItem.title} ko roz ki zindagi ki tarah socho — ${activeItem.summary.slice(0, 210)}. Ab samajh aaya?`);
      } else if (detail.dir === "autotour") {
        setAutoTour(true);
        onSpeak?.("Auto tour chalu kar diya hai. Main ek ek option scroll karke dikhaungi.");
      } else if (detail.dir === "stop_tour") {
        setAutoTour(false);
      } else if (detail.dir === "open" && activeItem) {
        const preferred =
          activeItem.storeLinks?.[0]?.url || activeItem.url;
        openExternalSafe(preferred);
        onSpeak?.(`${activeItem.title} website open kar di hai.`);
      } else if (
        (detail.dir === "flipkart" ||
          detail.dir === "amazon" ||
          detail.dir === "myntra" ||
          detail.dir === "images") &&
        (activeItem || query)
      ) {
        const links = activeItem?.storeLinks || topStoreLinks;
        const hit = links.find((l) => l.kind === detail.dir);
        if (hit) {
          openExternalSafe(hit.url);
          onSpeak?.(`${hit.label} par ${activeItem?.title || query} open kar diya hai.`);
        }
      }
    };
    window.addEventListener("mayra:showcase-nav", onNav);
    return () => window.removeEventListener("mayra:showcase-nav", onNav);
  }, [state?.open, activeIdx, activeItem, focusAndOpenItem, onSpeak, query, topStoreLinks]);

  const fallbackStoreButtons = useMemo<ShowcaseStoreLink[]>(() => {
    if (topStoreLinks.length > 0) return topStoreLinks;
    const enc = encodeURIComponent(query || "shoes");
    return [
      { label: "Flipkart", url: `https://www.flipkart.com/search?q=${enc}`, kind: "flipkart" },
      { label: "Amazon", url: `https://www.amazon.in/s?k=${enc}`, kind: "amazon" },
      { label: "Myntra", url: `https://www.myntra.com/${enc.replace(/%20/g, "-")}`, kind: "myntra" },
      { label: "Google Images", url: `https://www.google.com/search?tbm=isch&q=${enc}`, kind: "images" },
      { label: "YouTube Reviews", url: `https://www.youtube.com/results?search_query=${enc}%20review`, kind: "youtube" },
    ];
  }, [topStoreLinks, query]);

  if (!state?.open) return null;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchDraft.trim();
    if (!cleaned) return;
    onChangeQuery?.(cleaned, mode);
  };

  return (
    <div
      className="fixed bottom-4 right-4 z-[135] w-[min(94vw,680px)] max-h-[82vh] flex flex-col rounded-2xl border border-sky-400/40 bg-[#090d16]/95 backdrop-blur-xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
      role="dialog"
      aria-label="MAYRA Smart Web Showcase"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-sky-500/15 via-slate-900/60 to-amber-500/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            {mode === "shopping" ? (
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
            )}
            <span className="truncate">MAYRA Smart Visual Tour · {query}</span>
          </div>
          <div className="text-[11px] text-sky-200/85 truncate flex items-center gap-1.5 mt-0.5">
            {loading ? (
              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
            ) : (
              <MousePointer2 className="w-3 h-3 text-sky-300 shrink-0" />
            )}
            <span>{statusStep}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAutoTour(false);
            onClose();
          }}
          className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          aria-label="Close Smart Showcase"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Inline Search Bar */}
      <form onSubmit={submitSearch} className="px-4 pt-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Search anything (e.g. Nike running shoes, earbuds, laptop...)"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
          />
        </div>
        <button
          type="submit"
          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Scrollable Results & Active Detail View */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-300 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
            <span>Searching live images &amp; details for "{query}"...</span>
          </div>
        ) : items.length > 0 ? (
          <>
            {/* Scrollable Card Strip */}
            <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x">
              {items.map((item, idx) => {
                const selected = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => {
                      setAutoTour(false);
                      focusAndOpenItem(idx, true);
                    }}
                    className={`snap-start shrink-0 w-40 rounded-xl border overflow-hidden text-left transition-all cursor-pointer ${
                      selected
                        ? "border-sky-400 ring-2 ring-sky-400/40 bg-sky-500/15 scale-[1.02]"
                        : "border-white/10 bg-white/[0.03] hover:border-white/30"
                    }`}
                  >
                    <div className="aspect-[4/3] bg-slate-900 relative overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-500">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-bold text-sky-200">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="p-2">
                      <div className="text-[11px] font-semibold text-white line-clamp-1">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {item.source}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Detailed Inspector Panel */}
            {detailOpen && activeItem && (
              <div
                ref={detailRef}
                className="rounded-xl border border-sky-400/35 bg-white/[0.04] p-3.5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-3">
                  {activeItem.imageUrl && (
                    <div className="sm:w-44 aspect-[4/3] rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-white/10">
                      <img
                        src={activeItem.imageUrl}
                        alt={activeItem.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-white leading-snug">
                        {activeItem.title}
                      </h4>
                      <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-200">
                        {activeIdx + 1} / {items.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {activeItem.summary}
                    </p>
                    {activeItem.highlights && activeItem.highlights.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {activeItem.highlights.slice(0, 3).map((h, i) => (
                          <li key={i} className="text-[11px] text-slate-300 flex items-start gap-1.5">
                            <span className="text-sky-400 font-bold">•</span>
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Live Store / Source Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      onSpeak?.(
                        `${activeItem.title}. ${activeItem.summary.slice(0, 260)}`
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[11px] font-semibold text-sky-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Explain Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openExternalSafe(activeItem.url)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Open {activeItem.source}</span>
                  </button>
                  {(activeItem.storeLinks || fallbackStoreButtons).map((link) => (
                    <button
                      key={link.kind}
                      type="button"
                      onClick={() => openExternalSafe(link.url)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                        link.kind === "flipkart"
                          ? "bg-amber-500/20 border-amber-400/30 text-amber-100 hover:bg-amber-500/35"
                          : link.kind === "amazon"
                          ? "bg-emerald-500/20 border-emerald-400/30 text-emerald-100 hover:bg-emerald-500/35"
                          : link.kind === "youtube"
                          ? "bg-rose-500/20 border-rose-400/30 text-rose-100 hover:bg-rose-500/35"
                          : "bg-white/10 border-white/15 text-slate-100 hover:bg-white/20"
                      }`}
                    >
                      {link.kind === "youtube" ? (
                        <Youtube className="w-3 h-3" />
                      ) : link.kind === "images" ? (
                        <ImageIcon className="w-3 h-3" />
                      ) : (
                        <ExternalLink className="w-3 h-3" />
                      )}
                      <span>{link.label}</span>
                    </button>
                  ))}
                </div>
                {/* Explicit Cart Confirmation (shopping) OR Samajh Aaya? (visual info) */}
                {mode === "shopping" ? (
                  <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-amber-100">
                      {cartConfirmState === "added"
                        ? "Product page opened so you can add to cart safely. MAYRA never buys or pays."
                        : cartConfirmState === "skipped"
                          ? "Okay, not adding to cart. Say 'dusra dikhao' to check another option."
                          : "Cart mein add karun? (Only opens product page on Yes — never buys or pays.)"}
                    </div>
                    {cartConfirmState === "idle" && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCartConfirmState("added");
                            const preferred = activeItem.storeLinks?.[0]?.url || activeItem.url;
                            openExternalSafe(preferred);
                            onSpeak?.("Maine product page open kar diya hai, wahan se safe Add to Cart kar lo. Buy ya pay main nahi karungi.");
                          }}
                          className="px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                        >
                          Haan, Open for Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCartConfirmState("skipped");
                            onSpeak?.("Theek hai, cart mein add nahi kar rahi hoon.");
                          }}
                          className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-semibold cursor-pointer"
                        >
                          Nahi
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-sky-100">
                      {understoodState === "yes"
                        ? "Awesome! Source link is above if you want to read more."
                        : understoodState === "no"
                          ? "Re-explained with a simpler example. Ask if you want another angle!"
                          : "Samajh aaya? Source page upar link se khol sakte ho."}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUnderstoodState("yes");
                          onSpeak?.("Bahut badhiya! Koi aur sawaal ho toh batao.");
                        }}
                        className="px-2.5 py-1 rounded-md bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-bold cursor-pointer"
                      >
                        Haan, Samajh Aaya
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUnderstoodState("no");
                          onSpeak?.(
                            `Koi baat nahi, ek naya simple example lete hain: ${activeItem.title} ka matlab aasan bhasha mein — ${activeItem.summary.slice(0, 210)}. Ab clear hua?`
                          );
                        }}
                        className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-sky-100 text-[11px] font-semibold cursor-pointer"
                      >
                        Nahi · Naya Example
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="py-5 space-y-3 text-center">
            <div className="text-xs text-slate-300">
              No inline preview photos matched — click any live store below to browse "{query}" directly.
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {fallbackStoreButtons.map((link) => (
                <button
                  key={link.kind}
                  type="button"
                  onClick={() => openExternalSafe(link.url)}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-xs font-semibold text-sky-100 cursor-pointer flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{link.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Autonomous Navigation Bar */}
      <div className="px-4 py-2.5 border-t border-white/10 bg-black/50 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[10px] text-slate-400">
          Voice: <span className="text-sky-200">"dusra dikhao"</span> ·{" "}
          <span className="text-sky-200">"pichla"</span> ·{" "}
          <span className="text-sky-200">"flipkart kholo"</span> ·{" "}
          <span className="text-sky-200">"detail batao"</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={items.length < 2}
            onClick={() => {
              setAutoTour(false);
              focusAndOpenItem(activeIdx - 1, true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Pichla</span>
          </button>
          <button
            type="button"
            disabled={items.length < 2}
            onClick={() => setAutoTour((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer border ${
              autoTour
                ? "bg-amber-500/25 border-amber-400/40 text-amber-100"
                : "bg-white/10 border-white/15 text-slate-100 hover:bg-white/20"
            }`}
          >
            {autoTour ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{autoTour ? "Stop Tour" : "Auto Tour"}</span>
          </button>
          <button
            type="button"
            disabled={items.length < 2}
            onClick={() => {
              setAutoTour(false);
              focusAndOpenItem(activeIdx + 1, true);
            }}
            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span>Dusra Dikhao</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
