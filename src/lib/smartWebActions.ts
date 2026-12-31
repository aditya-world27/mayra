export interface SmartWebAction {
  type:
    | "open_url"
    | "type_text"
    | "open_keyboard"
    | "close_keyboard"
    | "open_vision"
    | "open_guide"
    | "run_doctor"
    | "open_agents"
    | "test_cursor"
    | "open_showcase"
    | "close_showcase"
    | "showcase_nav";
  label: string;
  url?: string;
  text?: string;
  mode?: "shopping" | "visual";
  youtubeQuery?: string;
  navDir?: "next" | "prev" | "open" | "flipkart" | "amazon" | "myntra" | "images" | "detail" | "autotour" | "stop_tour" | "example";
  spokenReply: string;
}

const KNOWN_WEB_APPS: Array<{ keys: string[]; label: string; url: string }> = [
  { keys: ["youtube", "yt"], label: "YouTube", url: "https://www.youtube.com" },
  { keys: ["github", "git hub"], label: "GitHub", url: "https://github.com" },
  { keys: ["gmail", "mail", "email"], label: "Gmail", url: "https://mail.google.com" },
  { keys: ["whatsapp", "whats app"], label: "WhatsApp Web", url: "https://web.whatsapp.com" },
  { keys: ["instagram", "insta"], label: "Instagram", url: "https://www.instagram.com" },
  { keys: ["spotify"], label: "Spotify Web", url: "https://open.spotify.com" },
  { keys: ["google"], label: "Google", url: "https://www.google.com" },
  { keys: ["maps", "google maps"], label: "Google Maps", url: "https://maps.google.com" },
  { keys: ["drive", "google drive"], label: "Google Drive", url: "https://drive.google.com" },
  { keys: ["docs", "google docs"], label: "Google Docs", url: "https://docs.google.com" },
  { keys: ["chatgpt", "openai"], label: "ChatGPT", url: "https://chatgpt.com" },
  { keys: ["netflix"], label: "Netflix", url: "https://www.netflix.com" },
  { keys: ["flipkart"], label: "Flipkart", url: "https://www.flipkart.com" },
  { keys: ["amazon"], label: "Amazon", url: "https://www.amazon.in" },
  { keys: ["myntra"], label: "Myntra", url: "https://www.myntra.com" },
  { keys: ["meesho"], label: "Meesho", url: "https://www.meesho.com" },
  { keys: ["ajio"], label: "AJIO", url: "https://www.ajio.com" },
  { keys: ["swiggy"], label: "Swiggy", url: "https://www.swiggy.com" },
  { keys: ["zomato"], label: "Zomato", url: "https://www.zomato.com" },
  { keys: ["linkedin"], label: "LinkedIn", url: "https://www.linkedin.com" },
  { keys: ["twitter", "x.com"], label: "X (Twitter)", url: "https://x.com" },
  { keys: ["reddit"], label: "Reddit", url: "https://www.reddit.com" },
  { keys: ["canva"], label: "Canva", url: "https://www.canva.com" },
  { keys: ["figma"], label: "Figma", url: "https://www.figma.com" },
  { keys: ["wikipedia", "wiki"], label: "Wikipedia", url: "https://en.wikipedia.org" },
  { keys: ["stackoverflow", "stack overflow"], label: "Stack Overflow", url: "https://stackoverflow.com" },
  { keys: ["twitch"], label: "Twitch", url: "https://www.twitch.tv" },
  { keys: ["discord"], label: "Discord", url: "https://discord.com/app" },
  { keys: ["notion"], label: "Notion", url: "https://www.notion.so" },
  { keys: ["telegram"], label: "Telegram Web", url: "https://web.telegram.org" },
  { keys: ["perplexity"], label: "Perplexity", url: "https://www.perplexity.ai" },
  { keys: ["huggingface", "hugging face"], label: "Hugging Face", url: "https://huggingface.co" },
];

const SHOPPING_ITEM_RE =
  /\b(shoes?|sneakers?|joota|joote|laptops?|phones?|mobile|smartphone|headphones?|earbuds?|tws|watches?|smartwatch|ghadi|keyboard|mouse|monitor|jacket|t-?shirt|shirt|jeans|kurta|bag|backpack|chair|camera|tablet|hoodie|perfume|sunglasses|speaker)\b/i;

export function matchSmartWebOrUiAction(
  raw: string,
  options?: { showcaseOpen?: boolean }
): SmartWebAction | null {
  const original = (raw || "").trim();
  const q = original.toLowerCase();
  if (!q) return null;

  // Smart Visual Showcase follow-up commands (active when tour is open, or explicit Hinglish phrases)
  if (/(showcase|tour|visual\s+finder)\s*(band\s+karo|close|hide|hatao)|close\s+(showcase|tour)/i.test(q)) {
    return {
      type: "close_showcase",
      label: "Close Smart Showcase",
      spokenReply: "Smart visual tour band kar diya hai.",
    };
  }
  if (
    options?.showcaseOpen ||
    /\b(dusra\s+dikhao|doosra\s+dikhao|agla\s+dikhao|aur\s+dikhao|next\s+dikhao|next\s+option|auto\s+tour)\b/i.test(q)
  ) {
    if (/\b(dusra|doosra|agla|next|aur\s+dikhao|another|next\s+one|next\s+option|dusre)\b/i.test(q)) {
      return {
        type: "showcase_nav",
        navDir: "next",
        label: "Next Item",
        spokenReply: "Agla option scroll karke open kar rahi hoon.",
      };
    }
    if (/\b(pichla|previous|prev|peeche|back|last\s+option)\b/i.test(q)) {
      return {
        type: "showcase_nav",
        navDir: "prev",
        label: "Previous Item",
        spokenReply: "Pichla option dikha rahi hoon.",
      };
    }
    if (/\b(auto\s+tour|auto\s+browse|sab\s+dikhao)\b/i.test(q)) {
      return {
        type: "showcase_nav",
        navDir: "autotour",
        label: "Start Auto Tour",
        spokenReply: "Auto tour chalu kar diya hai.",
      };
    }
    if (options?.showcaseOpen) {
      if (/\b(nahi\s+samjha|nahi\s+samajh|didn'?t\s+understand|not\s+clear|naya\s+example|new\s+example|another\s+example|phir\s+se\s+samjhao)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "example",
          label: "Explain With New Example",
          spokenReply: "Koi baat nahi, main ek bilkul naye aur simple example se samjhati hoon.",
        };
      }
      if (/\b(detail|details|aur\s+batao|explain|samjhao|feature|features|spec|specs)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "detail",
          label: "Explain Details",
          spokenReply: "Is option ki detail bata rahi hoon.",
        };
      }
      if (/\b(flipkart)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "flipkart",
          label: "Open on Flipkart",
          spokenReply: "Flipkart par open kar rahi hoon.",
        };
      }
      if (/\b(amazon)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "amazon",
          label: "Open on Amazon",
          spokenReply: "Amazon par open kar rahi hoon.",
        };
      }
      if (/\b(myntra)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "myntra",
          label: "Open on Myntra",
          spokenReply: "Myntra par open kar rahi hoon.",
        };
      }
      if (/\b(open\s+karo|isko\s+kholo|ise\s+kholo|buy|khareed|website\s+kholo|link\s+kholo)\b/i.test(q)) {
        return {
          type: "showcase_nav",
          navDir: "open",
          label: "Open Store Page",
          spokenReply: "Is option ka website page open kar rahi hoon.",
        };
      }
    }
  }

  // Smart Shopping / Visual Product Tour ("shoes dikhao", "show me running shoes", "best laptop dikhao", "earbuds search karo")
  const hasShopItem = SHOPPING_ITEM_RE.test(q);
  const wantsShowOrSearch =
    /\b(dikhao|dikha|show|photo|image|pic|search|khareed|buy|price|best|sasta|recommend|compare|scroll|find|dhundho|dhoondo)\b/i.test(q);
  if (hasShopItem && wantsShowOrSearch && !/\b(flipkart|amazon|myntra|meesho|ajio)\b/i.test(q)) {
    const cleaned = q
      .replace(/\b(mujhe|please|dikhao|dikha|show|me|karo|bhai|yaar|photo|photos|image|images|pic|search|scroll|karke|open|aur|detail|details|batao|ek|achha|ache|acche|wala|wale)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const finalQuery = cleaned.length >= 3 ? cleaned : (q.match(SHOPPING_ITEM_RE)?.[0] || "shoes");
    return {
      type: "open_showcase",
      mode: "shopping",
      text: finalQuery,
      label: `Smart Shop Tour: ${finalQuery}`,
      spokenReply: `"${finalQuery}" search karke scroll kar rahi hoon — abhi options khol kar detail mein dikhati hoon.`,
    };
  }

  // AI Cursor commands
  if (/(cursor\s+(demo|test|chalao|move|dikhao)|test\s+(ai\s+)?cursor|show\s+(ai\s+)?cursor|khud\s+ka\s+cursor)/i.test(q)) {
    return {
      type: "test_cursor",
      label: "Run AI Cursor Demo",
      spokenReply: "AI Cursor screen par chal raha hai.",
    };
  }

  // Multi-Agent Hub
  if (/(multi\s*-?\s*agent|agent\s+hub|agents\s+(kholo|open|dikhao))/i.test(q)) {
    return {
      type: "open_agents",
      label: "Open Multi-Agent Hub",
      spokenReply: "Multi-Agent Hub open kar diya hai. Yahan goal likh kar Run dabao.",
    };
  }

  // Virtual Keyboard controls
  if (/(close|hide|band\s+karo|hatao)\s+(virtual\s+)?keyboard/i.test(q) || /keyboard\s+(band\s+karo|hide|close)/i.test(q)) {
    return {
      type: "close_keyboard",
      label: "Hide Virtual Keyboard",
      spokenReply: "Virtual keyboard band kar diya hai.",
    };
  }
  if (/(show|open|kholo|dikhao|chalu)\s+(the\s+)?(virtual\s+)?keyboard/i.test(q) || /(virtual\s+)?keyboard\s+(kholo|dikhao|open|show|chalao)/i.test(q)) {
    return {
      type: "open_keyboard",
      label: "Open Virtual Keyboard",
      spokenReply: "Virtual keyboard open kar diya hai. Ab keys click karo ya 'type hello' bolo.",
    };
  }

  // Phone Webcam / Vision controls
  if (/(phone\s+(cam|camera|webcam)|webcam|ankhe|aankhein|camera\s+vision|vision\s+kholo|connect\s+phone)/i.test(q)) {
    return {
      type: "open_vision",
      label: "Open Phone Webcam Vision",
      spokenReply: "Phone Webcam Vision open kar diya hai. DroidCam ya Iriun camera select karo.",
    };
  }

  // Feature Guide
  if (/(how\s+to\s+use|kaise\s+use|guide\s+dikhao|help\s+guide|feature\s+guide)/i.test(q)) {
    return {
      type: "open_guide",
      label: "Open How-to-Use Guide",
      spokenReply: "Feature guide open kar diya hai.",
    };
  }

  // Self-Doctor / Auto-Fix
  if (/(self\s*fix|auto\s*fix|doctor|problem\s+fix|khud\s+fix|diagnose|check\s+health|khud\s+ko\s+thik)/i.test(q)) {
    return {
      type: "run_doctor",
      label: "Run Self-Doctor & Auto-Fix",
      spokenReply: "Self-Doctor open kar diya hai. Auto-Fix dabate hi voice, mic, permissions aur cursor repair ho jayenge.",
    };
  }

  // Live Typing on Virtual Keyboard: "type <text>" or "<text> likho"
  const typeMatch = original.match(/^(?:please\s+)?(?:type|write\s+on\s+keyboard|likho)\s+(.+)$/i);
  if (typeMatch && typeMatch[1].trim()) {
    const text = typeMatch[1].trim().replace(/^["']|["']$/g, "");
    return {
      type: "type_text",
      label: `Type: ${text.slice(0, 32)}`,
      text,
      spokenReply: `Virtual keyboard par "${text}" type kar rahi hoon.`,
    };
  }

  // Strict direct-site homepage opener FIRST ("flipkart open karo", "amazon kholo", "open youtube please")
  // Never routes direct open requests through Google search or shopping search!
  const directCandidate = q
    .replace(/\b(please|pls|bhai|yaar|mayra|zara|ek\s+baar|just|now|abhi|website|site|app|page|par|pe|ko|web|open|kholo|khol|karo|kijiye|kar\s+do|do|launch|chalu|jao|go\s+to|visit)\b/gi, " ")
    .replace(/[^\w\s.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const hasOpenVerb = /\b(open|kholo|khol|launch|chalu\s+karo|jao|go\s+to|visit)\b/i.test(q);
  const hasSearchIntent = /\b(search|find|dhundho|dhoondo|dikhao|play|chalao|bajao|lagao|sunao|song|gaana|gana|video|buy|kharid|price|compare)\b/i.test(q);
  if (hasOpenVerb && !hasSearchIntent && directCandidate) {
    const directDomain = original.match(/https?:\/\/[^\s]+|\b([a-z0-9-]+\.(?:com|in|org|io|net|ai|app|dev|co)(?:\/[^\s]*)?)\b/i);
    if (directDomain) {
      const candidate = directDomain[0].startsWith("http") ? directDomain[0] : `https://${directDomain[0]}`;
      return {
        type: "open_url",
        label: `Open ${directDomain[0]}`,
        url: candidate,
        spokenReply: `${directDomain[0]} directly open kar diya hai.`,
      };
    }
    for (const app of KNOWN_WEB_APPS) {
      if (app.keys.some((k) => directCandidate === k || directCandidate === `${k} web`)) {
        return {
          type: "open_url",
          label: `Open ${app.label}`,
          url: app.url,
          spokenReply: `${app.label} directly open kar diya hai.`,
        };
      }
    }
  }

  // Site-specific searches (YouTube, Google, Flipkart, Amazon, Maps)
  const ytSearch = original.match(/(?:open\s+)?(?:youtube|yt)\s+(?:and\s+|aur\s+|par\s+|on\s+|pe\s+|mein\s+)?(?:search\s+(?:for\s+)?|play\s+)?(.+?)\s*(?:search|chalao|play|bajao|dikhao|kholo)(?:\s+(?:karo|kijiye|do|please|na))?$/i);
  if (ytSearch && ytSearch[1].trim().length >= 2) {
    const term = ytSearch[1].replace(/\b(song|gaana|gana|video|par|pe|on)\b/gi, " ").replace(/\s+/g, " ").trim() || ytSearch[1].trim();
    return {
      type: "open_url",
      label: `YouTube: ${term}`,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(term)}`,
      youtubeQuery: term,
      spokenReply: `YouTube par "${term}" ka exact video dhundh kar open kar rahi hoon.`,
    };
  }

  const fkSearch = original.match(
    /(?:open\s+|kholo\s+)?flipkart\s+(?:kholo\s+)?(?:and\s+|aur\s+|par\s+|on\s+|pe\s+|mein\s+)?(?:search(?:\s+for)?\s+)?(.+?)(?:\s+(?:search|dikhao|kholo|dhundho|dhoondo)(?:\s+(?:karo|kijiye|do|please|na))?)?$/i
  );
  if (
    fkSearch &&
    fkSearch[1].trim().length >= 2 &&
    /\b(search|dikhao|dhundho|dhoondo|find|shoes|laptop|phone|watch|earbuds|buy|kharid)/i.test(original)
  ) {
    const term = fkSearch[1].replace(/\b(search|karo|kijiye|dikhao|kholo|dhundho|dhoondo|please|for)\b/gi, " ").replace(/\s+/g, " ").trim();
    if (term.length >= 2) {
      return {
        type: "open_showcase",
        mode: "shopping",
        text: term,
        label: `Flipkart: ${term}`,
        url: `https://www.flipkart.com/search?q=${encodeURIComponent(term)}`,
        spokenReply: `Flipkart par "${term}" search karke scroll kar rahi hoon — ek product khol kar price, rating aur features batati hoon. Cart mein add sirf tumhare haan bolne par karungi, buy ya pay kabhi nahi.`,
      };
    }
  }

  const amzSearch = original.match(
    /(?:open\s+|kholo\s+)?amazon\s+(?:kholo\s+)?(?:and\s+|aur\s+|par\s+|on\s+|pe\s+|mein\s+)?(?:search(?:\s+for)?\s+)?(.+?)(?:\s+(?:search|dikhao|kholo|dhundho|dhoondo)(?:\s+(?:karo|kijiye|do|please|na))?)?$/i
  );
  if (
    amzSearch &&
    amzSearch[1].trim().length >= 2 &&
    /\b(search|dikhao|dhundho|dhoondo|find|shoes|laptop|phone|watch|earbuds|buy|kharid)/i.test(original)
  ) {
    const term = amzSearch[1].replace(/\b(search|karo|kijiye|dikhao|kholo|dhundho|dhoondo|please|for)\b/gi, " ").replace(/\s+/g, " ").trim();
    if (term.length >= 2) {
      return {
        type: "open_showcase",
        mode: "shopping",
        text: term,
        label: `Amazon: ${term}`,
        url: `https://www.amazon.in/s?k=${encodeURIComponent(term)}`,
        spokenReply: `Amazon par "${term}" search karke scroll kar rahi hoon — ek product khol kar price, rating aur features batati hoon. Cart mein add sirf tumhare haan bolne par karungi, buy ya pay kabhi nahi.`,
      };
    }
  }

  const gSearch = original.match(/(?:google\s+(?:par|on|pe|mein)\s+(.+?)(?:\s*(?:search|dikhao|kholo)(?:\s+karo)?)?|search\s+google\s+(?:for\s+)?(.+))$/i);
  const gTerm = (gSearch?.[1] || gSearch?.[2] || "").trim();
  if (gTerm.length >= 2) {
    return {
      type: "open_url",
      label: `Google: ${gTerm}`,
      url: `https://www.google.com/search?q=${encodeURIComponent(gTerm)}`,
      spokenReply: `Google par "${gTerm}" search open kar diya hai.`,
    };
  }

  // Generic coordinate-free multi-site search across shopping, dev, and knowledge sites
  const GENERIC_SEARCH_SITES: Array<{
    keys: string[];
    label: string;
    shopping?: boolean;
    buildUrl: (q: string) => string;
  }> = [
    { keys: ["myntra"], label: "Myntra", shopping: true, buildUrl: (q) => `https://www.myntra.com/${encodeURIComponent(q.replace(/\s+/g, "-"))}` },
    { keys: ["meesho"], label: "Meesho", shopping: true, buildUrl: (q) => `https://www.meesho.com/search?q=${encodeURIComponent(q)}` },
    { keys: ["ajio"], label: "AJIO", shopping: true, buildUrl: (q) => `https://www.ajio.com/search/?text=${encodeURIComponent(q)}` },
    { keys: ["wikipedia", "wiki"], label: "Wikipedia", buildUrl: (q) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}` },
    { keys: ["github"], label: "GitHub", buildUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}` },
    { keys: ["stackoverflow", "stack overflow"], label: "Stack Overflow", buildUrl: (q) => `https://stackoverflow.com/search?q=${encodeURIComponent(q)}` },
    { keys: ["reddit"], label: "Reddit", buildUrl: (q) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}` },
  ];
  for (const site of GENERIC_SEARCH_SITES) {
    for (const key of site.keys) {
      const re = new RegExp(
        `(?:open\\s+|kholo\\s+)?${key.replace(/\s+/g, "\\s+")}\\s+(?:and\\s+|aur\\s+|par\\s+|on\\s+|pe\\s+|mein\\s+)(?:search(?:\\s+for)?\\s+)?(.+?)(?:\\s+(?:search|dikhao|kholo|dhundho|dhoondo)(?:\\s+(?:karo|kijiye|do|please|na))?)?$`,
        "i"
      );
      const m = original.match(re);
      if (m && m[1].trim().length >= 2) {
        const cleanTerm = m[1]
          .replace(/\b(search|karo|kijiye|dikhao|kholo|dhundho|dhoondo|please|for)\b/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (cleanTerm.length >= 2) {
          if (site.shopping) {
            return {
              type: "open_showcase",
              mode: "shopping",
              text: cleanTerm,
              label: `${site.label}: ${cleanTerm}`,
              url: site.buildUrl(cleanTerm),
              spokenReply: `${site.label} par "${cleanTerm}" search open kar rahi hoon. Cart mein add sirf tumhare haan bolne par karungi, buy ya pay kabhi nahi.`,
            };
          }
          return {
            type: "open_url",
            label: `${site.label}: ${cleanTerm}`,
            url: site.buildUrl(cleanTerm),
            spokenReply: `${site.label} par "${cleanTerm}" search open kar diya hai.`,
          };
        }
      }
    }
  }

  // Open Web App commands ("youtube kholo", "open github", "whatsapp web open karo", "open example.com")
  const wantsOpen = /\b(open|kholo|khol|launch|chalu\s+karo|jao|go\s+to)\b/i.test(q);
  if (wantsOpen) {
    const urlMatch = original.match(/https?:\/\/[^\s]+|\b([a-z0-9-]+\.(?:com|in|org|io|net|ai|app|dev|co)(?:\/[^\s]*)?)\b/i);
    if (urlMatch) {
      const candidate = urlMatch[0].startsWith("http") ? urlMatch[0] : `https://${urlMatch[0]}`;
      return {
        type: "open_url",
        label: `Open ${urlMatch[0]}`,
        url: candidate,
        spokenReply: `${urlMatch[0]} open kar diya hai.`,
      };
    }

    for (const app of KNOWN_WEB_APPS) {
      if (app.keys.some((k) => new RegExp(`\\b${k.replace(/\./g, "\\.")}\\b`, "i").test(q))) {
        return {
          type: "open_url",
          label: `Open ${app.label}`,
          url: app.url,
          spokenReply: `${app.label} open kar diya hai.`,
        };
      }
    }
  }

  return null;
}

export function openWebAppSafely(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const a = document.createElement("a");
    a.href = parsed.toString();
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}
