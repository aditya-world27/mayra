export interface SmartWebAction {
  type: "open_url" | "type_text" | "open_keyboard" | "close_keyboard" | "open_vision" | "open_guide" | "run_doctor";
  label: string;
  url?: string;
  text?: string;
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
  { keys: ["linkedin"], label: "LinkedIn", url: "https://www.linkedin.com" },
  { keys: ["twitter", "x.com"], label: "X (Twitter)", url: "https://x.com" },
  { keys: ["reddit"], label: "Reddit", url: "https://www.reddit.com" },
  { keys: ["canva"], label: "Canva", url: "https://www.canva.com" },
  { keys: ["figma"], label: "Figma", url: "https://www.figma.com" },
  { keys: ["wikipedia", "wiki"], label: "Wikipedia", url: "https://en.wikipedia.org" },
];

export function matchSmartWebOrUiAction(raw: string): SmartWebAction | null {
  const original = (raw || "").trim();
  const q = original.toLowerCase();
  if (!q) return null;

  // Virtual Keyboard controls
  if (/(close|hide|band\s+karo|hatao)\s+(virtual\s+)?keyboard/i.test(q) || /keyboard\s+(band\s+karo|hide|close)/i.test(q)) {
    return {
      type: "close_keyboard",
      label: "Hide Virtual Keyboard",
      spokenReply: "Virtual keyboard band kar diya hai.",
    };
  }
  if (/(show|open|kholo|dikhao|chalu)\s+(the\s+)?(virtual\s+)?keyboard/i.test(q) || /(virtual\s+)?keyboard\s+(kholo|dikhao|open|show)/i.test(q)) {
    return {
      type: "open_keyboard",
      label: "Open Virtual Keyboard",
      spokenReply: "Virtual keyboard open kar diya hai. Ab aap yahan se ya voice se type kar sakte ho.",
    };
  }

  // Phone Webcam / Vision controls
  if (/(phone\s+(cam|camera|webcam)|webcam|ankhe|aankhein|camera\s+vision|vision\s+kholo|connect\s+phone)/i.test(q)) {
    return {
      type: "open_vision",
      label: "Open Phone Webcam Vision",
      spokenReply: "Phone Webcam Vision open kar diya hai. Apna DroidCam ya Iriun camera select karke mujhe dikha sakte ho.",
    };
  }

  // Feature Guide ("Kaise use karein")
  if (/(how\s+to\s+use|kaise\s+use|guide\s+dikhao|help\s+guide|feature\s+guide)/i.test(q)) {
    return {
      type: "open_guide",
      label: "Open How-to-Use Guide",
      spokenReply: "Feature guide open kar diya hai. Yahan har feature ko use karne ka step-by-step tareeka hai.",
    };
  }

  // Self-Doctor / Auto-Fix
  if (/(self\s*fix|auto\s*fix|doctor|problem\s+fix|khud\s+fix|diagnose|check\s+health)/i.test(q)) {
    return {
      type: "run_doctor",
      label: "Run Self-Doctor & Auto-Fix",
      spokenReply: "Self-Doctor open kar diya hai. Main mic, camera, voice aur permissions check karke auto-fix kar rahi hoon.",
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

  // Open Web App commands ("youtube kholo", "open github", "whatsapp web open karo", "open example.com")
  const wantsOpen = /\b(open|kholo|khol|launch|chalu\s+karo|jao|go\s+to)\b/i.test(q);
  if (wantsOpen) {
    // Explicit domain URL e.g. "open notion.so" or "open https://example.com"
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
