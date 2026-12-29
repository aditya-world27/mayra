import { AiProviderId } from "./aiProviders";

export type BuiltinAgentRoleId =
  | "orchestrator"
  | "greeting"
  | "japanese"
  | "voice_assistant"
  | "pc_control"
  | "file_manager"
  | "research"
  | "coding"
  | "project_manager"
  | "gmail"
  | "notification"
  | "reminder"
  | "memory"
  | "security"
  | "browser"
  | "diagnostics"
  | "uiux"
  | "qa_testing";

export type AgentRoleId = BuiltinAgentRoleId | (string & {});

export type AgentPermissionTier = 0 | 1 | 2;
export type AgentMemoryScope = "none" | "session" | "persistent";

export interface AgentDefinition {
  id: string;
  name: string;
  codename?: string;
  workSummary?: string;
  badgeColor?: string;
  isLeader?: boolean;
  role: AgentRoleId;
  description: string;
  systemInstructions: string;
  providerId: AiProviderId | "auto";
  modelId: string;
  allowedTools: string[];
  permissionTier: AgentPermissionTier;
  memoryScope: AgentMemoryScope;
  temperature: number;
  maxTokens: number;
  enabled: boolean;
  isBuiltin: boolean;
  tags?: string[];
}

export type OrchestratorTaskStatus =
  | "pending"
  | "running"
  | "awaiting_confirmation"
  | "completed"
  | "failed"
  | "skipped"
  | "blocked";

export interface OrchestratorTaskNode {
  id: string;
  title: string;
  assignedAgentId: string;
  assignedAgentName: string;
  dependsOn: string[];
  inputPrompt: string;
  status: OrchestratorTaskStatus;
  retries: number;
  output?: string;
  error?: string;
  durationMs?: number;
  providerUsed?: string;
  modelUsed?: string;
  securityNote?: string;
}

export interface OrchestratorRunResult {
  runId: string;
  goal: string;
  status: "completed" | "partial" | "failed" | "aborted";
  nodes: OrchestratorTaskNode[];
  summary: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
}
