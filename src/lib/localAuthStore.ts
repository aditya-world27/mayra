import type { UserAccount } from "../types/mayra";

const ACCOUNTS_KEY = "mayra_local_accounts_v1";
const SESSION_KEY = "mayra_local_session_v1";
const REMEMBER_PREF_KEY = "mayra_local_remember_v1";

interface StoredLocalAccount {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  pinSalt?: string;
  pinHash?: string;
  role: "admin" | "user";
  onboardingCompleted: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface LocalAccountSummary {
  uid: string;
  email: string;
  displayName: string;
  hasPin: boolean;
  lastLoginAt: string;
}

interface StoredLocalSession {
  uid: string;
  email: string;
  signedInAt: string;
}

interface RememberPreference {
  remember: boolean;
  lastEmail: string;
}

function readAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(list: StoredLocalAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function getRememberPreference(): RememberPreference {
  try {
    const raw = localStorage.getItem(REMEMBER_PREF_KEY);
    if (!raw) return { remember: true, lastEmail: "" };
    const parsed = JSON.parse(raw) as Partial<RememberPreference>;
    return {
      remember: parsed.remember !== false,
      lastEmail: typeof parsed.lastEmail === "string" ? parsed.lastEmail : "",
    };
  } catch {
    return { remember: true, lastEmail: "" };
  }
}

export function saveRememberPreference(remember: boolean, lastEmail: string) {
  try {
    localStorage.setItem(
      REMEMBER_PREF_KEY,
      JSON.stringify({ remember, lastEmail: remember ? lastEmail.trim().toLowerCase() : "" })
    );
  } catch {
    // Ignore
  }
}

export function listSavedLocalAccounts(): LocalAccountSummary[] {
  return readAccounts()
    .map((a) => ({
      uid: a.uid,
      email: a.email,
      displayName: a.displayName,
      hasPin: Boolean(a.pinHash && a.pinSalt),
      lastLoginAt: a.lastLoginAt,
    }))
    .sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(arr);
}

async function hashWithSalt(secret: string, salt: string): Promise<string> {
  const input = `${salt}:${secret}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return `sha256:${toHex(new Uint8Array(digest))}`;
  }
  // Minimal fallback only for non-secure contexts without Web Crypto
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb:${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

function toUserAccount(row: StoredLocalAccount): UserAccount {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    photoUrl: "",
    role: row.role,
    emailVerified: true,
    suspended: false,
    onboardingCompleted: row.onboardingCompleted,
    onboardingStep: row.onboardingCompleted ? 9 : 1,
    dailyQuotaLimit: 5000,
    monthlyQuotaLimit: 100000,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
  };
}

export function isDbUnavailableResponse(status: number, errorMessage?: string): boolean {
  if (status === 502 || status === 503 || status === 504) return true;
  if (!errorMessage) return false;
  return /Failed query:|ECONNREFUSED|Database is not running|Database credentials|Database tables|Database error|Database unreachable|relation .* does not exist|password authentication failed|does not exist/i.test(
    errorMessage
  );
}

export function getActiveLocalSessionAccount(): UserAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const sess = JSON.parse(raw) as StoredLocalSession;
    if (!sess?.uid) return null;
    const found = readAccounts().find((a) => a.uid === sess.uid);
    return found ? toUserAccount(found) : null;
  } catch {
    return null;
  }
}

export function clearLocalSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function saveLocalSession(account: StoredLocalAccount, persist = true) {
  try {
    const sess: StoredLocalSession = {
      uid: account.uid,
      email: account.email,
      signedInAt: new Date().toISOString(),
    };
    if (persist) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}

export async function registerLocalAccount(
  email: string,
  password: string,
  displayName: string,
  options?: { remember?: boolean; quickPin?: string }
): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters long." };
  }
  const cleanPin = (options?.quickPin || "").trim();
  if (cleanPin && !/^\d{4,6}$/.test(cleanPin)) {
    return { ok: false, error: "Quick PIN must be 4 to 6 digits." };
  }
  const accounts = readAccounts();
  if (accounts.some((a) => a.email === cleanEmail)) {
    return { ok: false, error: "An account with this email already exists on this device. Please Sign In." };
  }

  const salt = generateSalt();
  const passwordHash = await hashWithSalt(password, salt);
  const pinSalt = cleanPin ? generateSalt() : undefined;
  const pinHash = cleanPin && pinSalt ? await hashWithSalt(cleanPin, pinSalt) : undefined;
  const now = new Date().toISOString();
  const nextId = accounts.reduce((max, a) => Math.max(max, a.id), 0) + 1;
  const created: StoredLocalAccount = {
    id: nextId,
    uid: `local:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    email: cleanEmail,
    displayName: (displayName.trim() || cleanEmail.split("@")[0]).slice(0, 80),
    salt,
    passwordHash,
    pinSalt,
    pinHash,
    role: "user",
    onboardingCompleted: true,
    createdAt: now,
    lastLoginAt: now,
  };
  const remember = options?.remember !== false;
  writeAccounts([...accounts, created]);
  saveRememberPreference(remember, cleanEmail);
  saveLocalSession(created, remember);
  return { ok: true, user: toUserAccount(created) };
}

export async function loginLocalAccount(
  email: string,
  password: string,
  remember = true
): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: "Email and password are required." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.email === cleanEmail);
  if (idx === -1) {
    return {
      ok: false,
      error: "No local account found for this email on this device. Switch to Create Account first.",
    };
  }
  const target = accounts[idx];
  const candidate = await hashWithSalt(password, target.salt);
  if (candidate !== target.passwordHash) {
    return { ok: false, error: "Invalid email or password." };
  }
  const updated: StoredLocalAccount = { ...target, lastLoginAt: new Date().toISOString() };
  accounts[idx] = updated;
  writeAccounts(accounts);
  saveRememberPreference(remember, cleanEmail);
  saveLocalSession(updated, remember);
  return { ok: true, user: toUserAccount(updated) };
}

export async function loginLocalAccountWithPin(
  email: string,
  pin: string,
  remember = true
): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPin = pin.trim();
  if (!cleanEmail || !/^\d{4,6}$/.test(cleanPin)) {
    return { ok: false, error: "Enter a valid 4–6 digit PIN." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.email === cleanEmail);
  if (idx === -1) {
    return { ok: false, error: "Account not found on this device." };
  }
  const target = accounts[idx];
  if (!target.pinHash || !target.pinSalt) {
    return { ok: false, error: "No Quick PIN set for this account. Sign in with your password." };
  }
  const candidate = await hashWithSalt(cleanPin, target.pinSalt);
  if (candidate !== target.pinHash) {
    return { ok: false, error: "Incorrect PIN." };
  }
  const updated: StoredLocalAccount = { ...target, lastLoginAt: new Date().toISOString() };
  accounts[idx] = updated;
  writeAccounts(accounts);
  saveRememberPreference(remember, cleanEmail);
  saveLocalSession(updated, remember);
  return { ok: true, user: toUserAccount(updated) };
}

export async function resetLocalAccountPassword(
  email: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (newPassword.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters long." };
  }
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.email === cleanEmail);
  if (idx === -1) {
    return { ok: false, error: "No local account found for this email on this device." };
  }
  const salt = generateSalt();
  const passwordHash = await hashWithSalt(newPassword, salt);
  accounts[idx] = { ...accounts[idx], salt, passwordHash };
  writeAccounts(accounts);
  return { ok: true };
}

export function hasLocalAdminAccount(): boolean {
  const accounts = readAccounts();
  return accounts.length > 0;
}

export async function setupLocalAdmin(
  password: string,
  remember = true
): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
  if (password.length < 8) {
    return { ok: false, error: "Admin password must be at least 8 characters long." };
  }
  const accounts = readAccounts();
  if (accounts.length > 0) {
    return { ok: false, error: "Local admin password is already set. Use Admin Login." };
  }
  const salt = generateSalt();
  const passwordHash = await hashWithSalt(password, salt);
  const now = new Date().toISOString();
  const created: StoredLocalAccount = {
    id: 1,
    uid: `local:admin-${Date.now()}`,
    email: "admin@mayra.local",
    displayName: "Admin",
    salt,
    passwordHash,
    role: "admin",
    onboardingCompleted: true,
    createdAt: now,
    lastLoginAt: now,
  };
  writeAccounts([created]);
  saveRememberPreference(remember, created.email);
  saveLocalSession(created, remember);
  return { ok: true, user: toUserAccount(created) };
}

export async function loginLocalAdminByPassword(
  password: string,
  remember = true
): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string; setupRequired?: boolean }> {
  if (!password) {
    return { ok: false, error: "Admin password is required." };
  }
  const accounts = readAccounts();
  if (accounts.length === 0) {
    return {
      ok: false,
      setupRequired: true,
      error: "Admin password is not set on this device yet. Create it once below.",
    };
  }
  const adminCandidates = accounts.filter((a) => a.role === "admin");
  if (adminCandidates.length === 0) {
    return {
      ok: false,
      error: "No local admin account exists on this device.",
    };
  }
  for (const target of adminCandidates) {
    const candidate = await hashWithSalt(password, target.salt);
    if (candidate === target.passwordHash) {
      const idx = accounts.findIndex((a) => a.uid === target.uid);
      const updated: StoredLocalAccount = { ...target, lastLoginAt: new Date().toISOString() };
      if (idx >= 0) {
        accounts[idx] = updated;
        writeAccounts(accounts);
      }
      saveRememberPreference(remember, updated.email);
      saveLocalSession(updated, remember);
      return { ok: true, user: toUserAccount(updated) };
    }
  }
  return { ok: false, error: "Invalid admin password." };
}

