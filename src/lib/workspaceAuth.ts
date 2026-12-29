import { useEffect, useState } from "react";
import { GoogleAuthProvider, User, onAuthStateChanged, signInWithPopup } from "firebase/auth";
import { auth } from "./firebase";
import { getDesktopHelperSnapshot, subscribeDesktopBridge } from "./desktopBridge";

export type GoogleServiceId =
  | "gmail"
  | "calendar"
  | "drive"
  | "tasks"
  | "docs"
  | "sheets"
  | "slides"
  | "contacts"
  | "meet"
  | "forms"
  | "classroom"
  | "chat";

export const GOOGLE_SERVICE_LABELS: Record<GoogleServiceId, string> = {
  gmail: "Gmail",
  calendar: "Google Calendar",
  drive: "Google Drive",
  tasks: "Google Tasks",
  docs: "Google Docs",
  sheets: "Google Sheets",
  slides: "Google Slides",
  contacts: "Google Contacts",
  meet: "Google Meet",
  forms: "Google Forms",
  classroom: "Google Classroom",
  chat: "Google Chat",
};

// Minimum least-privilege OAuth scopes requested per service (Incremental OAuth)
export const SERVICE_MIN_SCOPES: Record<GoogleServiceId, string[]> = {
  gmail: [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.modify",
  ],
  calendar: [
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/calendar.events",
  ],
  drive: [
    "https://www.googleapis.com/auth/drive.readonly",
    "https://www.googleapis.com/auth/drive.file",
  ],
  tasks: ["https://www.googleapis.com/auth/tasks"],
  docs: [
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  sheets: [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  slides: [
    "https://www.googleapis.com/auth/presentations",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  contacts: ["https://www.googleapis.com/auth/contacts.readonly"],
  meet: ["https://www.googleapis.com/auth/meetings.space.created"],
  forms: [
    "https://www.googleapis.com/auth/forms.body",
    "https://www.googleapis.com/auth/forms.responses.readonly",
    "https://www.googleapis.com/auth/drive.readonly",
  ],
  classroom: [
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.me",
    "https://www.googleapis.com/auth/classroom.announcements.readonly",
    "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
  ],
  chat: [
    "https://www.googleapis.com/auth/chat.spaces.readonly",
    "https://www.googleapis.com/auth/chat.messages.readonly",
    "https://www.googleapis.com/auth/chat.messages.create",
  ],
};

// Full Hub scope bundle (kept synced with set_up_oauth on project causal-store-vpthm)
export const WORKSPACE_SCOPES: string[] = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/spreadsheets.readonly",
  "https://mail.google.com/",
  "https://www.googleapis.com/auth/gmail.addons.current.action.compose",
  "https://www.googleapis.com/auth/gmail.addons.current.message.action",
  "https://www.googleapis.com/auth/gmail.addons.current.message.metadata",
  "https://www.googleapis.com/auth/gmail.addons.current.message.readonly",
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.insert",
  "https://www.googleapis.com/auth/gmail.labels",
  "https://www.googleapis.com/auth/gmail.metadata",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.settings.basic",
  "https://www.googleapis.com/auth/gmail.settings.sharing",
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.acls",
  "https://www.googleapis.com/auth/calendar.acls.readonly",
  "https://www.googleapis.com/auth/calendar.app.created",
  "https://www.googleapis.com/auth/calendar.calendarlist",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.calendars",
  "https://www.googleapis.com/auth/calendar.calendars.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/calendar.events.owned.readonly",
  "https://www.googleapis.com/auth/calendar.events.public.readonly",
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.settings.readonly",
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/documents.readonly",
  "https://www.googleapis.com/auth/tasks",
  "https://www.googleapis.com/auth/tasks.readonly",
  "https://www.googleapis.com/auth/contacts",
  "https://www.googleapis.com/auth/contacts.other.readonly",
  "https://www.googleapis.com/auth/contacts.readonly",
  "https://www.googleapis.com/auth/directory.readonly",
  "https://www.googleapis.com/auth/user.addresses.read",
  "https://www.googleapis.com/auth/user.birthday.read",
  "https://www.googleapis.com/auth/user.emails.read",
  "https://www.googleapis.com/auth/user.gender.read",
  "https://www.googleapis.com/auth/user.organization.read",
  "https://www.googleapis.com/auth/user.phonenumbers.read",
  "https://www.googleapis.com/auth/forms.body",
  "https://www.googleapis.com/auth/forms.body.readonly",
  "https://www.googleapis.com/auth/forms.responses.readonly",
  "https://www.googleapis.com/auth/meetings.space.created",
  "https://www.googleapis.com/auth/meetings.space.readonly",
  "https://www.googleapis.com/auth/meetings.space.settings",
  "https://www.googleapis.com/auth/presentations",
  "https://www.googleapis.com/auth/presentations.readonly",
  "https://www.googleapis.com/auth/classroom.courses",
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.students",
  "https://www.googleapis.com/auth/classroom.coursework.students.readonly",
  "https://www.googleapis.com/auth/classroom.announcements",
  "https://www.googleapis.com/auth/classroom.announcements.readonly",
  "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
  "https://www.googleapis.com/auth/classroom.student-submissions.students.readonly",
  "https://www.googleapis.com/auth/classroom.rosters.readonly",
  "https://www.googleapis.com/auth/chat.spaces",
  "https://www.googleapis.com/auth/chat.spaces.create",
  "https://www.googleapis.com/auth/chat.spaces.readonly",
  "https://www.googleapis.com/auth/chat.messages",
  "https://www.googleapis.com/auth/chat.messages.create",
  "https://www.googleapis.com/auth/chat.messages.readonly",
  "https://www.googleapis.com/auth/chat.memberships.readonly",
];

// Dedicated GoogleAuthProvider instance for the full Integrations Hub.
export const workspaceGoogleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  workspaceGoogleProvider.addScope(scope);
}
workspaceGoogleProvider.setCustomParameters({
  prompt: "select_account consent",
});

// Strict in-memory token & scope cache (never written to localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const grantedScopes = new Set<string>();
const authListeners = new Set<(token: string | null, user: User | null) => void>();

export function isWorkspaceEmergencyStopped(): boolean {
  return getDesktopHelperSnapshot().emergencyStopped;
}

export function subscribeWorkspaceEmergencyStop(cb: (stopped: boolean) => void): () => void {
  return subscribeDesktopBridge((snap) => cb(snap.emergencyStopped));
}

function notifyWorkspaceAuthListeners(user: User | null) {
  for (const cb of authListeners) {
    try {
      cb(cachedAccessToken, user);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function setMemoryWorkspaceToken(
  token: string | null,
  user?: User | null,
  scopes?: string[]
): void {
  cachedAccessToken = token || null;
  if (!token) {
    grantedScopes.clear();
  } else if (Array.isArray(scopes)) {
    for (const s of scopes) grantedScopes.add(s);
  }
  notifyWorkspaceAuthListeners(user ?? auth.currentUser);
}

export function clearWorkspaceAccessToken(): void {
  cachedAccessToken = null;
  grantedScopes.clear();
  notifyWorkspaceAuthListeners(null);
}

export function disconnectAllGoogleServices(): void {
  clearWorkspaceAccessToken();
}

export function getWorkspaceAccessTokenSync(): string | null {
  return cachedAccessToken;
}

export async function getAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export function getGrantedWorkspaceScopes(): string[] {
  return Array.from(grantedScopes);
}

export function hasServiceScopes(serviceId: GoogleServiceId): boolean {
  if (!cachedAccessToken) return false;
  const required = SERVICE_MIN_SCOPES[serviceId];
  return required.every((s) => grantedScopes.has(s) || hasBroaderScope(s));
}

function hasBroaderScope(requiredScope: string): boolean {
  if (requiredScope.startsWith("https://www.googleapis.com/auth/gmail.") && grantedScopes.has("https://mail.google.com/")) {
    return true;
  }
  if (requiredScope.startsWith("https://www.googleapis.com/auth/calendar.") && grantedScopes.has("https://www.googleapis.com/auth/calendar")) {
    return true;
  }
  if (requiredScope.startsWith("https://www.googleapis.com/auth/drive.") && grantedScopes.has("https://www.googleapis.com/auth/drive")) {
    return true;
  }
  if (requiredScope === "https://www.googleapis.com/auth/tasks.readonly" && grantedScopes.has("https://www.googleapis.com/auth/tasks")) {
    return true;
  }
  if (requiredScope === "https://www.googleapis.com/auth/contacts.readonly" && grantedScopes.has("https://www.googleapis.com/auth/contacts")) {
    return true;
  }
  return false;
}

export function subscribeWorkspaceAuth(
  cb: (token: string | null, user: User | null) => void
): () => void {
  authListeners.add(cb);
  cb(cachedAccessToken, auth.currentUser);
  return () => {
    authListeners.delete(cb);
  };
}

export function initWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        grantedScopes.clear();
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      grantedScopes.clear();
      onAuthFailure?.();
    }
  });
}

// Verify granted scopes from Google tokeninfo (in-memory only, ignores failures gracefully)
async function syncGrantedScopesFromToken(accessToken: string, fallbackScopes: string[]): Promise<void> {
  for (const s of fallbackScopes) grantedScopes.add(s);
  try {
    const res = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!res.ok) return;
    const data = (await res.json()) as { scope?: string };
    if (typeof data.scope === "string" && data.scope.trim()) {
      for (const s of data.scope.split(/\s+/)) {
        if (s) grantedScopes.add(s);
      }
    }
  } catch {
    // Ignore network failures; fallbackScopes already recorded
  }
}

// Full Hub Sign-In (requests the configured Hub Workspace scopes)
export async function googleWorkspaceSignIn(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  if (isWorkspaceEmergencyStopped()) {
    throw new Error("Google Workspace is paused by Emergency Stop. Resume first.");
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, workspaceGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to obtain Google Workspace access token from sign-in.");
    }
    cachedAccessToken = credential.accessToken;
    await syncGrantedScopesFromToken(cachedAccessToken, WORKSPACE_SCOPES);
    notifyWorkspaceAuthListeners(result.user);
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

// Incremental OAuth: request ONLY the minimum scopes for the target Google service
// while preserving any scopes already granted in memory during this session.
export async function connectGoogleService(
  serviceId: GoogleServiceId,
  extraScopes: string[] = []
): Promise<{
  user: User;
  accessToken: string;
  serviceId: GoogleServiceId;
}> {
  if (isWorkspaceEmergencyStopped()) {
    throw new Error("Google Workspace is paused by Emergency Stop. Resume first.");
  }
  const targetScopes = Array.from(
    new Set([...SERVICE_MIN_SCOPES[serviceId], ...extraScopes])
  );
  const combinedScopes = Array.from(new Set([...grantedScopes, ...targetScopes]));

  const provider = new GoogleAuthProvider();
  for (const s of combinedScopes) {
    provider.addScope(s);
  }
  provider.setCustomParameters({
    prompt: cachedAccessToken ? "consent" : "select_account consent",
    include_granted_scopes: "true",
  });

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(`Failed to obtain ${GOOGLE_SERVICE_LABELS[serviceId]} access token.`);
    }
    cachedAccessToken = credential.accessToken;
    await syncGrantedScopesFromToken(cachedAccessToken, combinedScopes);
    notifyWorkspaceAuthListeners(result.user);
    return { user: result.user, accessToken: cachedAccessToken, serviceId };
  } finally {
    isSigningIn = false;
  }
}

export function useWorkspaceAuth(): {
  token: string | null;
  user: User | null;
  emergencyStopped: boolean;
} {
  const [state, setState] = useState<{
    token: string | null;
    user: User | null;
    emergencyStopped: boolean;
  }>(() => ({
    token: cachedAccessToken,
    user: auth.currentUser,
    emergencyStopped: isWorkspaceEmergencyStopped(),
  }));

  useEffect(() => {
    const unsubAuth = subscribeWorkspaceAuth((token, user) => {
      setState((prev) => ({ ...prev, token, user }));
    });
    const unsubStop = subscribeWorkspaceEmergencyStop((emergencyStopped) => {
      setState((prev) => ({ ...prev, emergencyStopped }));
    });
    return () => {
      unsubAuth();
      unsubStop();
    };
  }, []);

  return state;
}
