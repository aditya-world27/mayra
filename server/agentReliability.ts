export const MAX_AGENT_STEPS = 25;
export const MAX_REPEATED_TOOL_ERRORS = 3;

export type AgentStopReason =
  | "completed"
  | "max_steps"
  | "repeated_error"
  | "empty_model_response";

export interface MinimalTraceEntry {
  step?: number;
  tool: string;
  status: string;
  detail?: string;
}

export interface MinimalActionEntry {
  title: string;
  subtitle?: string;
  verified?: boolean;
}

/**
 * Produces a stable normalized signature for a failed tool call response.
 * Returns null if the call succeeded or returned "unverified" (which must never
 * count as a repeated failure).
 */
export function normalizeToolError(
  toolName: string,
  toolResponse: Record<string, unknown> | null | undefined
): string | null {
  if (!toolResponse) return null;
  if (toolResponse.ok !== false) return null;
  if (toolResponse.status === "unverified" || toolResponse.unverified === true) {
    return null;
  }
  const rawErr = String(
    toolResponse.error ||
      toolResponse.stderr ||
      toolResponse.message ||
      "unknown error"
  )
    .trim()
    .toLowerCase();
  const normalizedErr = rawErr
    .replace(/\b0x[0-9a-f]+\b/g, "<hex>")
    .replace(/\b\d{4}-\d{2}-\d{2}t[\d:.z+-]+\b/g, "<ts>")
    .replace(/\b\d{10,}\b/g, "<num>")
    .replace(/\s+/g, " ")
    .slice(0, 180);
  return `${toolName.trim().toLowerCase()}::${normalizedErr}`;
}

/**
 * Tracks repeated identical tool errors across agent steps.
 * Returns shouldAbort=true once the same normalized error occurs MAX_REPEATED_TOOL_ERRORS (3) times.
 */
export function recordToolError(
  counts: Record<string, number>,
  toolName: string,
  toolResponse: Record<string, unknown> | null | undefined
): { signature: string | null; count: number; shouldAbort: boolean } {
  const sig = normalizeToolError(toolName, toolResponse);
  if (!sig) {
    return { signature: null, count: 0, shouldAbort: false };
  }
  const nextCount = (counts[sig] || 0) + 1;
  counts[sig] = nextCount;
  return {
    signature: sig,
    count: nextCount,
    shouldAbort: nextCount >= MAX_REPEATED_TOOL_ERRORS,
  };
}

/**
 * Guarantees a non-empty plain-language text summary when an agent loop ends
 * (normally, after hitting MAX_AGENT_STEPS, after 3 repeated identical errors,
 * or when the model returns an empty final message).
 */
export function buildAgentSummary(params: {
  actions?: MinimalActionEntry[];
  trace?: MinimalTraceEntry[];
  stopReason?: AgentStopReason;
  repeatedErrorDetail?: string;
  stepsUsed?: number;
}): string {
  const actions = params.actions || [];
  const trace = params.trace || [];
  const okCount = trace.filter(
    (t) => t.status === "verified" || t.status === "ok" || t.status === "unverified"
  ).length;
  const errCount = trace.filter((t) => t.status === "error").length;

  const actionNames = actions
    .map((a) => a.title?.trim())
    .filter((t): t is string => Boolean(t));
  const uniqueActions = Array.from(new Set(actionNames)).slice(0, 6);

  const parts: string[] = [];
  if (params.stopReason === "repeated_error") {
    parts.push(
      `Stopped early because the same error repeated ${MAX_REPEATED_TOOL_ERRORS} times${
        params.repeatedErrorDetail ? ` (${params.repeatedErrorDetail})` : ""
      }.`
    );
  } else if (params.stopReason === "max_steps") {
    parts.push(
      `Reached the ${MAX_AGENT_STEPS}-step limit before completing everything.`
    );
  }

  if (uniqueActions.length > 0) {
    parts.push(`Actions attempted: ${uniqueActions.join(" · ")}.`);
  }

  if (trace.length > 0) {
    parts.push(
      `Summary: ${trace.length} step${trace.length === 1 ? "" : "s"} ran (${okCount} ok/unverified, ${errCount} failed).`
    );
  }

  if (parts.length === 0) {
    return params.stepsUsed
      ? `Completed after ${params.stepsUsed} step${params.stepsUsed === 1 ? "" : "s"}.`
      : "Done.";
  }

  return parts.join(" ");
}
