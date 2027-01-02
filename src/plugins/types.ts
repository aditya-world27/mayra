import { Type } from "@google/genai";
import { ClientActionPayload, PageId } from "../types/mayra";
import { GoogleServiceId } from "../lib/workspaceAuth";

export type PluginCategory =
  | "Google"
  | "Desktop"
  | "Productivity"
  | "Learning"
  | "Custom";

export type PluginStatus =
  | "connected"
  | "not_connected"
  | "error"
  | "disabled";

export type PluginRiskTier = "read" | "reversible" | "confirm-required";

export type ToolPermissionMode = "always_allow" | "ask" | "disabled";

export type PluginSettingFieldType =
  | "toggle"
  | "select"
  | "text"
  | "number"
  | "list";

export interface PluginSettingOption {
  label: string;
  value: string;
}

export interface PluginSettingField {
  key: string;
  label: string;
  type: PluginSettingFieldType;
  defaultValue: boolean | string | number | string[];
  description?: string;
  placeholder?: string;
  options?: PluginSettingOption[];
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  sensitive?: boolean;
}

export interface PluginToolParamProperty {
  type: "string" | "number" | "integer" | "boolean";
  description: string;
  enum?: string[];
}

export interface PluginToolParametersSchema {
  type: "object";
  properties: Record<string, PluginToolParamProperty>;
  required?: string[];
}

export interface PluginToolPreview {
  title: string;
  description: string;
  payloadPreview: string;
  destructive?: boolean;
}

export interface PluginToolExecutionContext {
  pluginId: string;
  settings: Record<string, unknown>;
  toolCallId?: string;
  requestDomainApproval: (domain: string, purpose: string) => Promise<boolean>;
}

export interface PluginToolExecutionOutcome {
  toolResponse: Record<string, unknown>;
  action?: ClientActionPayload;
  screenshotBase64?: string;
  screenshotMime?: string;
  summary?: string;
  undoAuditId?: string;
}

export interface PluginToolDef {
  name: string;
  description: string;
  parameters: PluginToolParametersSchema;
  riskTier: PluginRiskTier;
  /** Optional custom confirmation preview generator */
  previewBuilder?: (args: Record<string, unknown>) => PluginToolPreview;
  execute: (
    args: Record<string, unknown>,
    ctx: PluginToolExecutionContext
  ) => Promise<PluginToolExecutionOutcome>;
}

export interface PluginQuickAction {
  id: string;
  label: string;
  prompt: string;
  description?: string;
}

export interface PluginDataDisclosure {
  reads: string;
  writes: string;
  sentToModel: string;
}

export interface PluginManifest {
  id: string;
  name: string;
  iconKey: string;
  category: PluginCategory;
  description: string;
  version: string;
  isBuiltin?: boolean;
  pageId?: PageId;
  googleServiceId?: GoogleServiceId;
  requiredScopes: string[];
  permissionsSummary: string[];
  dataDisclosure: PluginDataDisclosure;
  tools: PluginToolDef[];
  settingsSchema: PluginSettingField[];
  quickActions: PluginQuickAction[];
  connectLabel?: string;
  defaultEnabled?: boolean;
}

export interface PluginActivityEntry {
  id: string;
  pluginId: string;
  pluginName: string;
  toolName: string;
  summary: string;
  status: "ok" | "error" | "denied" | "undone";
  timestamp: string;
  undoAuditId?: string;
}

export interface PluginConfirmationRequest {
  id: string;
  pluginId: string;
  pluginName: string;
  toolName: string;
  riskTier: PluginRiskTier;
  isFirstTimeUnlock?: boolean;
  title: string;
  description: string;
  payloadPreview: string;
  destructive?: boolean;
}

export interface CustomPluginToolHandlerSpec {
  kind: "http" | "script";
  method?: "GET" | "POST";
  urlTemplate?: string;
  headers?: Record<string, string>;
  bodyTemplate?: string;
  /** Pure JS body receiving `(args, ctx)` where `ctx = { settings, approvedFetch, log }` */
  script?: string;
}

export interface CustomPluginToolJsonSpec {
  name: string;
  description: string;
  riskTier: PluginRiskTier;
  parameters: PluginToolParametersSchema;
  handler: CustomPluginToolHandlerSpec;
}

export interface CustomPluginJsonSpec {
  id: string;
  name: string;
  description: string;
  version: string;
  category?: "Custom" | "Productivity" | "Learning";
  iconKey?: string;
  allowedDomains: string[];
  settingsSchema?: PluginSettingField[];
  quickActions?: PluginQuickAction[];
  dataDisclosure?: PluginDataDisclosure;
  tools: CustomPluginToolJsonSpec[];
}

export interface PluginsPersistedState {
  enabledMap: Record<string, boolean>;
  settingsMap: Record<string, Record<string, unknown>>;
  toolPermissions: Record<string, Record<string, ToolPermissionMode>>;
  firstConfirmedTools: Record<string, boolean>;
  approvedCustomDomains: Record<string, string[]>;
  customPlugins: CustomPluginJsonSpec[];
  activityLogs: PluginActivityEntry[];
}

export interface SerializedAiToolDeclaration {
  name: string;
  description: string;
  parameters: PluginToolParametersSchema;
}

export function mapParamTypeToGenAi(t: PluginToolParamProperty["type"]): Type {
  if (t === "number") return Type.NUMBER;
  if (t === "integer") return Type.INTEGER;
  if (t === "boolean") return Type.BOOLEAN;
  return Type.STRING;
}
