import React, { useCallback, useEffect, useState } from "react";
import { User } from "firebase/auth";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  OctagonX,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  GOOGLE_SERVICE_LABELS,
  GoogleServiceId,
  SERVICE_MIN_SCOPES,
  clearWorkspaceAccessToken,
  connectGoogleService,
  disconnectAllGoogleServices,
  getWorkspaceAccessTokenSync,
  hasServiceScopes,
  isWorkspaceEmergencyStopped,
  subscribeWorkspaceAuth,
  subscribeWorkspaceEmergencyStop,
} from "../../lib/workspaceAuth";
import { WorkspaceApiError, logWorkspaceActivity } from "../../lib/workspaceApi";
import { desktopBridge } from "../../lib/desktopBridge";
import { PageId } from "../../types/mayra";

export interface PendingWorkspaceMutation {
  title: string;
  description: string;
  previewText?: string;
  destructive?: boolean;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
}

export function useGoogleServiceConnection(serviceId: GoogleServiceId) {
  const [token, setToken] = useState<string | null>(() => getWorkspaceAccessTokenSync());
  const [wsUser, setWsUser] = useState<User | null>(null);
  const [hasRequiredScope, setHasRequiredScope] = useState<boolean>(() =>
    hasServiceScopes(serviceId)
  );
  const [emergencyStopped, setEmergencyStopped] = useState<boolean>(() =>
    isWorkspaceEmergencyStopped()
  );
  const [connecting, setConnecting] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubAuth = subscribeWorkspaceAuth((memTok, memUser) => {
      setToken(memTok);
      setWsUser(memUser);
      setHasRequiredScope(Boolean(memTok) && hasServiceScopes(serviceId));
    });
    const unsubStop = subscribeWorkspaceEmergencyStop((stopped) => {
      setEmergencyStopped(stopped);
    });
    return () => {
      unsubAuth();
      unsubStop();
    };
  }, [serviceId]);

  const connect = useCallback(
    async (extraScopes: string[] = []): Promise<string | null> => {
      setConnecting(true);
      setAuthNotice(null);
      try {
        const res = await connectGoogleService(serviceId, extraScopes);
        setToken(res.accessToken);
        setWsUser(res.user);
        setHasRequiredScope(true);
        logWorkspaceActivity(
          `${GOOGLE_SERVICE_LABELS[serviceId]} · Connected`,
          `Granted incremental permission for ${GOOGLE_SERVICE_LABELS[serviceId]}`,
          "ok",
          (`g_${serviceId}` as PageId)
        );
        return res.accessToken;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || "";
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
          setAuthNotice("Sign-in popup was closed. Click Connect to try again.");
        } else {
          setAuthNotice(
            err instanceof Error ? err.message : "Could not connect Google account."
          );
        }
        return null;
      } finally {
        setConnecting(false);
      }
    },
    [serviceId]
  );

  const disconnectAll = useCallback(() => {
    disconnectAllGoogleServices();
    setToken(null);
    setWsUser(null);
    setHasRequiredScope(false);
    setAuthNotice("Disconnected all Google services. In-memory OAuth token cleared.");
    logWorkspaceActivity(
      "Google Workspace · Disconnected All",
      "Cleared in-memory OAuth tokens and disconnected all Google services",
      "restricted",
      "integrations"
    );
  }, []);

  const parseError = useCallback(
    (err: unknown): { message: string; needsReconnect: boolean } => {
      if (err instanceof WorkspaceApiError) {
        if (err.isEmergencyStopped) {
          return { message: err.message, needsReconnect: false };
        }
        if (err.isUnauthorized) {
          clearWorkspaceAccessToken();
          setToken(null);
          setHasRequiredScope(false);
          return {
            message: "Your Google session expired. Click Reconnect to continue.",
            needsReconnect: true,
          };
        }
        if (err.isInsufficientScope) {
          return {
            message: err.message,
            needsReconnect: true,
          };
        }
        return { message: err.message, needsReconnect: false };
      }
      return {
        message: err instanceof Error ? err.message : "Google API request failed.",
        needsReconnect: false,
      };
    },
    []
  );

  return {
    token,
    wsUser,
    hasRequiredScope,
    emergencyStopped,
    connecting,
    authNotice,
    setAuthNotice,
    connect,
    disconnectAll,
    parseError,
  };
}

interface GoogleServiceShellProps {
  serviceId: GoogleServiceId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  token: string | null;
  wsUser: User | null;
  hasRequiredScope: boolean;
  emergencyStopped: boolean;
  connecting: boolean;
  loading: boolean;
  errorMsg: string | null;
  statusMsg: string | null;
  authNotice: string | null;
  pendingConfirm: PendingWorkspaceMutation | null;
  mutating: boolean;
  onConnect: () => void;
  onRefresh: () => void;
  onDisconnectAll: () => void;
  onAskMayra: () => void;
  onCancelConfirm: () => void;
  onRunConfirm: () => void;
  connectBenefits: string;
  alwaysShowContent?: React.ReactNode;
  children: React.ReactNode;
}

export const GoogleSignInOfficialButton: React.FC<{
  label: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ label, loading, disabled, onClick }) => (
  <button
    type="button"
    disabled={loading || disabled}
    onClick={onClick}
    className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white text-[#1f1f1f] hover:bg-neutral-100 border border-[#747775]/40 shadow-sm text-sm font-medium transition cursor-pointer disabled:opacity-60 shrink-0"
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
    <span>{loading ? "Connecting..." : label}</span>
  </button>
);

export const GoogleServiceShell: React.FC<GoogleServiceShellProps> = ({
  serviceId,
  title,
  subtitle,
  icon: Icon,
  token,
  wsUser,
  hasRequiredScope,
  emergencyStopped,
  connecting,
  loading,
  errorMsg,
  statusMsg,
  authNotice,
  pendingConfirm,
  mutating,
  onConnect,
  onRefresh,
  onDisconnectAll,
  onAskMayra,
  onCancelConfirm,
  onRunConfirm,
  connectBenefits,
  alwaysShowContent,
  children,
}) => {
  const isReady = Boolean(token) && hasRequiredScope && !emergencyStopped;
  const needsScopeGrant = Boolean(token) && !hasRequiredScope;

  const badge = emergencyStopped
    ? { label: "Paused · Emergency Stop", cls: "bg-rose-500/20 text-rose-300 border-rose-500/40" }
    : isReady
      ? { label: "Connected", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" }
      : needsScopeGrant
        ? { label: "Permission Needed", cls: "bg-amber-500/15 text-amber-300 border-amber-500/35" }
        : { label: "Not Connected", cls: "bg-white/5 text-neutral-300 border-white/15" };

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-4">
      {/* Header Bar */}
      <div className="mayra-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Icon className="w-5 h-5 shrink-0" style={{ color: "var(--m-accent)" }} />
            <h2 className="text-base sm:text-lg font-bold tracking-tight">{title}</h2>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.cls}`}>
              {badge.label}
            </span>
          </div>
          <p className="text-xs truncate" style={{ color: "var(--m-muted)" }}>
            {wsUser?.email ? `${wsUser.email} · ${subtitle}` : subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAskMayra}
            className="mayra-accent-btn px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask MAYRA about this</span>
          </button>

          {token && !emergencyStopped && (
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="mayra-panel px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          )}

          {token && (
            <button
              type="button"
              onClick={onDisconnectAll}
              className="mayra-panel px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 flex items-center gap-1 cursor-pointer"
              title="Clear memory tokens and disconnect all Google Workspace services"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Disconnect All Google</span>
              <span className="sm:hidden">Disconnect</span>
            </button>
          )}

          {emergencyStopped ? (
            <button
              type="button"
              onClick={() => void desktopBridge.resume()}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                desktopBridge.emergencyStop();
                logWorkspaceActivity(
                  "Workspace · Emergency Stop",
                  `Paused ${GOOGLE_SERVICE_LABELS[serviceId]} & all Google Workspace tools`,
                  "restricted",
                  `g_${serviceId}` as PageId
                );
              }}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Emergency Stop immediately pauses desktop & Google Workspace tools"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          )}
        </div>
      </div>

      {/* Emergency Stop Banner */}
      {emergencyStopped && (
        <div className="mayra-card p-4 border border-rose-500/50 bg-rose-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-200">
            <OctagonX className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Google Workspace Paused by Emergency Stop</div>
              <div className="opacity-85 mt-0.5">
                All Google Workspace reads and writes are blocked until you resume operations.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void desktopBridge.resume()}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Resume Workspace</span>
          </button>
        </div>
      )}

      {/* Alerts */}
      {authNotice && (
        <div className="mayra-panel p-3 border border-amber-500/40 text-xs text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{authNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mayra-panel p-3 border border-rose-500/40 text-xs text-rose-300 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onConnect}
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
            >
              Reconnect
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="mayra-card px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="mayra-panel p-3 border border-emerald-500/35 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Signed-Out / Incremental OAuth Connect Card */}
      {(!token || !hasRequiredScope) && !emergencyStopped && (
        <div className="mayra-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-sm font-bold flex items-center gap-2">
                <Icon className="w-4 h-4" style={{ color: "var(--m-accent)" }} />
                <span>
                  {needsScopeGrant
                    ? `Grant ${GOOGLE_SERVICE_LABELS[serviceId]} Permission`
                    : `Connect ${GOOGLE_SERVICE_LABELS[serviceId]}`}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: "var(--m-muted)" }}>
                {connectBenefits}
              </p>
              <div className="text-[11px]" style={{ color: "var(--m-muted)" }}>
                <span className="font-semibold">Incremental least-privilege scopes requested:</span>{" "}
                {SERVICE_MIN_SCOPES[serviceId].map((s) => s.replace("https://www.googleapis.com/auth/", "")).join(", ")}
              </div>
            </div>

            <GoogleSignInOfficialButton
              label={
                needsScopeGrant
                  ? `Grant ${GOOGLE_SERVICE_LABELS[serviceId]} Access`
                  : `Sign in with Google`
              }
              loading={connecting}
              onClick={onConnect}
            />
          </div>
        </div>
      )}

      {/* Always-available Local Content */}
      {alwaysShowContent}

      {/* Main Content (only rendered when token + service permission + not paused) */}
      {isReady && children}

      {/* Mutation Confirmation Modal */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="mayra-card w-full max-w-md p-5 space-y-4 border border-amber-500/45">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    pendingConfirm.destructive ? "text-rose-400" : "text-amber-400"
                  }`}
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-bold">{pendingConfirm.title}</h4>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--m-muted)" }}>
                    {pendingConfirm.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={mutating}
                onClick={onCancelConfirm}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pendingConfirm.previewText && (
              <pre
                className="mayra-panel p-3 text-[11px] font-mono-tabular whitespace-pre-wrap break-words max-h-40 overflow-y-auto"
                style={{ color: "var(--m-text)" }}
              >
                {pendingConfirm.previewText}
              </pre>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={mutating}
                onClick={onCancelConfirm}
                className="mayra-panel px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={onRunConfirm}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  pendingConfirm.destructive
                    ? "bg-rose-600 hover:bg-rose-500 text-white"
                    : "mayra-accent-btn"
                }`}
              >
                {mutating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{mutating ? "Applying..." : pendingConfirm.confirmLabel || "Confirm"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
