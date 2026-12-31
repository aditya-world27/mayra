/**
 * MAYRA AI — Social Media & Content Creator Planner (Free-First, Local)
 *
 * Generates niche-tailored ideas, short scripts, captions, titles, streaming
 * checklists, and comment-sentiment reply drafts. Always enforces user confirm
 * before any public post or reply.
 */

export interface ContentDraft {
  id: string;
  niche: string;
  platform: "YouTube" | "Instagram" | "X / Twitter" | "LinkedIn";
  title: string;
  hook: string;
  scriptOutline: string[];
  caption: string;
  hashtags: string[];
}

export interface CommentAnalysis {
  original: string;
  sentiment: "positive" | "question" | "criticism" | "spam";
  suggestedReply: string;
  requiresConfirm: true;
}

export const STREAMING_CHECKLIST = [
  "Test microphone gain & echo cancellation (16kHz / noise gate)",
  "Hide private desktop folders, API keys, and browser tabs with tokens",
  "Verify screen resolution (1080p/720p CPU x264 preset=veryfast for i7-4770TE)",
  "Open MAYRA Focus Mode so unrelated popups stay minimized on stream",
  "Prepare pinned comment / description links and backup audio check",
];

export function generateContentIdea(niche: string, platform: ContentDraft["platform"], topic: string): ContentDraft {
  const cleanNiche = niche.trim() || "Kali Linux & AI";
  const cleanTopic = topic.trim() || "Automating daily tasks safely";
  const tags = [
    `#${cleanNiche.replace(/[^a-zA-Z0-9]/g, "")}`,
    "#TechHindi",
    "#Linux",
    "#Productivity",
    platform === "YouTube" ? "#Shorts" : "#CreatorTips",
  ];
  return {
    id: `draft_${Date.now().toString(36)}`,
    niche: cleanNiche,
    platform,
    title: `${cleanTopic} — 3 Smart Tricks (${cleanNiche})`,
    hook: `Kya tumhe pata hai ${cleanTopic.toLowerCase()} ab sirf 2 minutes mein ho sakta hai?`,
    scriptOutline: [
      `Hook (0–5s): Problem statement about ${cleanTopic}.`,
      "Demo (5–35s): Show step-by-step live command or workflow cleanly.",
      "Safety Tip (35–48s): Mention one common mistake to avoid.",
      "CTA (48–60s): Ask viewers which command/tool they want next.",
    ],
    caption: `${cleanTopic} made simple for ${cleanNiche} learners. Save this post for quick revision!`,
    hashtags: tags,
  };
}

export function analyzePastedComments(rawText: string): CommentAnalysis[] {
  const lines = (rawText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2)
    .slice(0, 25);

  return lines.map((comment) => {
    const lc = comment.toLowerCase();
    if (/(http:\/\/|https:\/\/|free money|promo|dm me for crypto|whatsapp \+)/i.test(lc)) {
      return {
        original: comment,
        sentiment: "spam",
        suggestedReply: "(Skip or moderate — looks like promotional spam.)",
        requiresConfirm: true,
      };
    }
    if (/\?|how|kaise|kya|why|help|error|issue|nahi chal/i.test(lc)) {
      return {
        original: comment,
        sentiment: "question",
        suggestedReply: "Great question! Check the pinned note/description steps, and let me know the exact step where you got stuck so I can help.",
        requiresConfirm: true,
      };
    }
    if (/(bad|bekar|fake|wrong|hate|waste|worst|galat)/i.test(lc)) {
      return {
        original: comment,
        sentiment: "criticism",
        suggestedReply: "Thanks for the honest feedback! Please share which part didn't work for you so I can improve it in the next update.",
        requiresConfirm: true,
      };
    }
    return {
      original: comment,
      sentiment: "positive",
      suggestedReply: "Thank you so much for watching and supporting! Let me know what topic you want next.",
      requiresConfirm: true,
    };
  });
}
