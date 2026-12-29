import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { NextFunction, Request, Response } from "express";
import { db } from "../src/db/index.ts";
import { auditLogs } from "../src/db/schema.ts";

export const SESSION_COOKIE_NAME = "mayra_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function safeSecretEqual(candidate: string, expected: string): boolean {
  if (!candidate || !expected) return false;
  const a = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/** Identifier only (never grants admin privileges by itself). */
export function getConfiguredAdminEmail(): string {
  const fromEnv = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (fromEnv && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEnv)) {
    return fromEnv;
  }
  return "admin@mayra.local";
}

export function getEnvAdminSecret(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

export function getAdminBootstrapSecret(): string {
  return (process.env.ADMIN_BOOTSTRAP_SECRET || "").trim();
}

export function verifyEnvAdminSecret(candidate: string): boolean {
  return safeSecretEqual(candidate, getEnvAdminSecret());
}

export function verifyAdminBootstrapSecret(candidate: string): boolean {
  return safeSecretEqual(candidate, getAdminBootstrapSecret());
}

let cachedSecret: Buffer | null = null;

export function getMasterSecret(): Buffer {
  if (cachedSecret) return cachedSecret;
  const fromEnv =
    process.env.MAYRA_SECRET_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.SQL_PASSWORD?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    cachedSecret = crypto.createHash("sha256").update(fromEnv).digest();
    return cachedSecret;
  }
  const secretPath = path.resolve(process.cwd(), "data", ".mayra-dev-secret");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf-8").trim();
      if (existing.length >= 32) {
        cachedSecret = crypto.createHash("sha256").update(existing).digest();
        return cachedSecret;
      }
    }
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    const generated = crypto.randomBytes(48).toString("hex");
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    cachedSecret = crypto.createHash("sha256").update(generated).digest();
    return cachedSecret;
  } catch {
    cachedSecret = crypto.randomBytes(32);
    return cachedSecret;
  }
}

export function encryptSecret(plaintext: string): string {
  const key = getMasterSecret();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload || typeof payload !== "string") return null;
  const parts = payload.split(":");
  if (parts.length !== 3) return null;
  try {
    const key = getMasterSecret();
    const iv = Buffer.from(parts[0], "base64");
    const tag = Buffer.from(parts[1], "base64");
    const data = Buffer.from(parts[2], "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function maskApiKey(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 8) return "••••••••";
  return `${clean.slice(0, 4)}•••••${clean.slice(-4)}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function generateNumericCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  const origin = String(req.headers.origin || "").toLowerCase();
  return req.secure || proto === "https" || origin.startsWith("https://");
}

export function setSessionCookie(req: Request, res: Response, rawToken: string, maxAgeMs = SESSION_TTL_MS) {
  const maxAgeSec = Math.floor(maxAgeMs / 1000);
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    `Path=/`,
    `Max-Age=${maxAgeSec}`,
    `HttpOnly`,
    https ? `SameSite=None` : `SameSite=Lax`,
  ];
  if (https) {
    parts.push("Secure", "Partitioned");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    `Path=/`,
    `Max-Age=0`,
    `HttpOnly`,
    https ? `SameSite=None` : `SameSite=Lax`,
  ];
  if (https) {
    parts.push("Secure", "Partitioned");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function getClientIp(req: Request): string {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "unknown";
}

const CAPACITOR_TRUSTED_ORIGINS = new Set([
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

function getConfiguredAppHosts(): Set<string> {
  const hosts = new Set<string>();
  for (const raw of [process.env.APP_URL, process.env.PUBLIC_URL, process.env.SHARED_APP_URL]) {
    if (!raw) continue;
    try {
      hosts.add(new URL(raw).host.toLowerCase());
    } catch {
      // Ignore malformed env URLs
    }
  }
  return hosts;
}

export function isTrustedCrossOrigin(
  origin: string | undefined,
  host?: string,
  forwardedHost?: string | string[]
): boolean {
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    if (host && originHost === host.toLowerCase()) return true;
    const fwdRaw = Array.isArray(forwardedHost) ? forwardedHost.join(",") : forwardedHost || "";
    if (fwdRaw) {
      for (const candidate of fwdRaw.split(",")) {
        const clean = candidate.trim().toLowerCase();
        if (clean && originHost === clean) return true;
      }
    }
    if (getConfiguredAppHosts().has(originHost)) return true;
    const normalized = `${parsedOrigin.protocol}//${originHost}`;
    return CAPACITOR_TRUSTED_ORIGINS.has(normalized);
  } catch {
    return false;
  }
}

export function csrfOriginProtection(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }
  const cookies = parseCookies(req.headers.cookie);
  const hasSessionCookie = Boolean(cookies[SESSION_COOKIE_NAME]);
  if (!hasSessionCookie) {
    return next();
  }
  // Browser-enforced forbidden header confirming this request is same-origin
  const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
  if (secFetchSite === "same-origin") {
    return next();
  }
  const origin = req.headers.origin;
  const host = req.headers.host;
  const forwardedHost = req.headers["x-forwarded-host"];
  if (origin && (host || forwardedHost)) {
    if (!isTrustedCrossOrigin(origin, host, forwardedHost)) {
      return res.status(403).json({ error: "Cross-origin state-changing request blocked." });
    }
  }
  next();
}

export function createRateLimiter(options: { windowMs: number; max: number; keyPrefix: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${options.keyPrefix}:${getClientIp(req)}`;
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }
    if (entry.count >= options.max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({
        error: `Too many requests. Please wait ${retrySec}s and try again.`,
      });
    }
    entry.count += 1;
    return next();
  };
}

export async function recordAudit(
  userId: number | null | undefined,
  action: string,
  detail: string,
  ip?: string
) {
  try {
    await db.insert(auditLogs).values({
      userId: userId ?? null,
      action: action.slice(0, 120),
      detail: detail.slice(0, 500),
      ip: ip?.slice(0, 64) || null,
    });
  } catch {
    // Audit logging should never crash request flow
  }
}
