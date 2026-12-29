import { ChatSession } from "../types/mayra";

function triggerDownload(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportChatSession(
  session: Pick<ChatSession, "id" | "title" | "updatedAt" | "messages">,
  format: "txt" | "md" | "json" | "pdf"
) {
  const slug =
    session.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "mayra-conversation";

  if (format === "json") {
    triggerDownload(
      `${slug}.json`,
      "application/json",
      JSON.stringify(
        {
          id: session.id,
          title: session.title,
          updatedAt: session.updatedAt,
          exportedAt: new Date().toISOString(),
          messages: session.messages,
        },
        null,
        2
      )
    );
    return;
  }

  if (format === "txt") {
    const lines = [
      `MAYRA AI Conversation: ${session.title}`,
      `Updated: ${new Date(session.updatedAt).toLocaleString()}`,
      "=".repeat(64),
      "",
      ...session.messages.map(
        (m) =>
          `[${m.role.toUpperCase()}] (${new Date(m.timestamp).toLocaleString()})\n${m.content}\n`
      ),
    ];
    triggerDownload(`${slug}.txt`, "text/plain;charset=utf-8", lines.join("\n"));
    return;
  }

  if (format === "md") {
    const lines = [
      `# ${session.title}`,
      `_Updated: ${new Date(session.updatedAt).toLocaleString()}_`,
      "",
      ...session.messages.map(
        (m) =>
          `### ${m.role === "assistant" ? "MAYRA AI" : "User"} (${new Date(
            m.timestamp
          ).toLocaleString()})\n\n${m.content}\n`
      ),
    ];
    triggerDownload(`${slug}.md`, "text/markdown;charset=utf-8", lines.join("\n---\n\n"));
    return;
  }

  // Printable PDF via sandboxed hidden iframe (avoids window.open popup blocks in iframes)
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(session.title)} — MAYRA AI</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #111; margin: 28px; line-height: 1.5; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .meta { color: #555; font-size: 12px; margin-bottom: 20px; border-bottom: 1px solid #ddd; padding-bottom: 10px; }
  .msg { margin-bottom: 16px; padding: 12px; border: 1px solid #e5e7eb; border-radius: 8px; }
  .role { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #444; margin-bottom: 6px; }
  .body { white-space: pre-wrap; font-size: 13px; }
</style>
</head>
<body>
  <h1>${escapeHtml(session.title)}</h1>
  <div class="meta">MAYRA AI Conversation Export · ${escapeHtml(new Date(session.updatedAt).toLocaleString())}</div>
  ${session.messages
    .map(
      (m) => `
    <div class="msg">
      <div class="role">${m.role === "assistant" ? "MAYRA AI" : "User"} · ${escapeHtml(
        new Date(m.timestamp).toLocaleString()
      )}</div>
      <div class="body">${escapeHtml(m.content)}</div>
    </div>`
    )
    .join("")}
</body>
</html>`;

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 150);
  } else {
    iframe.remove();
  }
}

export function highlightMatchText(text: string, query: string): Array<{ text: string; hit: boolean }> {
  const q = query.trim();
  if (!q) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const lq = q.toLowerCase();
  const out: Array<{ text: string; hit: boolean }> = [];
  let cursor = 0;
  while (cursor < text.length) {
    const idx = lower.indexOf(lq, cursor);
    if (idx === -1) {
      out.push({ text: text.slice(cursor), hit: false });
      break;
    }
    if (idx > cursor) out.push({ text: text.slice(cursor, idx), hit: false });
    out.push({ text: text.slice(idx, idx + q.length), hit: true });
    cursor = idx + q.length;
  }
  return out;
}
