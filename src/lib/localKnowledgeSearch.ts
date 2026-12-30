/**
 * MAYRA AI — Local Knowledge Search (Offline TF-IDF) & File Change Snapshot Differ
 *
 * Pure, zero-dependency, offline utilities for:
 * - Feature D: Local Knowledge Search with ranked chunks and source references ($0, no cloud embeddings).
 * - Feature E: Smart File Change Monitor diffing between folder snapshots.
 */

export interface LocalKnowledgeDoc {
  id: string;
  title: string;
  source: string; // e.g. "Knowledge Doc", "Notes Vault", "Memory", or filename
  content: string;
}

export interface LocalKnowledgeSearchHit {
  docId: string;
  title: string;
  source: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
  matchedTerms: string[];
}

export interface FileSnapshotEntry {
  relPath: string;
  size: number;
  mtimeMs: number;
}

export interface FileChangeEvent {
  kind: "added" | "modified" | "deleted";
  relPath: string;
  detail: string;
  prevSize?: number;
  nextSize?: number;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "this", "that", "from", "have", "will", "your",
  "are", "was", "were", "not", "but", "can", "into", "about", "what", "when",
  "where", "which", "how", "who", "hai", "kya", "aur", "mein", "mera", "meri",
  "karo", "batao", "dikhao", "ko", "ka", "ki", "ke", "se", "par", "pe",
]);

function tokenize(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\u3040-\u30ff\u4e00-\u9faf]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function splitIntoChunks(text: string, maxChars = 420): string[] {
  const clean = (text || "").replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let buf = "";

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;
    if ((buf + "\n" + p).length <= maxChars) {
      buf = buf ? `${buf}\n${p}` : p;
    } else {
      if (buf) chunks.push(buf);
      if (p.length <= maxChars) {
        buf = p;
      } else {
        for (let i = 0; i < p.length; i += maxChars) {
          chunks.push(p.slice(i, i + maxChars));
        }
        buf = "";
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

/**
 * Offline TF-IDF + phrase-boost search returning ranked chunks with source citations.
 */
export function searchLocalKnowledge(
  docs: LocalKnowledgeDoc[],
  query: string,
  limit = 8
): LocalKnowledgeSearchHit[] {
  const qNorm = (query || "").trim().toLowerCase();
  const qTokens = Array.from(new Set(tokenize(query)));
  if (qTokens.length === 0 || docs.length === 0) return [];

  interface ChunkRow {
    doc: LocalKnowledgeDoc;
    chunkIndex: number;
    text: string;
    tokens: string[];
    titleTokens: string[];
    tf: Map<string, number>;
  }

  const rows: ChunkRow[] = [];
  const df = new Map<string, number>();

  for (const doc of docs) {
    const titleTokens = tokenize(doc.title);
    const chunks = splitIntoChunks(doc.content);
    const effectiveChunks = chunks.length > 0 ? chunks : [doc.title];

    effectiveChunks.forEach((text, idx) => {
      const tokens = tokenize(text);
      const tf = new Map<string, number>();
      const seen = new Set<string>();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) || 0) + 1);
        seen.add(tok);
      }
      for (const tok of titleTokens) {
        seen.add(tok);
      }
      for (const tok of seen) {
        df.set(tok, (df.get(tok) || 0) + 1);
      }
      rows.push({ doc, chunkIndex: idx + 1, text, tokens, titleTokens, tf });
    });
  }

  const N = Math.max(1, rows.length);
  const hits: LocalKnowledgeSearchHit[] = [];

  for (const row of rows) {
    let score = 0;
    const matchedTerms: string[] = [];
    const lenNorm = Math.max(1, Math.sqrt(row.tokens.length));

    for (const term of qTokens) {
      const docFreq = df.get(term) || 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5)) + 0.5;
      const tfCount = row.tf.get(term) || 0;
      const inTitle = row.titleTokens.includes(term);

      if (tfCount > 0 || inTitle) {
        matchedTerms.push(term);
        score += (tfCount / lenNorm) * idf + (inTitle ? 1.8 * idf : 0);
      }
    }

    // Exact phrase bonus
    if (qNorm.length >= 3 && row.text.toLowerCase().includes(qNorm)) {
      score += 2.5;
    }

    // Coverage bonus when multiple query terms hit same chunk
    if (matchedTerms.length > 1) {
      score *= 1 + 0.25 * (matchedTerms.length - 1);
    }

    if (score > 0 && matchedTerms.length > 0) {
      const snippet = row.text.replace(/\s+/g, " ").trim();
      hits.push({
        docId: row.doc.id,
        title: row.doc.title,
        source: row.doc.source,
        chunkIndex: row.chunkIndex,
        score: Number(score.toFixed(3)),
        excerpt: snippet.length > 260 ? `${snippet.slice(0, 260)}…` : snippet,
        matchedTerms,
      });
    }
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit));
}

/**
 * Diffs two folder snapshots to detect added, modified, and deleted files.
 */
export function diffFileSnapshots(
  prev: FileSnapshotEntry[],
  next: FileSnapshotEntry[]
): FileChangeEvent[] {
  const prevMap = new Map<string, FileSnapshotEntry>();
  const nextMap = new Map<string, FileSnapshotEntry>();
  for (const f of prev) prevMap.set(f.relPath, f);
  for (const f of next) nextMap.set(f.relPath, f);

  const events: FileChangeEvent[] = [];

  for (const [relPath, cur] of nextMap) {
    const old = prevMap.get(relPath);
    if (!old) {
      events.push({
        kind: "added",
        relPath,
        nextSize: cur.size,
        detail: `New file added (${formatBytes(cur.size)})`,
      });
    } else if (old.size !== cur.size || Math.abs(old.mtimeMs - cur.mtimeMs) > 1000) {
      events.push({
        kind: "modified",
        relPath,
        prevSize: old.size,
        nextSize: cur.size,
        detail:
          old.size !== cur.size
            ? `Modified (${formatBytes(old.size)} → ${formatBytes(cur.size)})`
            : "Timestamp updated",
      });
    }
  }

  for (const [relPath, old] of prevMap) {
    if (!nextMap.has(relPath)) {
      events.push({
        kind: "deleted",
        relPath,
        prevSize: old.size,
        detail: `Removed (was ${formatBytes(old.size)})`,
      });
    }
  }

  return events;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}
