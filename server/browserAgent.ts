import net from "net";
import { type PermissionChecker, permissionManager } from "./permissions.ts";

export interface YouTubeTrack {
  videoId: string;
  title: string;
  url: string;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h === "0.0.0.0" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  if (net.isIPv4(h)) {
    const [a, b] = h.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (net.isIPv6(h) && (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h === "::1")) {
    return true;
  }
  return false;
}

export function validatePublicHttpUrl(rawUrl: string): { valid: boolean; url?: URL; error?: string } {
  try {
    const parsed = new URL(rawUrl.trim().startsWith("http") ? rawUrl.trim() : `https://${rawUrl.trim()}`);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "Only http:// and https:// URLs are allowed." };
    }
    if (isPrivateOrBlockedHost(parsed.hostname)) {
      return { valid: false, error: "Blocked private or local network address for safety." };
    }
    return { valid: true, url: parsed };
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }
}

function htmlToReadableText(html: string): { title: string; text: string; links: Array<{ label: string; href: string }> } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] || "Webpage").replace(/\s+/g, " ").trim();

  const links: Array<{ label: string; href: string }> = [];
  const linkRegex = /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null && links.length < 12) {
    const label = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (label && label.length > 2) {
      links.push({ label: label.slice(0, 80), href: m[1] });
    }
  }

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, text: stripped.slice(0, 7500), links };
}

export async function runPlaywrightBrowseAction(params: {
  url: string;
  clickSelector?: string;
  permChecker?: PermissionChecker;
}): Promise<{ ok: boolean; status: string; title?: string; excerpt?: string; error?: string }> {
  const perm = (params.permChecker || permissionManager).check("browser_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", error: perm.reason };
  }
  const check = validatePublicHttpUrl(params.url);
  if (!check.valid || !check.url) {
    return { ok: false, status: "invalid_url", error: check.error };
  }

  try {
    const modName = "playwright";
    const pw = (await import(/* @vite-ignore */ modName).catch(() => null)) as {
      chromium?: {
        launch: (opts: { headless: boolean }) => Promise<{
          newPage: () => Promise<{
            goto: (u: string, o?: Record<string, unknown>) => Promise<void>;
            click: (s: string, o?: Record<string, unknown>) => Promise<void>;
            title: () => Promise<string>;
            innerText: (s: string) => Promise<string>;
          }>;
          close: () => Promise<void>;
        }>;
      };
    } | null;

    if (!pw?.chromium) {
      return {
        ok: false,
        status: "environment_restricted",
        error: "Playwright Chromium binary is not installed on this host (using HTTP Webpage Reader instead).",
      };
    }

    const browser = await pw.chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(check.url.toString(), { timeout: 12000, waitUntil: "domcontentloaded" });
      if (params.clickSelector) {
        await page.click(params.clickSelector, { timeout: 4000 });
      }
      const title = await page.title();
      const excerpt = (await page.innerText("body")).slice(0, 6000);
      return { ok: true, status: "verified", title, excerpt };
    } finally {
      await browser.close();
    }
  } catch (err: unknown) {
    return {
      ok: false,
      status: "environment_restricted",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function fetchAndReadWebpage(
  rawUrl: string,
  permChecker: PermissionChecker = permissionManager
): Promise<{
  ok: boolean;
  status: string;
  url?: string;
  title?: string;
  excerpt?: string;
  links?: Array<{ label: string; href: string }>;
  error?: string;
}> {
  const perm = permChecker.check("browser_control");
  if (!perm.allowed) {
    return { ok: false, status: "permission_denied", error: perm.reason };
  }

  const check = validatePublicHttpUrl(rawUrl);
  if (!check.valid || !check.url) {
    return { ok: false, status: "invalid_url", error: check.error };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(check.url.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        status: "http_error",
        url: check.url.toString(),
        error: `Website returned HTTP ${res.status}`,
      };
    }

    const contentType = res.headers.get("content-type") || "";
    const body = await res.text();
    if (contentType.includes("json") || contentType.includes("text/plain")) {
      return {
        ok: true,
        status: "verified",
        url: check.url.toString(),
        title: check.url.hostname,
        excerpt: body.slice(0, 7500),
        links: [],
      };
    }

    const parsed = htmlToReadableText(body);
    return {
      ok: true,
      status: "verified",
      url: check.url.toString(),
      title: parsed.title,
      excerpt: parsed.text,
      links: parsed.links,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: "fetch_failed",
      url: check.url.toString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function searchYouTubeQueue(
  query: string,
  permChecker: PermissionChecker = permissionManager
): Promise<{
  ok: boolean;
  tracks: YouTubeTrack[];
  searchUrl: string;
  error?: string;
}> {
  const perm = permChecker.check("browser_control");
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  if (!perm.allowed) {
    return { ok: false, tracks: [], searchUrl, error: perm.reason };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(searchUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { ok: false, tracks: [], searchUrl, error: `YouTube HTTP ${res.status}` };
    }

    const html = await res.text();
    const tracks: YouTubeTrack[] = [];
    const seen = new Set<string>();
    const decodeTitle = (raw: string) =>
      raw
        .replace(/\\u0026/g, "&")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");

    // Pass 1: real videoRenderer cards from search results (skips ads/shelves/promos)
    const rendererRegex =
      /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,600}?"title":\{"runs":\[\{"text":"([^"]{2,140})"/g;
    let m: RegExpExecArray | null;
    while ((m = rendererRegex.exec(html)) !== null && tracks.length < 6) {
      const id = m[1];
      if (!seen.has(id)) {
        seen.add(id);
        tracks.push({
          videoId: id,
          title: decodeTitle(m[2]),
          url: `https://www.youtube.com/watch?v=${id}&autoplay=1`,
        });
      }
    }

    // Pass 2: generic videoId + title pairs
    if (tracks.length === 0) {
      const regex = /"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,400}?"title":\{"runs":\[\{"text":"([^"]{2,120})"/g;
      while ((m = regex.exec(html)) !== null && tracks.length < 6) {
        const id = m[1];
        if (!seen.has(id)) {
          seen.add(id);
          tracks.push({
            videoId: id,
            title: decodeTitle(m[2]),
            url: `https://www.youtube.com/watch?v=${id}&autoplay=1`,
          });
        }
      }
    }

    // Pass 3: bare videoId fallback
    if (tracks.length === 0) {
      const fallbackRegex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
      while ((m = fallbackRegex.exec(html)) !== null && tracks.length < 5) {
        const id = m[1];
        if (!seen.has(id)) {
          seen.add(id);
          tracks.push({
            videoId: id,
            title: `${query} (#${tracks.length + 1})`,
            url: `https://www.youtube.com/watch?v=${id}&autoplay=1`,
          });
        }
      }
    }

    return { ok: tracks.length > 0, tracks, searchUrl };
  } catch (err: unknown) {
    return {
      ok: false,
      tracks: [],
      searchUrl,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export type BrowserCommandIntent =
  | "play"
  | "pause"
  | "resume"
  | "next"
  | "prev"
  | "search"
  | "open"
  | "click"
  | "fill"
  | "submit";

export function classifyBrowserIntent(command: string): BrowserCommandIntent {
  const lower = command.trim().toLowerCase();
  if (/\b(next song|next track|next video|skip|agla gaana|agla song)\b/.test(lower)) return "next";
  if (/\b(prev|previous song|previous track|pichla gaana|pichla song)\b/.test(lower)) return "prev";
  if (/\b(pause|ruk ja|gaana roko|video roko)\b/.test(lower)) return "pause";
  if (/\b(resume|continue playing|chalu karo|unpause)\b/.test(lower)) return "resume";
  if (/\b(submit|send form|press enter)\b/.test(lower)) return "submit";
  if (/\b(fill|type in|enter text)\b/.test(lower)) return "fill";
  if (/\b(click|press button|tap)\b/.test(lower)) return "click";
  if (/\b(play|baja|sunao|chalao|lagao)\b/.test(lower)) return "play";
  if (/\b(search|find on|dhoondo)\b/.test(lower)) return "search";
  return "open";
}

export function buildAutoplayWatchUrl(videoId: string): string {
  const cleanId = videoId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16);
  return `https://www.youtube.com/watch?v=${cleanId}&autoplay=1`;
}

