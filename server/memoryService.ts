import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "../src/db/index.ts";
import { memories } from "../src/db/schema.ts";
import { normalizeMemoryKey } from "../src/db/users.ts";
import { redactSecretsInText, safeId, type MemoryInput } from "./workspaceValidation.ts";

export interface MemoryDto {
  id: string;
  key: string;
  normalizedKey: string;
  text: string;
  category: string;
  source: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  confidence: number;
  ephemeral: boolean;
  deletedAt: string | null;
  lastRetrievedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateMemoryGroup {
  reason: "normalized_key" | "text_similarity";
  items: Array<{ id: string; key: string; text: string; category: string; updatedAt: string }>;
  similarity: number;
}

function toDto(row: typeof memories.$inferSelect): MemoryDto {
  return {
    id: row.clientId,
    key: row.key,
    normalizedKey: row.normalizedKey || normalizeMemoryKey(row.key, row.text),
    text: row.text,
    category: row.category,
    source: row.source,
    tags: Array.isArray(row.tagsJson) ? row.tagsJson : [],
    pinned: Boolean(row.pinned),
    archived: Boolean(row.archived),
    confidence: typeof row.confidence === "number" ? row.confidence : 90,
    ephemeral: Boolean(row.ephemeral),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    lastRetrievedAt: row.lastRetrievedAt ? row.lastRetrievedAt.toISOString() : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : row.createdAt,
  };
}

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097f\u3040-\u30ff\u4e00-\u9faf]+/)
    .filter((t) => t.length >= 2);
  return new Set(words);
}

export function jaccardSimilarity(a: string, b: string): number {
  const sa = tokenize(a);
  const sb = tokenize(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let intersect = 0;
  for (const tok of sa) {
    if (sb.has(tok)) intersect += 1;
  }
  return intersect / (sa.size + sb.size - intersect);
}

export function detectDuplicateMemories(
  items: Array<{ id: string; key: string; normalizedKey?: string; text: string; category: string; updatedAt: string }>
): DuplicateMemoryGroup[] {
  const groups: DuplicateMemoryGroup[] = [];
  const used = new Set<string>();

  // 1. Group by normalized key
  const byKey = new Map<string, typeof items>();
  for (const item of items) {
    const nk = item.normalizedKey || normalizeMemoryKey(item.key, item.text);
    const list = byKey.get(nk) || [];
    list.push(item);
    byKey.set(nk, list);
  }
  for (const list of byKey.values()) {
    if (list.length > 1) {
      groups.push({
        reason: "normalized_key",
        similarity: 1,
        items: list.map((m) => ({
          id: m.id,
          key: m.key,
          text: m.text,
          category: m.category,
          updatedAt: m.updatedAt,
        })),
      });
      for (const m of list) used.add(m.id);
    }
  }

  // 2. Pairwise near-duplicate text similarity (>= 0.72)
  for (let i = 0; i < items.length; i++) {
    if (used.has(items[i].id)) continue;
    const cluster = [items[i]];
    let maxSim = 0;
    for (let j = i + 1; j < items.length; j++) {
      if (used.has(items[j].id)) continue;
      const sim = jaccardSimilarity(items[i].text, items[j].text);
      if (sim >= 0.72) {
        cluster.push(items[j]);
        maxSim = Math.max(maxSim, sim);
        used.add(items[j].id);
      }
    }
    if (cluster.length > 1) {
      used.add(items[i].id);
      groups.push({
        reason: "text_similarity",
        similarity: Number(maxSim.toFixed(2)),
        items: cluster.map((m) => ({
          id: m.id,
          key: m.key,
          text: m.text,
          category: m.category,
          updatedAt: m.updatedAt,
        })),
      });
    }
  }

  return groups;
}

export function rankMemoriesByRelevance(
  items: MemoryDto[],
  query: string,
  limit = 8
): Array<MemoryDto & { score: number }> {
  const qTokens = tokenize(query);
  const scored = items
    .filter((m) => !m.deletedAt && !m.archived && !m.ephemeral)
    .map((m) => {
      const hay = `${m.key} ${m.text} ${m.category} ${m.tags.join(" ")}`.toLowerCase();
      let score = m.pinned ? 2.5 : 0;
      if (qTokens.size === 0) {
        score += m.confidence / 100;
      } else {
        let matched = 0;
        for (const tok of qTokens) {
          if (hay.includes(tok)) {
            matched += 1;
            score += m.key.toLowerCase().includes(tok) ? 2.0 : 1.0;
          }
        }
        if (matched === 0 && !m.pinned) return { ...m, score: 0 };
        score += (matched / qTokens.size) * 2.0;
      }
      // Subtle recency boost (last 14 days)
      const ageDays = Math.max(0, (Date.now() - Date.parse(m.updatedAt || m.createdAt || "")) / 86_400_000);
      if (Number.isFinite(ageDays) && ageDays < 14) {
        score += ((14 - ageDays) / 14) * 0.6;
      }
      score += (m.confidence / 100) * 0.4;
      return { ...m, score: Number(score.toFixed(3)) };
    })
    .filter((m) => m.score > 0);

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(25, limit)));
}

export async function listUserMemories(
  userId: number,
  opts: { category?: string; includeArchived?: boolean; includeTrash?: boolean; includeEphemeral?: boolean } = {}
): Promise<MemoryDto[]> {
  const conds = [eq(memories.userId, userId)];
  if (!opts.includeTrash) conds.push(isNull(memories.deletedAt));
  if (!opts.includeEphemeral) conds.push(eq(memories.ephemeral, false));
  if (opts.category && opts.category !== "all") conds.push(eq(memories.category, opts.category));

  const rows = await db
    .select()
    .from(memories)
    .where(and(...conds))
    .orderBy(desc(memories.pinned), desc(memories.updatedAt));

  return rows
    .map(toDto)
    .filter((m) => (opts.includeArchived ? true : !m.archived));
}

export async function upsertUserMemory(
  userId: number,
  input: MemoryInput
): Promise<{ memory: MemoryDto; deduplicated: boolean; updatedExisting: boolean }> {
  const cleanText = redactSecretsInText(input.text).trim().slice(0, 4000);
  const cleanKey = (input.key || cleanText.slice(0, 60)).trim().slice(0, 120);
  const normKey = normalizeMemoryKey(cleanKey, cleanText);
  const now = new Date();
  const clientId = safeId(input.id, "mem");
  const isEphemeral = Boolean(input.ephemeral);

  // Check for existing active row by clientId or normalizedKey (never cross users!)
  const existingRows = await db
    .select()
    .from(memories)
    .where(and(eq(memories.userId, userId), eq(memories.ephemeral, isEphemeral), isNull(memories.deletedAt)));

  const exactById = input.id ? existingRows.find((r) => r.clientId === input.id) : undefined;
  const exactByKey = existingRows.find((r) => (r.normalizedKey || normalizeMemoryKey(r.key, r.text)) === normKey);
  const nearDup = !exactById && !exactByKey
    ? existingRows.find((r) => jaccardSimilarity(r.text, cleanText) >= 0.85)
    : undefined;

  const target = exactById || exactByKey || nearDup;
  if (target) {
    const [updated] = await db
      .update(memories)
      .set({
        key: cleanKey,
        normalizedKey: normKey,
        text: cleanText,
        category: input.category || target.category,
        source: input.source || target.source,
        tagsJson: input.tags !== undefined ? input.tags : target.tagsJson || [],
        pinned: input.pinned !== undefined ? input.pinned : target.pinned,
        archived: input.archived !== undefined ? input.archived : target.archived,
        confidence: input.confidence !== undefined ? input.confidence : target.confidence,
        updatedAt: now,
      })
      .where(and(eq(memories.id, target.id), eq(memories.userId, userId)))
      .returning();

    return {
      memory: toDto(updated),
      deduplicated: !exactById,
      updatedExisting: true,
    };
  }

  const [inserted] = await db
    .insert(memories)
    .values({
      userId,
      clientId,
      key: cleanKey,
      normalizedKey: normKey,
      text: cleanText,
      category: input.category || "Personal",
      source: input.source || "manual",
      tagsJson: input.tags || [],
      pinned: Boolean(input.pinned),
      archived: Boolean(input.archived),
      confidence: typeof input.confidence === "number" ? input.confidence : 90,
      ephemeral: isEphemeral,
      deletedAt: null,
      createdAt: now.toISOString().slice(0, 10),
      updatedAt: now,
    })
    .returning();

  return { memory: toDto(inserted), deduplicated: false, updatedExisting: false };
}

export async function updateUserMemory(
  userId: number,
  clientId: string,
  patch: Partial<MemoryInput>
): Promise<MemoryDto | null> {
  const existing = await db
    .select()
    .from(memories)
    .where(and(eq(memories.userId, userId), eq(memories.clientId, clientId)))
    .limit(1);
  if (!existing[0]) return null;

  const nextKey = patch.key !== undefined ? patch.key : existing[0].key;
  const nextText = patch.text !== undefined ? redactSecretsInText(patch.text) : existing[0].text;
  const [updated] = await db
    .update(memories)
    .set({
      key: nextKey,
      normalizedKey: normalizeMemoryKey(nextKey, nextText),
      text: nextText,
      category: patch.category !== undefined ? patch.category : existing[0].category,
      source: patch.source !== undefined ? patch.source : existing[0].source,
      tagsJson: patch.tags !== undefined ? patch.tags : existing[0].tagsJson || [],
      pinned: patch.pinned !== undefined ? patch.pinned : existing[0].pinned,
      archived: patch.archived !== undefined ? patch.archived : existing[0].archived,
      confidence: patch.confidence !== undefined ? patch.confidence : existing[0].confidence,
      ephemeral: patch.ephemeral !== undefined ? patch.ephemeral : existing[0].ephemeral,
      updatedAt: new Date(),
    })
    .where(and(eq(memories.id, existing[0].id), eq(memories.userId, userId)))
    .returning();

  return updated ? toDto(updated) : null;
}

export async function deleteUserMemory(
  userId: number,
  clientId: string,
  permanent = false
): Promise<boolean> {
  if (permanent) {
    const deleted = await db
      .delete(memories)
      .where(and(eq(memories.userId, userId), eq(memories.clientId, clientId)))
      .returning({ id: memories.id });
    return deleted.length > 0;
  }
  const updated = await db
    .update(memories)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(memories.userId, userId), eq(memories.clientId, clientId), isNull(memories.deletedAt)))
    .returning({ id: memories.id });
  return updated.length > 0;
}

export async function restoreUserMemory(userId: number, clientId: string): Promise<MemoryDto | null> {
  const [updated] = await db
    .update(memories)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(and(eq(memories.userId, userId), eq(memories.clientId, clientId), isNotNull(memories.deletedAt)))
    .returning();
  return updated ? toDto(updated) : null;
}

export async function retrieveRelevantMemories(
  userId: number,
  query: string,
  limit = 6
): Promise<Array<MemoryDto & { score: number }>> {
  const all = await listUserMemories(userId, { includeArchived: false, includeTrash: false, includeEphemeral: false });
  const ranked = rankMemoriesByRelevance(all, query, limit);
  if (ranked.length > 0) {
    const now = new Date();
    // Best-effort touch of lastRetrievedAt for auditing/freshness
    await Promise.all(
      ranked.slice(0, 6).map((m) =>
        db
          .update(memories)
          .set({ lastRetrievedAt: now })
          .where(and(eq(memories.userId, userId), eq(memories.clientId, m.id)))
          .catch(() => {})
      )
    );
  }
  return ranked;
}

export async function clearEphemeralContext(userId: number): Promise<number> {
  const rows = await db
    .delete(memories)
    .where(and(eq(memories.userId, userId), eq(memories.ephemeral, true)))
    .returning({ id: memories.id });
  return rows.length;
}
