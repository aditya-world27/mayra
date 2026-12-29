export interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function readJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  const ct = (res.headers.get("Content-Type") || "").toLowerCase();
  const text = await res.text().catch(() => "");
  if (!text) return null;
  const trimmed = text.trim();
  if (!ct.includes("application/json") && trimmed.startsWith("<")) {
    return null;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export async function fetchJsonSafe<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  try {
    const res = await fetch(input, init);
    const data = await readJsonSafe<T>(res);
    const errObj = data as unknown as { error?: string; detail?: string; message?: string } | null;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data,
        error: errObj?.error || errObj?.detail || errObj?.message || `Request failed (${res.status})`,
      };
    }
    if (data === null) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: "Server returned an unexpected non-JSON response.",
      };
    }
    return { ok: true, status: res.status, data, error: null };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : "Network request failed.",
    };
  }
}
