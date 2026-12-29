import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { auth, googleAuthProvider } from "./firebase";
import { clearWorkspaceAccessToken, setMemoryWorkspaceToken } from "./workspaceAuth";
import { clearLocalSession, getActiveLocalSessionAccount } from "./localAuthStore";
import type { SystemAnnouncement, UserAccount } from "../types/mayra";

interface AuthContextValue {
  user: User | null;
  account: UserAccount | null;
  loading: boolean;
  authError: string | null;
  localAuthMode: boolean;
  dbUnavailable: boolean;
  dbMessage: string | null;
  featureFlags: Record<string, boolean>;
  announcements: SystemAnnouncement[];
  emailDeliveryMode: "production_smtp" | "development_preview";
  googleOAuthConfigured: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  getAuthHeaders: () => Promise<Record<string, string>>;
  refreshSession: () => Promise<UserAccount | null>;
  setAccount: React.Dispatch<React.SetStateAction<UserAccount | null>>;
  setLocalAuthMode: React.Dispatch<React.SetStateAction<boolean>>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  account: null,
  loading: true,
  authError: null,
  localAuthMode: false,
  dbUnavailable: false,
  dbMessage: null,
  featureFlags: {},
  announcements: [],
  emailDeliveryMode: "development_preview",
  googleOAuthConfigured: false,
  signInWithGoogle: async () => false,
  signOutUser: async () => {},
  getAuthHeaders: async () => ({}),
  refreshSession: async () => null,
  setAccount: () => {},
  setLocalAuthMode: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [localAuthMode, setLocalAuthMode] = useState(false);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({});
  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>([]);
  const [emailDeliveryMode, setEmailDeliveryMode] = useState<"production_smtp" | "development_preview">(
    "development_preview"
  );
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);

  const refreshSession = useCallback(async (): Promise<UserAccount | null> => {
    try {
      const headers: Record<string, string> = {};
      if (auth.currentUser) {
        try {
          const tok = await auth.currentUser.getIdToken();
          headers.Authorization = `Bearer ${tok}`;
        } catch {
          // Ignore token fetch error
        }
      }
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        headers,
      });
      if (!res.ok) {
        if (res.status >= 500) {
          setLocalAuthMode(true);
          const localUser = getActiveLocalSessionAccount();
          setAccount(localUser);
          return localUser;
        }
        return null;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        dbUnavailable?: boolean;
        dbMessage?: string;
        user?: UserAccount | null;
        featureFlags?: Record<string, boolean>;
        announcements?: SystemAnnouncement[];
        emailDeliveryMode?: "production_smtp" | "development_preview";
        googleOAuthConfigured?: boolean;
      };
      if (data.dbUnavailable) {
        setLocalAuthMode(true);
        setDbUnavailable(true);
        setDbMessage(
          data.dbMessage ||
            "Database connect nahi hua — app Local Mode mein chal raha hai. Fix: terminal mein 'mayra doctor' chalao."
        );
        const localUser = getActiveLocalSessionAccount();
        setAccount(localUser);
        return localUser;
      }
      setLocalAuthMode(false);
      setDbUnavailable(false);
      setDbMessage(null);
      setAccount(data.user || null);
      if (data.featureFlags) setFeatureFlags(data.featureFlags);
      if (Array.isArray(data.announcements)) setAnnouncements(data.announcements);
      if (data.emailDeliveryMode) setEmailDeliveryMode(data.emailDeliveryMode);
      if (typeof data.googleOAuthConfigured === "boolean") {
        setGoogleOAuthConfigured(data.googleOAuthConfigured);
      }
      return data.user || null;
    } catch {
      setLocalAuthMode(true);
      const localUser = getActiveLocalSessionAccount();
      setAccount(localUser);
      return localUser;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      await refreshSession();
      if (active) setLoading(false);
    };
    init();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const res = await fetch("/api/auth/google", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken }),
          });
          if (res.ok) {
            const data = (await res.json()) as { user?: UserAccount };
            if (active && data.user) {
              setLocalAuthMode(false);
              setAccount(data.user);
            }
          } else {
            await refreshSession();
          }
        } catch {
          await refreshSession();
        }
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshSession]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      if (oauthCred?.accessToken) {
        setMemoryWorkspaceToken(oauthCred.accessToken, cred.user);
      }
      if (cred.user) {
        const idToken = await cred.user.getIdToken();
        const res = await fetch("/api/auth/google", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });
        const data = (await res.json()) as { user?: UserAccount; error?: string };
        if (res.ok && data.user) {
          setLocalAuthMode(false);
          setAccount(data.user);
          return true;
        }
        setAuthError(data.error || "Google Sign-In failed verification.");
        return false;
      }
      return false;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setAuthError(err instanceof Error ? err.message : "Google Sign-In failed");
      }
      return false;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    clearLocalSession();
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
    clearWorkspaceAccessToken();
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    setAccount(null);
    setUser(null);
  }, []);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const current = auth.currentUser;
    if (!current) return {};
    const token = await current.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        account,
        loading,
        authError,
        localAuthMode,
        dbUnavailable,
        dbMessage,
        featureFlags,
        announcements,
        emailDeliveryMode,
        googleOAuthConfigured,
        signInWithGoogle,
        signOutUser,
        getAuthHeaders,
        refreshSession,
        setAccount,
        setLocalAuthMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  return useContext(AuthContext);
}
