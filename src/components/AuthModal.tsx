import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "../lib/authContext";
import { readJsonSafe } from "../lib/http";
import {
  getRememberPreference,
  hasLocalAdminAccount,
  isDbUnavailableResponse,
  listSavedLocalAccounts,
  type LocalAccountSummary,
  loginLocalAccount,
  loginLocalAccountWithPin,
  loginLocalAdminByPassword,
  registerLocalAccount,
  resetLocalAccountPassword,
  setupLocalAdmin,
} from "../lib/localAuthStore";
import type { UserAccount } from "../types/mayra";

type AuthMode = "admin" | "login" | "register" | "verify" | "forgot" | "reset";

interface AuthModalProps {
  open: boolean;
  gateMode?: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onAuthenticated?: (user: UserAccount) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  gateMode = false,
  initialMode = "login",
  onClose,
  onAuthenticated,
}) => {
  const {
    signInWithGoogle,
    refreshSession,
    setAccount,
    setLocalAuthMode,
    localAuthMode,
    account,
    emailDeliveryMode,
    authError,
  } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode === "login" ? "admin" : initialMode);
  const [email, setEmail] = useState(() => account?.email || getRememberPreference().lastEmail || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [quickPin, setQuickPin] = useState("");
  const [usePinLogin, setUsePinLogin] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getRememberPreference().remember);
  const [showPassword, setShowPassword] = useState(false);
  const [savedLocalAccounts, setSavedLocalAccounts] = useState<LocalAccountSummary[]>([]);
  const [adminSetupNeeded, setAdminSetupNeeded] = useState(false);
  const [adminSecretMissing, setAdminSecretMissing] = useState(false);
  const [adminBootstrapSecret, setAdminBootstrapSecret] = useState("");
  const [adminStatusChecked, setAdminStatusChecked] = useState(false);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [deliveryModeState, setDeliveryModeState] = useState<"production_smtp" | "development_preview">(
    emailDeliveryMode
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode === "login" ? "admin" : initialMode);
      const list = listSavedLocalAccounts();
      setSavedLocalAccounts(list);
      const pref = getRememberPreference();
      setRememberMe(pref.remember);
      if (account?.email) {
        setEmail(account.email);
      } else if (pref.lastEmail) {
        setEmail(pref.lastEmail);
      }
      setDeliveryModeState(emailDeliveryMode);
    }
  }, [open, initialMode, account?.email, emailDeliveryMode]);

  useEffect(() => {
    if (!open || mode !== "admin") return;
    let cancelled = false;
    const checkStatus = async () => {
      if (localAuthMode) {
        if (!cancelled) {
          setAdminSetupNeeded(!hasLocalAdminAccount());
          setAdminStatusChecked(true);
        }
        return;
      }
      try {
        const res = await fetch("/api/auth/admin-status", { credentials: "include" });
        const data = await readJsonSafe<{
          mode?: string;
          configured?: boolean;
          dbUnavailable?: boolean;
        }>(res);
        if (cancelled) return;
        if (!res.ok || data?.dbUnavailable) {
          setAdminSecretMissing(false);
          setAdminSetupNeeded(!hasLocalAdminAccount());
        } else if (data?.mode === "secret_missing") {
          setAdminSecretMissing(true);
          setAdminSetupNeeded(false);
        } else if (data?.mode === "bootstrap_required") {
          setAdminSecretMissing(false);
          setAdminSetupNeeded(true);
        } else {
          setAdminSecretMissing(false);
          setAdminSetupNeeded(false);
        }
        setAdminStatusChecked(true);
      } catch {
        if (!cancelled) {
          setAdminSetupNeeded(!hasLocalAdminAccount());
          setAdminStatusChecked(true);
        }
      }
    };
    void checkStatus();
    return () => {
      cancelled = true;
    };
  }, [open, mode, localAuthMode]);

  if (!open) return null;

  const sanitizeDisplayError = (msg: string | null) => {
    if (!msg) return null;
    if (/Failed query:|select |insert into |update |delete from |relation .* does not exist/i.test(msg)) {
      return "Database is not initialized yet. Switch to Local mode or restart MAYRA with the latest update.";
    }
    return msg;
  };

  const resetMessages = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (adminSetupNeeded) {
      if (password.length < 8) {
        setErrorMsg("Admin password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Passwords do not match.");
        return;
      }
    }
    setBusy(true);
    const finishLocalAdmin = async () => {
      const localRes = adminSetupNeeded
        ? await setupLocalAdmin(password, rememberMe)
        : await loginLocalAdminByPassword(password, rememberMe);
      if (!localRes.ok) {
        if ("setupRequired" in localRes && localRes.setupRequired) {
          setAdminSetupNeeded(true);
        }
        throw new Error(localRes.error);
      }
      setLocalAuthMode(true);
      setAccount(localRes.user);
      onAuthenticated?.(localRes.user);
      onClose();
    };
    try {
      if (localAuthMode) {
        await finishLocalAdmin();
        return;
      }
      let res: Response;
      try {
        res = await fetch(adminSetupNeeded ? "/api/auth/admin-setup" : "/api/auth/admin-login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            adminSetupNeeded ? { password, bootstrapSecret: adminBootstrapSecret.trim() } : { password }
          ),
        });
      } catch {
        await finishLocalAdmin();
        return;
      }
      const data = await readJsonSafe<{
        error?: string;
        user?: UserAccount;
        setupRequired?: boolean;
      }>(res);
      if (!res.ok && isDbUnavailableResponse(res.status, data?.error)) {
        await finishLocalAdmin();
        return;
      }
      if (data?.setupRequired) {
        setAdminSetupNeeded(true);
        setErrorMsg(data.error || "Create your Admin password first.");
        return;
      }
      if (!res.ok || !data?.user) {
        throw new Error(sanitizeDisplayError(data?.error || `Admin login failed (${res.status}).`) || "Admin login failed.");
      }
      setLocalAuthMode(false);
      setAccount(data.user);
      await refreshSession();
      onAuthenticated?.(data.user);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        sanitizeDisplayError(err instanceof Error ? err.message : "Admin login failed.") || "Admin login failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const finishLocalLogin = async () => {
      const localRes = usePinLogin
        ? await loginLocalAccountWithPin(email, quickPin, rememberMe)
        : await loginLocalAccount(email, password, rememberMe);
      if (!localRes.ok) {
        throw new Error(localRes.error);
      }
      setLocalAuthMode(true);
      setAccount(localRes.user);
      onAuthenticated?.(localRes.user);
      onClose();
    };
    try {
      if (localAuthMode || usePinLogin) {
        await finishLocalLogin();
        return;
      }
      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        await finishLocalLogin();
        return;
      }
      const data = await readJsonSafe<{ error?: string; user?: UserAccount }>(res);
      if (!res.ok && isDbUnavailableResponse(res.status, data?.error)) {
        await finishLocalLogin();
        return;
      }
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || `Sign in failed (${res.status}).`);
      }
      setLocalAuthMode(false);
      setAccount(data.user);
      await refreshSession();
      onAuthenticated?.(data.user);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const finishLocalRegister = async () => {
      const localRes = await registerLocalAccount(email, password, displayName, {
        remember: rememberMe,
        quickPin: quickPin.trim() || undefined,
      });
      if (!localRes.ok) {
        throw new Error(localRes.error);
      }
      setLocalAuthMode(true);
      setAccount(localRes.user);
      onAuthenticated?.(localRes.user);
      onClose();
    };
    try {
      if (localAuthMode) {
        await finishLocalRegister();
        return;
      }
      let res: Response;
      try {
        res = await fetch("/api/auth/register", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName }),
        });
      } catch {
        await finishLocalRegister();
        return;
      }
      const data = await readJsonSafe<{
        error?: string;
        user?: UserAccount;
        deliveryMode?: "production_smtp" | "development_preview";
        emailDelivered?: boolean;
      }>(res);
      if (!res.ok && isDbUnavailableResponse(res.status, data?.error)) {
        await finishLocalRegister();
        return;
      }
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || `Registration failed (${res.status}).`);
      }
      setLocalAuthMode(false);
      setAccount(data.user);
      if (data.deliveryMode) setDeliveryModeState(data.deliveryMode);
      setPreviewCode(null);
      setStatusMsg(
        data.emailDelivered
          ? "Account created! Check your email inbox for the 6-digit verification code."
          : "Account created! Verification codes require SMTP to be configured on the server."
      );
      setMode("verify");
      onAuthenticated?.(data.user);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await readJsonSafe<{ error?: string; user?: UserAccount }>(res);
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || `Verification failed (${res.status}).`);
      }
      setAccount(data.user);
      await refreshSession();
      setStatusMsg("Email verified successfully.");
      setTimeout(() => onClose(), 600);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    resetMessages();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        credentials: "include",
      });
      const data = await readJsonSafe<{
        error?: string;
        deliveryMode?: "production_smtp" | "development_preview";
        emailDelivered?: boolean;
      }>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error || `Failed to resend (${res.status}).`);
      }
      if (data.deliveryMode) setDeliveryModeState(data.deliveryMode);
      setPreviewCode(null);
      setStatusMsg(
        data.emailDelivered
          ? "Verification email delivered via SMTP."
          : "SMTP is not configured on this server; configure SMTP_* settings to deliver verification codes."
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to resend.");
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const startLocalReset = () => {
      const localCode = String(Math.floor(100000 + Math.random() * 900000));
      setDeliveryModeState("development_preview");
      setPreviewCode(localCode);
      setStatusMsg("Local device mode: use the code below to reset your password on this device.");
      setMode("reset");
    };
    try {
      if (localAuthMode) {
        startLocalReset();
        return;
      }
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await readJsonSafe<{
        error?: string;
        deliveryMode?: "production_smtp" | "development_preview";
        message?: string;
      }>(res);
      if (!res.ok && isDbUnavailableResponse(res.status, data?.error)) {
        setLocalAuthMode(true);
        startLocalReset();
        return;
      }
      if (!res.ok || !data) {
        throw new Error(data?.error || `Request failed (${res.status}).`);
      }
      if (data.deliveryMode) setDeliveryModeState(data.deliveryMode);
      setPreviewCode(null);
      setStatusMsg(
        data.message || "If an account exists for that email, a password reset code has been sent."
      );
      setMode("reset");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      if (localAuthMode) {
        if (!previewCode || code.trim() !== previewCode) {
          throw new Error("Invalid reset code.");
        }
        const resetRes = await resetLocalAccountPassword(email, newPassword);
        if (!resetRes.ok) throw new Error(resetRes.error);
        setStatusMsg("Password updated on this device. You can sign in now.");
        setPassword("");
        setMode("login");
        return;
      }
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await readJsonSafe<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(data?.error || `Reset failed (${res.status}).`);
      }
      setStatusMsg("Password updated. You can sign in now.");
      setPassword("");
      setMode("login");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={
        gateMode
          ? "min-h-dvh w-screen flex flex-col items-center justify-center p-4 relative overflow-hidden"
          : "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      }
      style={
        gateMode
          ? {
              backgroundColor: "var(--m-bg)",
              color: "var(--m-text)",
              backgroundImage:
                "radial-gradient(circle at 50% 25%, rgba(56, 189, 248, 0.16), transparent 55%)",
            }
          : undefined
      }
    >
      {gateMode && (
        <div className="mb-5 text-center space-y-1.5 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-sky-400/30 bg-sky-500/10 text-sky-300 text-[11px] font-semibold">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            <span>MAYRA AI · Desktop &amp; Voice Assistant</span>
          </div>
        </div>
      )}
      <div className="mayra-panel w-full max-w-md p-6 space-y-4 relative z-10 shadow-2xl">
        {!gateMode && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl mayra-accent-btn flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold">
              {mode === "admin"
                ? adminSetupNeeded
                  ? "Set Admin Password"
                  : "Admin Quick Login"
                : mode === "login"
                  ? "Sign in to MAYRA AI"
                  : mode === "register"
                    ? "Create your MAYRA Account"
                    : mode === "verify"
                      ? "Verify Email Address"
                      : mode === "forgot"
                        ? "Reset Password"
                        : "Enter Reset Code"}
            </h2>
            <p className="text-[11px]" style={{ color: "var(--m-muted)" }}>
              {mode === "admin"
                ? adminSetupNeeded
                  ? "One-time setup — only password needed next time"
                  : "Enter your Admin password to unlock MAYRA"
                : "Private encrypted BYOK keys, synced workspace & memories"}
            </p>
          </div>
        </div>

        {(mode === "admin" || mode === "login" || mode === "register") && (
          <div className="grid grid-cols-3 gap-1 p-1 mayra-card">
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setMode("admin");
              }}
              className={`py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                mode === "admin" ? "mayra-accent-btn" : "opacity-75"
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setMode("login");
              }}
              className={`py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                mode === "login" ? "mayra-accent-btn" : "opacity-75"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setMode("register");
              }}
              className={`py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                mode === "register" ? "mayra-accent-btn" : "opacity-75"
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-sky-400/30 bg-sky-500/10 text-sky-200 text-[11px]">
          <span>
            {localAuthMode
              ? "Local device mode active — accounts & Quick PIN are saved securely on this browser (no database needed)."
              : "Want instant offline login without PostgreSQL?"}
          </span>
          <button
            type="button"
            onClick={() => {
              resetMessages();
              setLocalAuthMode((prev) => !prev);
            }}
            className="shrink-0 px-2 py-1 rounded-lg border border-sky-400/40 bg-sky-500/15 text-[10px] font-bold hover:bg-sky-500/25 cursor-pointer"
          >
            {localAuthMode ? "Try Server" : "Use Local"}
          </button>
        </div>

        {(errorMsg || authError) && (
          <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs">
            {sanitizeDisplayError(errorMsg || authError)}
          </div>
        )}
        {statusMsg && (
          <div className="p-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {(mode === "verify" || mode === "reset") && (
          <div className="text-[10px] flex items-center justify-between px-1" style={{ color: "var(--m-muted)" }}>
            <span>Email Delivery Mode:</span>
            <span
              className={`px-1.5 py-0.5 rounded font-bold ${
                deliveryModeState === "production_smtp"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-amber-500/20 text-amber-300"
              }`}
            >
              {deliveryModeState === "production_smtp" ? "Production SMTP" : "Development Preview"}
            </span>
          </div>
        )}
        {previewCode && localAuthMode && mode === "reset" && (
          <div
            className="p-2.5 rounded-xl border text-xs flex items-center justify-between"
            style={{ borderColor: "var(--m-accent)", backgroundColor: "var(--m-accent-soft)" }}
          >
            <span>Local Device Reset Code:</span>
            <span className="font-mono-tabular font-extrabold tracking-widest">{previewCode}</span>
          </div>
        )}

        {mode === "admin" && (
          <form onSubmit={handleAdminSubmit} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">
                {adminSetupNeeded ? "Create Admin Password (min 8 chars)" : "Admin Password"}
              </span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <Lock className="w-3.5 h-3.5 opacity-60" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="admin-password"
                  autoComplete={adminSetupNeeded ? "new-password" : "current-password"}
                  autoFocus
                  required
                  minLength={adminSetupNeeded ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={adminSetupNeeded ? "Choose your Admin password" : "Enter Admin password"}
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="opacity-65 hover:opacity-100 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </label>

            {adminSetupNeeded && (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Confirm Admin Password</span>
                <div className="mayra-input flex items-center gap-2 px-3 py-2">
                  <KeyRound className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="confirm-admin-password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter Admin password"
                    className="bg-transparent w-full text-xs focus:outline-none"
                  />
                </div>
              </label>
            )}

            {adminSecretMissing && !localAuthMode && (
              <div className="p-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-200 text-[11px] leading-relaxed">
                Server admin access is disabled until <span className="font-mono-tabular font-semibold">ADMIN_PASSWORD</span> or{" "}
                <span className="font-mono-tabular font-semibold">ADMIN_BOOTSTRAP_SECRET</span> is set in server environment secrets.
              </div>
            )}

            {adminSetupNeeded && !localAuthMode && (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Server Bootstrap Secret</span>
                <div className="mayra-input flex items-center gap-2 px-3 py-2">
                  <KeyRound className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type="password"
                    name="admin-bootstrap-secret"
                    autoComplete="off"
                    required
                    value={adminBootstrapSecret}
                    onChange={(e) => setAdminBootstrapSecret(e.target.value)}
                    placeholder="Enter ADMIN_BOOTSTRAP_SECRET"
                    className="bg-transparent w-full text-xs focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-sky-400"
              />
              <span>Remember login on this PC</span>
            </label>

            <button
              type="submit"
              disabled={busy || !adminStatusChecked || (adminSecretMissing && !localAuthMode)}
              className="w-full py-2.5 mayra-accent-btn text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy
                ? adminSetupNeeded
                  ? "Saving & entering..."
                  : "Unlocking..."
                : adminSetupNeeded
                  ? "Set Password & Login"
                  : "Login as Admin"}
            </button>
          </form>
        )}

        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-3">
            {savedLocalAccounts.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: "var(--m-muted)" }}>
                  Saved on this device
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {savedLocalAccounts.map((acc) => (
                    <button
                      key={acc.uid}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        if (acc.hasPin) setUsePinLogin(true);
                        else setUsePinLogin(false);
                        setLocalAuthMode(true);
                        resetMessages();
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 cursor-pointer ${
                        email.toLowerCase() === acc.email.toLowerCase()
                          ? "border-sky-400/60 bg-sky-500/15 text-sky-200"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <UserIcon className="w-3 h-3" />
                      <span className="font-semibold">{acc.displayName}</span>
                      {acc.hasPin && (
                        <span className="text-[9px] px-1 rounded bg-sky-500/20 text-sky-300">PIN</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Email</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <Mail className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
              </div>
            </label>

            {usePinLogin ? (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Quick PIN (4–6 digits)</span>
                <div className="mayra-input flex items-center gap-2 px-3 py-2">
                  <KeyRound className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4,6}"
                    maxLength={6}
                    required
                    value={quickPin}
                    onChange={(e) => setQuickPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 4–6 digit PIN"
                    className="bg-transparent w-full text-xs tracking-widest focus:outline-none"
                  />
                </div>
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold">Password</span>
                <div className="mayra-input flex items-center gap-2 px-3 py-2">
                  <Lock className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="bg-transparent w-full text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="opacity-65 hover:opacity-100 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </label>
            )}

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-sky-400"
                />
                <span>Remember login on this PC</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setUsePinLogin((prev) => !prev);
                }}
                className="hover:underline cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                {usePinLogin ? "Use password" : "Quick PIN"}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode("forgot");
                }}
                className="hover:underline cursor-pointer"
                style={{ color: "var(--m-accent)" }}
              >
                Forgot password?
              </button>
              {account && !account.emailVerified && (
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setMode("verify");
                  }}
                  className="hover:underline cursor-pointer"
                  style={{ color: "var(--m-accent)" }}
                >
                  Verify email
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 mayra-accent-btn text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Signing in..." : usePinLogin ? "Unlock with PIN" : "Sign In"}
            </button>
          </form>
        )}

        {mode === "register" && (
          <form onSubmit={handleRegister} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Full Name</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <UserIcon className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your display name"
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Email</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <Mail className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Password (min 8 chars)</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <Lock className="w-3.5 h-3.5 opacity-60" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="new-password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="opacity-65 hover:opacity-100 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Optional Quick PIN (4–6 digits for fast login)</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <KeyRound className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={quickPin}
                  onChange={(e) => setQuickPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="e.g. 1234 (optional)"
                  className="bg-transparent w-full text-xs tracking-widest focus:outline-none"
                />
              </div>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-sky-400"
              />
              <span>Remember my login automatically on this PC</span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 mayra-accent-btn text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Creating account..." : "Create Account"}
            </button>
          </form>
        )}

        {mode === "verify" && (
          <form onSubmit={handleVerifyEmail} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">6-Digit Verification Code</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <KeyRound className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="bg-transparent w-full text-xs font-mono-tabular focus:outline-none"
                />
              </div>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2 mayra-accent-btn text-xs font-bold cursor-pointer"
              >
                {busy ? "Verifying..." : "Verify Email"}
              </button>
              <button
                type="button"
                onClick={handleResendVerify}
                disabled={busy}
                className="px-3 py-2 mayra-card text-xs font-semibold cursor-pointer"
              >
                Resend
              </button>
            </div>
            {!gateMode && (
              <button
                type="button"
                onClick={onClose}
                className="w-full text-[11px] opacity-75 hover:opacity-100 cursor-pointer"
              >
                Continue and verify later
              </button>
            )}
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgot} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Account Email</span>
              <div className="mayra-input flex items-center gap-2 px-3 py-2">
                <Mail className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-transparent w-full text-xs focus:outline-none"
                />
              </div>
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2 mayra-accent-btn text-xs font-bold cursor-pointer"
              >
                {busy ? "Generating..." : "Send Reset Code"}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="px-3 py-2 mayra-card text-xs font-semibold cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        )}

        {mode === "reset" && (
          <form onSubmit={handleResetPassword} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">6-Digit Reset Code</span>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="mayra-input w-full px-3 py-2 text-xs font-mono-tabular focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">New Password (8+ chars)</span>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="mayra-input w-full px-3 py-2 text-xs focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 mayra-accent-btn text-xs font-bold cursor-pointer"
            >
              {busy ? "Resetting..." : "Update Password"}
            </button>
          </form>
        )}

        {(mode === "admin" || mode === "login" || mode === "register") && (
          <>
            <div className="flex items-center gap-2 text-[10px]" style={{ color: "var(--m-muted)" }}>
              <div className="h-px flex-1" style={{ backgroundColor: "var(--m-border)" }} />
              <span>OR</span>
              <div className="h-px flex-1" style={{ backgroundColor: "var(--m-border)" }} />
            </div>
            <button
              type="button"
              onClick={async () => {
                resetMessages();
                const ok = await signInWithGoogle();
                if (ok) {
                  await refreshSession();
                  onClose();
                }
              }}
              className="w-full py-2 mayra-card text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--m-accent)" }} />
              <span>Continue with Google OAuth</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
