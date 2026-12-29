import {
  AgentDefinition,
  OrchestratorRunResult,
  OrchestratorTaskNode,
} from "../types/agents";

export interface SecurityPreFlightVerdict {
  allowed: boolean;
  requiresConfirmation: boolean;
  reason?: string;
}

const HARD_BLOCKED_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bsudo\b/i, reason: "Silent sudo privilege escalation is strictly blocked." },
  { pattern: /\brm\s+-rf\s+\//i, reason: "Destructive root filesystem deletion is blocked." },
  { pattern: /\/etc\/shadow|\/etc\/passwd|id_rsa|\.ssh\/|\.gnupg\//i, reason: "Access to sensitive OS credentials is blocked." },
  { pattern: /\bprocess\.env\b|\bAPI_KEY\b.*exfiltrat/i, reason: "Credential/secret extraction is blocked." },
  { pattern: /169\.254\.169\.254/i, reason: "Cloud metadata SSRF target is blocked." },
];

export function securityPreFlightCheck(
  node: OrchestratorTaskNode,
  agent?: AgentDefinition
): SecurityPreFlightVerdict {
  if (!agent) {
    return {
      allowed: false,
      requiresConfirmation: false,
      reason: `Assigned agent "${node.assignedAgentId}" was not found.`,
    };
  }
  if (!agent.enabled) {
    return {
      allowed: false,
      requiresConfirmation: false,
      reason: `Agent "${agent.name}" is disabled.`,
    };
  }

  for (const rule of HARD_BLOCKED_PATTERNS) {
    if (rule.pattern.test(node.inputPrompt) || rule.pattern.test(node.title)) {
      return {
        allowed: false,
        requiresConfirmation: false,
        reason: rule.reason,
      };
    }
  }

  const elevatedKeywords =
    /\b(delete|remove|hatao|send\s+email|execute\s+shell|run\s+command|submit\s+form|write\s+file|move\s+file|restart|reboot|power\s*off|shutdown|band\s*karo)\b/i;
  const isDestructive = elevatedKeywords.test(node.inputPrompt);
  if (isDestructive) {
    return {
      allowed: true,
      requiresConfirmation: true,
      reason: `Elevated destructive/system action requires explicit user approval.`,
    };
  }
  if (agent.permissionTier >= 2) {
    let alwaysAllow = false;
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem("mayra_always_allow_v1") : null;
      if (raw) alwaysAllow = Boolean((JSON.parse(raw) as { alwaysAllowAll?: boolean }).alwaysAllowAll);
    } catch {}
    if (!alwaysAllow) {
      return {
        allowed: true,
        requiresConfirmation: true,
        reason: `Tier ${agent.permissionTier} elevated operation requires explicit user approval.`,
      };
    }
  }

  return { allowed: true, requiresConfirmation: false };
}

export interface LeaderRouteDecision {
  leader: AgentDefinition;
  delegate: AgentDefinition;
  reason: string;
  confidence: number;
  secondaryAgents: AgentDefinition[];
}

export function routeCommandWithLeader(
  command: string,
  agents: AgentDefinition[]
): LeaderRouteDecision {
  const enabled = agents.filter((a) => a.enabled);
  const pool = enabled.length > 0 ? enabled : agents;
  const findBy = (id: string) => pool.find((a) => a.id === id || a.role === id);
  const leader = findBy("orchestrator") || pool[0];
  const text = command.trim();

  const matches: Array<{ agentId: string; pattern: RegExp; reason: string; confidence: number }> = [
    {
      agentId: "greeting",
      pattern:
        /^(hi|hello|hey|hii+|helo|namaste|namaskar|assalam|good\s*(morning|afternoon|evening|night)|ohayo|konnichiwa|konbanwa|oya?sumi|kaise\s*ho|kya\s*haal|how\s*are\s*you|yo|sup|welcome\b)[\s!.,?]*$/i,
      reason: "Greeting / casual conversation detected — replies in existing tab without opening new tabs.",
      confidence: 0.96,
    },
    {
      agentId: "japanese",
      pattern:
        /[\u3040-\u30ff\u4e00-\u9faf]|\b(japanese|japani|nihongo|hiragana|katakana|kanji|jlpt|romaji|arigato|sensei|konnichiwa|ohayo|sayonara|japanese\s+mein|translate.*japanese)\b/i,
      reason: "Japanese language / JLPT / Kanji request routed to Japanese Sensei.",
      confidence: 0.94,
    },
    {
      agentId: "diagnostics",
      pattern:
        /\b(diagnos|self[- ]?heal|auto[- ]?heal|crash|health\s*check|root\s*cause|recover|recovery|http\s*(4\d\d|5\d\d)|quota|rate\s*limit|dependency\s*conflict|server\s*down|offline\s*helper|not\s*working|fix\s+error|freeze|hang|memory\s*leak)\b/i,
      reason: "System health, error diagnosis, or self-healing task routed to Aegis.",
      confidence: 0.95,
    },
    {
      agentId: "pc_control",
      pattern:
        /\b(restart|reboot|power\s*off|shutdown|turn\s*off\s*(pc|desktop|laptop|computer|system)|(pc|desktop|laptop|computer|system)\s*(ko\s*)?(restart|reboot|band\s*karo|power\s*off|shutdown)|volume|brightness|mute|unmute|screenshot|open\s+app|focus\s+window|terminal\s+command|run\s+in\s+terminal|media\s+(play|pause|next))\b/i,
      reason: "Desktop / terminal / system control request (confirmation required for risky ops).",
      confidence: 0.94,
    },
    {
      agentId: "qa_testing",
      pattern:
        /\b(qa|verify|verification|unit\s*test|integration\s*test|regression|test\s*suite|lint|typecheck|quality\s*check|edge\s*case|audit\s*build)\b/i,
      reason: "Testing, QA, and verification task routed to Verifier.",
      confidence: 0.93,
    },
    {
      agentId: "browser",
      pattern:
        /\b(browser|website|webpage|url|scrape|browse|playwright|form|flipkart|amazon|youtube|google\s+search|chrome|firefox|open\s+site|tab\s+kholo|search\s+online|play\s+.*(song|music|video)|next\s+(song|track|video)|previous\s+(song|track|video)|gaana\s*(bajao|chalao|roko)|agla\s+gaana)\b/i,
      reason: "Browser automation / YouTube playback / web task routed to Aria.",
      confidence: 0.93,
    },
    {
      agentId: "security",
      pattern:
        /\b(cyber|cybersecurity|security|hack|ethical\s*hack|pentest|nmap|burp|wireshark|metasploit|kali|vulnerab|security\s+audit|firewall|phishing|opsec|password|sandbox|symlink|ssrf|xss|sql\s*injection|cve)\b/i,
      reason: "Cybersecurity / Kali defense / safety audit task routed to Sentinel.",
      confidence: 0.93,
    },
    {
      agentId: "file_manager",
      pattern:
        /\b(folder|directory|downloads|pdf|organize|move\s+file|rename\s+file|cleanup|clean\s+up|trash|delete\s+file|delete\s+folder|remove\s+file|hatao|dilit|create\s+file|save\s+note|list\s+files|find\s+files)\b/i,
      reason: "File management / organize / delete task delegated to Vault.",
      confidence: 0.91,
    },
    {
      agentId: "uiux",
      pattern:
        /\b(ui\s*\/?\s*ux|ui|ux|design|layout|contrast|css|tailwind|theme|responsive|accessibility|wcag|font|typography|hud|dashboard\s*look|animation)\b/i,
      reason: "UI/UX, visual design, or accessibility task routed to Prism.",
      confidence: 0.89,
    },
    {
      agentId: "coding",
      pattern:
        /\b(code|bug|debug|typescript|react|python|api|refactor|sql|function|script|error\s*fix|compile|\.tsx?|\.py|\.cjs)\b/i,
      reason: "Software engineering / debugging request routed to Codeforge.",
      confidence: 0.9,
    },
    {
      agentId: "gmail",
      pattern: /\b(gmail|email|mail|inbox|reply\s+mail|draft\s+email)\b/i,
      reason: "Email / messaging request routed to Hermes.",
      confidence: 0.9,
    },
    {
      agentId: "reminder",
      pattern: /\b(reminder|routine|schedule|calendar|task|habit|deadline|tomorrow|daily|alarm)\b/i,
      reason: "Schedule / routine task routed to Chronos.",
      confidence: 0.88,
    },
    {
      agentId: "notification",
      pattern: /\b(notify|notification|alert|ping)\b/i,
      reason: "Notification request routed to Pulse.",
      confidence: 0.86,
    },
    {
      agentId: "memory",
      pattern: /\b(remember|memory|save\s+fact|yaad\s+rakh|preference|profile)\b/i,
      reason: "Memory / preference storage routed to Mnemo.",
      confidence: 0.88,
    },
    {
      agentId: "voice_assistant",
      pattern: /\b(voice|speak|tts|audio|pronounce|bolo|sunao)\b/i,
      reason: "Voice phrasing / speech request routed to Echo.",
      confidence: 0.85,
    },
    {
      agentId: "project_manager",
      pattern: /\b(milestone|roadmap|project\s+plan|timeline|sprint|deliverable)\b/i,
      reason: "Project planning request routed to Atlas.",
      confidence: 0.86,
    },
    {
      agentId: "research",
      pattern: /\b(research|compare|analyze|investigate|find\s+out|summary|explain|what\s+is|kya\s+hai|batao)\b/i,
      reason: "Research / explanation request routed to Nova.",
      confidence: 0.8,
    },
  ];

  const hits: Array<{ agent: AgentDefinition; reason: string; confidence: number }> = [];
  for (const m of matches) {
    if (m.pattern.test(text)) {
      const ag = findBy(m.agentId);
      if (ag && !hits.some((h) => h.agent.id === ag.id)) {
        hits.push({ agent: ag, reason: m.reason, confidence: m.confidence });
      }
    }
  }

  // Broader greeting fallback for short "hi mayra" / "hello there" phrases
  if (hits.length === 0 && /\b(hello|hi|hey|namaste|kya\s+haal|kaise\s+ho)\b/i.test(text) && text.length <= 42) {
    const hana = findBy("greeting");
    if (hana) {
      hits.push({
        agent: hana,
        reason: "Friendly greeting handled directly in the existing tab.",
        confidence: 0.84,
      });
    }
  }

  if (hits.length === 0) {
    const fallback =
      findBy("research") ||
      findBy("greeting") ||
      pool.find((a) => a.id !== "orchestrator") ||
      leader;
    return {
      leader,
      delegate: fallback,
      reason: "General command handled by MAYRA Leader with default specialist support.",
      confidence: 0.65,
      secondaryAgents: [],
    };
  }

  const looksMultiIntent = /\b(and|then|after\s+that|also|aur|phir|fir|baad\s+mein)\b|[;,\n]/i.test(text);
  return {
    leader,
    delegate: hits[0].agent,
    reason: hits[0].reason,
    confidence: hits[0].confidence,
    secondaryAgents: looksMultiIntent ? hits.slice(1, 3).map((h) => h.agent) : [],
  };
}

function pickBestAgentForClause(
  clause: string,
  enabledAgents: AgentDefinition[]
): AgentDefinition {
  return routeCommandWithLeader(clause, enabledAgents).delegate;
}

export function decomposeGoalIntoDag(
  goal: string,
  agents: AgentDefinition[]
): OrchestratorTaskNode[] {
  const cleanGoal = goal.trim();
  const enabled = agents.filter((a) => a.enabled);
  if (!cleanGoal || enabled.length === 0) return [];

  // Split sequential markers ("then", "after that", ";", numbered lines) first
  const sequentialStages = cleanGoal
    .split(/\s*(?:;|\bthen\b|\bafter that\b|\band then\b|\n+)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const stages = sequentialStages.length > 0 ? sequentialStages : [cleanGoal];
  const nodes: OrchestratorTaskNode[] = [];
  const seenSignatures = new Set<string>();
  let previousStageIds: string[] = [];

  for (let sIdx = 0; sIdx < stages.length; sIdx++) {
    const stageText = stages[sIdx];
    // Split parallel clauses within a stage by " and " or "," when each side looks substantial
    const parallelParts = stageText
      .split(/\s*(?:,\s*(?=[a-z0-9])|\band\b)\s*/i)
      .map((p) => p.trim())
      .filter((p) => p.length >= 4);

    const clauses = parallelParts.length > 1 ? parallelParts : [stageText];
    const currentStageIds: string[] = [];

    for (const clause of clauses) {
      const assigned = pickBestAgentForClause(clause, enabled);
      const signature = `${assigned.id}::${clause.toLowerCase().replace(/\s+/g, " ").trim()}`;
      if (seenSignatures.has(signature)) continue;
      seenSignatures.add(signature);

      const nodeId = `task_${nodes.length + 1}`;
      currentStageIds.push(nodeId);
      nodes.push({
        id: nodeId,
        title: `${assigned.name}: ${clause.length > 52 ? `${clause.slice(0, 49)}...` : clause}`,
        assignedAgentId: assigned.id,
        assignedAgentName: assigned.name,
        dependsOn: [...previousStageIds],
        inputPrompt: clause,
        status: "pending",
        retries: 0,
      });
    }

    if (currentStageIds.length > 0) {
      previousStageIds = currentStageIds;
    }
  }

  // Add Security review gate automatically before elevated tasks if security agent is enabled and not already present
  const securityAgent = enabled.find((a) => a.id === "security");
  const hasElevated = nodes.some((n) => {
    const ag = enabled.find((a) => a.id === n.assignedAgentId);
    return (ag?.permissionTier || 0) >= 2;
  });
  if (securityAgent && hasElevated && nodes.length >= 2 && !nodes.some((n) => n.assignedAgentId === "security")) {
    const auditId = `task_security_audit`;
    const firstElevated = nodes.find((n) => {
      const ag = enabled.find((a) => a.id === n.assignedAgentId);
      return (ag?.permissionTier || 0) >= 2;
    });
    if (firstElevated) {
      nodes.unshift({
        id: auditId,
        title: `${securityAgent.name}: Pre-Flight Safety Audit`,
        assignedAgentId: securityAgent.id,
        assignedAgentName: securityAgent.name,
        dependsOn: [],
        inputPrompt: `Review safety boundaries, allowed paths, and confirmation gates for goal: ${cleanGoal}`,
        status: "pending",
        retries: 0,
      });
      firstElevated.dependsOn = Array.from(new Set([auditId, ...firstElevated.dependsOn]));
    }
  }

  // Add QA verification node for multi-step build/fix/diagnostics goals when Verifier is enabled
  const qaAgent = enabled.find((a) => a.id === "qa_testing");
  const needsQa =
    nodes.length >= 2 &&
    /\b(fix|build|upgrade|deploy|refactor|diagnos|heal|recover|create|implement|automate)\b/i.test(cleanGoal);
  if (qaAgent && needsQa && !nodes.some((n) => n.assignedAgentId === "qa_testing")) {
    const workerLeaves = nodes
      .filter((n) => !nodes.some((other) => other.dependsOn.includes(n.id)))
      .map((n) => n.id);
    nodes.push({
      id: "task_qa_verify",
      title: `${qaAgent.name}: Result Verification`,
      assignedAgentId: qaAgent.id,
      assignedAgentName: qaAgent.name,
      dependsOn: workerLeaves,
      inputPrompt: `Verify upstream outputs for goal "${cleanGoal}". Identify what succeeded, what failed or was skipped, any unverified assumptions, and concrete test steps.`,
      status: "pending",
      retries: 0,
    });
  }

  // Add Orchestrator synthesis node when there are multiple worker nodes
  const orchestrator = enabled.find((a) => a.id === "orchestrator");
  if (orchestrator && nodes.length > 1) {
    const leafIds = nodes
      .filter((n) => !nodes.some((other) => other.dependsOn.includes(n.id)))
      .map((n) => n.id);
    nodes.push({
      id: `task_synthesize`,
      title: `${orchestrator.name}: Final Synthesis`,
      assignedAgentId: orchestrator.id,
      assignedAgentName: orchestrator.name,
      dependsOn: leafIds,
      inputPrompt: `Synthesize all completed sub-agent outputs for goal "${cleanGoal}" into a concise final answer and highlight any skipped or blocked steps.`,
      status: "pending",
      retries: 0,
    });
  }

  return nodes;
}

export interface RunOrchestratorOptions {
  goal: string;
  agents: AgentDefinition[];
  presetNodes?: OrchestratorTaskNode[];
  maxConcurrentAgents?: number;
  executeNode: (params: {
    node: OrchestratorTaskNode;
    agent: AgentDefinition;
    enrichedPrompt: string;
    signal?: AbortSignal;
  }) => Promise<{ output: string; providerUsed?: string; modelUsed?: string }>;
  onConfirmTier2?: (
    node: OrchestratorTaskNode,
    agent: AgentDefinition,
    reason: string
  ) => Promise<boolean>;
  onUpdate?: (nodes: OrchestratorTaskNode[]) => void;
  signal?: AbortSignal;
}

export async function runOrchestratorPipeline(
  options: RunOrchestratorOptions
): Promise<OrchestratorRunResult> {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const maxConcurrency = Math.max(1, Math.min(4, Math.floor(options.maxConcurrentAgents || 2)));
  const agentMap = new Map(options.agents.map((a) => [a.id, a]));

  const nodes: OrchestratorTaskNode[] = (
    options.presetNodes && options.presetNodes.length > 0
      ? options.presetNodes.map((n) => ({ ...n, dependsOn: [...n.dependsOn] }))
      : decomposeGoalIntoDag(options.goal, options.agents)
  );

  const emit = () => {
    options.onUpdate?.(nodes.map((n) => ({ ...n, dependsOn: [...n.dependsOn] })));
  };
  emit();

  if (nodes.length === 0) {
    return {
      runId: `orch-${startedMs}`,
      goal: options.goal,
      status: "failed",
      nodes: [],
      summary: "No enabled agents available to process this goal.",
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - startedMs,
    };
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const runningPromises = new Set<Promise<void>>();

  const isTerminal = (s: OrchestratorTaskNode["status"]) =>
    s === "completed" || s === "failed" || s === "skipped" || s === "blocked";

  const executedFingerprints = new Set<string>();
  const MAX_LOOP_ITERATIONS = Math.max(12, nodes.length * 4);
  let loopCount = 0;

  const executeSingleNode = async (node: OrchestratorTaskNode) => {
    const agent = agentMap.get(node.assignedAgentId);
    const verdict = securityPreFlightCheck(node, agent);
    if (!verdict.allowed || !agent) {
      node.status = "blocked";
      node.securityNote = verdict.reason;
      node.error = verdict.reason || "Blocked by Security Pre-Flight check.";
      emit();
      return;
    }

    // Prevent duplicate identical agent executions within the same DAG run
    const fingerprint = `${agent.id}::${node.inputPrompt.trim().toLowerCase().slice(0, 180)}`;
    if (executedFingerprints.has(fingerprint)) {
      node.status = "skipped";
      node.error = `Skipped duplicate task for ${agent.name} (already executed in this run).`;
      emit();
      return;
    }
    executedFingerprints.add(fingerprint);

    if (verdict.requiresConfirmation) {
      node.status = "awaiting_confirmation";
      node.securityNote = verdict.reason;
      emit();
      const approved = options.onConfirmTier2
        ? await options.onConfirmTier2(node, agent, verdict.reason || "Elevated permission required")
        : false;
      if (!approved) {
        node.status = "blocked";
        node.error = "User declined or did not approve elevated Tier-2 operation.";
        emit();
        return;
      }
    }

    const upstreamContext = node.dependsOn
      .map((depId) => nodeMap.get(depId))
      .filter((d): d is OrchestratorTaskNode => Boolean(d && d.status === "completed" && d.output))
      .map((d) => `[Upstream ${d.assignedAgentName} (${d.id})]:\n${d.output}`)
      .join("\n\n");

    const enrichedPrompt = upstreamContext
      ? `${node.inputPrompt}\n\n---\nAllowed tools for ${agent.codename || agent.name}: ${agent.allowedTools.join(", ") || "none"}\nVerified Upstream Outputs:\n${upstreamContext}`
      : `${node.inputPrompt}\n\n---\nAllowed tools for ${agent.codename || agent.name}: ${agent.allowedTools.join(", ") || "none"}`;

    node.status = "running";
    emit();

    const t0 = Date.now();
    const maxAttempts = 2; // initial attempt + 1 safe retry
    let lastError = "";

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (options.signal?.aborted) {
        node.status = "skipped";
        node.error = "Aborted by user.";
        node.durationMs = Date.now() - t0;
        emit();
        return;
      }
      try {
        const res = await options.executeNode({
          node,
          agent,
          enrichedPrompt,
          signal: options.signal,
        });
        const outputText = String(res.output || "").trim();
        if (!outputText) {
          throw new Error("Agent returned an empty result — refusing to report fake completion.");
        }
        node.status = "completed";
        node.output = outputText;
        node.providerUsed = res.providerUsed;
        node.modelUsed = res.modelUsed;
        node.durationMs = Date.now() - t0;
        emit();
        return;
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt === 0) {
          node.retries += 1;
        }
      }
    }

    node.status = "failed";
    node.error = lastError || "Agent execution failed.";
    node.durationMs = Date.now() - t0;
    emit();
  };

  while (true) {
    loopCount += 1;
    if (loopCount > MAX_LOOP_ITERATIONS) {
      for (const n of nodes) {
        if (!isTerminal(n.status)) {
          n.status = "blocked";
          n.error = "Orchestrator loop guard triggered (exceeded max iterations).";
        }
      }
      emit();
      break;
    }

    if (options.signal?.aborted) {
      for (const n of nodes) {
        if (!isTerminal(n.status) && n.status !== "running") {
          n.status = "skipped";
          n.error = "Run aborted.";
        }
      }
      emit();
      break;
    }

    // Mark nodes whose dependencies failed/blocked/skipped as skipped
    let markedSkipped = false;
    for (const node of nodes) {
      if (node.status !== "pending") continue;
      const failedDep = node.dependsOn
        .map((id) => nodeMap.get(id))
        .find((d) => d && (d.status === "failed" || d.status === "blocked" || d.status === "skipped"));
      if (failedDep) {
        node.status = "skipped";
        node.error = `Skipped because dependency "${failedDep.id}" ended with status "${failedDep.status}".`;
        markedSkipped = true;
      }
    }
    if (markedSkipped) emit();

    // Find ready nodes
    const readyNodes = nodes.filter((n) => {
      if (n.status !== "pending") return false;
      return n.dependsOn.every((depId) => nodeMap.get(depId)?.status === "completed");
    });

    while (readyNodes.length > 0 && runningPromises.size < maxConcurrency) {
      const nextNode = readyNodes.shift()!;
      const p = executeSingleNode(nextNode).finally(() => {
        runningPromises.delete(p);
      });
      runningPromises.add(p);
    }

    if (runningPromises.size === 0) {
      // Any remaining pending nodes indicate a dependency cycle or missing dependency
      for (const n of nodes) {
        if (n.status === "pending") {
          n.status = "blocked";
          n.error = "Unresolvable dependency cycle or missing upstream node.";
        }
      }
      emit();
      break;
    }

    await Promise.race(Array.from(runningPromises));
  }

  const completedCount = nodes.filter((n) => n.status === "completed").length;
  const failedOrBlocked = nodes.filter(
    (n) => n.status === "failed" || n.status === "blocked" || n.status === "skipped"
  ).length;

  const overallStatus: OrchestratorRunResult["status"] = options.signal?.aborted
    ? "aborted"
    : completedCount === 0
      ? "failed"
      : failedOrBlocked > 0
        ? "partial"
        : "completed";

  const synthesisNode = nodes.find((n) => n.id === "task_synthesize" && n.status === "completed");
  const summary =
    synthesisNode?.output ||
    nodes
      .filter((n) => n.status === "completed" && n.output)
      .map((n) => `### ${n.assignedAgentName}\n${n.output}`)
      .join("\n\n") ||
    `Orchestration ended with status "${overallStatus}" (${completedCount}/${nodes.length} completed).`;

  return {
    runId: `orch-${startedMs}`,
    goal: options.goal,
    status: overallStatus,
    nodes,
    summary,
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startedMs,
  };
}
