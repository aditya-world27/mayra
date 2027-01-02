import type { Express, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import JSZip from "jszip";
import { and, desc, eq, gt, gte, ne, sql } from "drizzle-orm";
import { ensureDatabaseSchema } from "../src/db/bootstrap.ts";
import { db } from "../src/db/index.ts";
import {
  agentPairings,
  auditLogs,
  authSessions,
  featureFlags,
  supportTickets,
  systemAnnouncements,
  usageLogs,
  userProfiles,
  userSecrets,
  userSettings,
  users,
} from "../src/db/schema.ts";
import { getOrCreateUser, getUserWorkspace, saveUserWorkspace } from "../src/db/users.ts";
import { adminAuth } from "../src/lib/firebase-admin.ts";
import firebaseConfig from "../firebase-applet-config.json" with { type: "json" };
import {
  type AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from "../src/middleware/auth.ts";
import {
  clearSessionCookie,
  createRateLimiter,
  decryptSecret,
  encryptSecret,
  generateNumericCode,
  generateSecureToken,
  getAdminBootstrapSecret,
  getClientIp,
  getConfiguredAdminEmail,
  getEnvAdminSecret,
  hashPassword,
  hashToken,
  maskApiKey,
  recordAudit,
  SESSION_TTL_MS,
  setSessionCookie,
  verifyAdminBootstrapSecret,
  verifyEnvAdminSecret,
  verifyPassword,
} from "./security.ts";
import {
  getEmailDeliveryMode,
  isSmtpConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "./mailer.ts";

const DEFAULT_FEATURE_FLAGS = [
  { key: "voice_mode", label: "Hands-Free Voice Mode", enabled: true, description: "Full-screen live two-way voice HUD." },
  { key: "friendly_companion", label: "Friendly Companion Mode", enabled: true, description: "Optional warm friendly AI personality." },
  { key: "desktop_companion", label: "Linux Desktop Companion", enabled: true, description: "Per-user paired local desktop agent." },
  { key: "public_registration", label: "Public User Registration", enabled: true, description: "Allow new public signups." },
  { key: "maps_grounding", label: "Google Maps & Places", enabled: true, description: "Interactive maps & places grounding." },
];

export async function ensureDefaultFeatureFlags() {
  try {
    for (const flag of DEFAULT_FEATURE_FLAGS) {
      await db
        .insert(featureFlags)
        .values(flag)
        .onConflictDoNothing({ target: featureFlags.key });
    }
  } catch {
    // Non-fatal
  }
}

export function sanitizeErrorMessage(raw: unknown): string {
  const str = String(raw || "Request failed").slice(0, 300);
  return str
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_GEMINI_KEY]")
    .replace(/gsk_[0-9A-Za-z_-]{16,}/g, "[REDACTED_GROQ_KEY]")
    .replace(/sk-[0-9A-Za-z_-]{16,}/g, "[REDACTED_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/mayra_agent_[A-Za-z0-9_-]+/g, "[REDACTED_AGENT_TOKEN]");
}

function formatFriendlyAuthError(err: unknown, fallback: string): { status: number; message: string } {
  const anyErr = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const pgCode = anyErr?.code || anyErr?.cause?.code || "";
  const rawMsg = String(anyErr?.message || err || "");
  const causeMsg = String(anyErr?.cause?.message || "");
  const combined = `${rawMsg} ${causeMsg}`;

  if (pgCode === "ECONNREFUSED" || /ECONNREFUSED|connect ECONNREFUSED|Connection terminated/i.test(combined)) {
    return {
      status: 503,
      message: "Database is not running. Start PostgreSQL (sudo systemctl start postgresql) and verify .env SQL_* settings.",
    };
  }
  if (pgCode === "28P01" || pgCode === "3D000" || /password authentication failed|database .* does not exist/i.test(combined)) {
    return {
      status: 503,
      message: "Database credentials or database name in .env are invalid. Re-run ./install.sh or check SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME.",
    };
  }
  if (pgCode === "42P01" || pgCode === "42703" || /relation .* does not exist|column .* does not exist/i.test(combined)) {
    return {
      status: 503,
      message: "Database tables are not initialized yet. Restart MAYRA AI (./start-mayra.sh --stop && ./start-mayra.sh) to initialize automatically.",
    };
  }
  if (/Failed query:|select |insert into |update |delete from /i.test(rawMsg)) {
    return {
      status: 503,
      message: "Database error occurred. Make sure PostgreSQL is running and restarted with the latest MAYRA update.",
    };
  }
  return {
    status: 500,
    message: sanitizeErrorMessage(rawMsg || fallback),
  };
}

function isMissingTableError(err: unknown): boolean {
  const anyErr = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const pgCode = anyErr?.code || anyErr?.cause?.code || "";
  const combined = `${String(anyErr?.message || err || "")} ${String(anyErr?.cause?.message || "")}`;
  return pgCode === "42P01" || pgCode === "42703" || /relation .* does not exist|column .* does not exist/i.test(combined);
}

async function withSchemaRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
    const init = await ensureDatabaseSchema(true);
    if (!init.ok) throw err;
    await ensureDefaultFeatureFlags();
    return await fn();
  }
}

async function findExistingAdminUsers() {
  return await withSchemaRetry(() =>
    db
      .select()
      .from(users)
      .where(eq(users.role, "admin"))
      .orderBy(desc(users.lastLoginAt))
      .limit(10)
  );
}

async function findOrCreateEnvAdminUser() {
  const adminEmail = getConfiguredAdminEmail();
  const existing = await withSchemaRetry(() =>
    db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${adminEmail}`)
      .limit(1)
  );
  if (existing[0]) {
    if (existing[0].role !== "admin" || !existing[0].emailVerified) {
      const promoted = await db
        .update(users)
        .set({ role: "admin", emailVerified: true, lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, existing[0].id))
        .returning();
      return promoted[0] || existing[0];
    }
    const touched = await db
      .update(users)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, existing[0].id))
      .returning();
    return touched[0] || existing[0];
  }
  const inserted = await db
    .insert(users)
    .values({
      uid: `admin:${generateSecureToken(12)}`,
      email: adminEmail,
      displayName: "Admin",
      passwordHash: null,
      role: "admin",
      emailVerified: true,
      onboardingCompleted: true,
      onboardingStep: 9,
      lastLoginAt: new Date(),
    })
    .returning();
  return inserted[0];
}

async function authenticateAdminPasswordOnly(rawPassword: string): Promise<
  | { ok: true; user: typeof users.$inferSelect; viaEnv: boolean }
  | { ok: false; status: number; error: string; setupRequired?: boolean }
> {
  if (!rawPassword) {
    return { ok: false, status: 400, error: "Admin password is required." };
  }

  const hasEnvPassword = Boolean(getEnvAdminSecret());
  if (hasEnvPassword && verifyEnvAdminSecret(rawPassword)) {
    const adminUser = await findOrCreateEnvAdminUser();
    if (adminUser.suspended) {
      return { ok: false, status: 403, error: "Your account is suspended. Please contact support." };
    }
    return { ok: true, user: adminUser, viaEnv: true };
  }

  const admins = await findExistingAdminUsers();
  const adminsWithHash = admins.filter((u) => Boolean(u.passwordHash));

  if (!hasEnvPassword && adminsWithHash.length === 0) {
    const hasBootstrapSecret = Boolean(getAdminBootstrapSecret());
    return {
      ok: false,
      status: hasBootstrapSecret ? 409 : 403,
      setupRequired: hasBootstrapSecret,
      error: hasBootstrapSecret
        ? "Admin password is not initialized yet. Provide the server bootstrap secret to create it."
        : "Admin access is disabled until ADMIN_PASSWORD or ADMIN_BOOTSTRAP_SECRET is configured on the server.",
    };
  }

  for (const admin of adminsWithHash) {
    if (verifyPassword(rawPassword, admin.passwordHash)) {
      if (admin.suspended) {
        return { ok: false, status: 403, error: "Your account is suspended. Please contact support." };
      }
      const updated = await db
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, admin.id))
        .returning();
      return { ok: true, user: updated[0] || admin, viaEnv: false };
    }
  }

  return { ok: false, status: 401, error: "Invalid admin password." };
}

function sanitizeDiagnosticPayload(raw: unknown): string | null {
  if (!raw) return null;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") obj = parsed as Record<string, unknown>;
    } catch {
      return sanitizeErrorMessage(raw).slice(0, 300);
    }
  } else if (typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  }
  if (!obj) return null;

  const allowed: Record<string, unknown> = {};
  const whitelist = [
    "viewport",
    "platform",
    "language",
    "theme",
    "provider",
    "appVersion",
    "geminiConfigured",
    "groqConfigured",
    "companionConnected",
    "healthStatus",
    "userAgentSummary",
    "timestamp",
  ];
  for (const key of whitelist) {
    if (obj[key] !== undefined) {
      const val = obj[key];
      allowed[key] =
        typeof val === "string"
          ? sanitizeErrorMessage(val).slice(0, 120)
          : typeof val === "boolean" || typeof val === "number"
            ? val
            : String(val).slice(0, 80);
    }
  }
  return JSON.stringify(allowed).slice(0, 1500);
}

export function resolveUserQuotas(u: Pick<typeof users.$inferSelect, "role" | "dailyQuotaLimit" | "monthlyQuotaLimit">) {
  const defaultDaily =
    u.role === "admin" ? 5000 : Math.max(1, Number(process.env.MAYRA_DEFAULT_DAILY_QUOTA || 250));
  const defaultMonthly =
    u.role === "admin" ? 100000 : Math.max(1, Number(process.env.MAYRA_DEFAULT_MONTHLY_QUOTA || 5000));
  return {
    dailyLimit: u.dailyQuotaLimit && u.dailyQuotaLimit > 0 ? u.dailyQuotaLimit : defaultDaily,
    monthlyLimit: u.monthlyQuotaLimit && u.monthlyQuotaLimit > 0 ? u.monthlyQuotaLimit : defaultMonthly,
  };
}

export async function checkAndEnforceQuota(user?: typeof users.$inferSelect): Promise<{
  allowed: boolean;
  reason?: string;
  dailyRequests?: number;
  dailyLimit?: number;
  monthlyRequests?: number;
  monthlyLimit?: number;
}> {
  if (!user) return { allowed: true };
  if (user.suspended) {
    return { allowed: false, reason: "Account suspended." };
  }
  const { dailyLimit, monthlyLimit } = resolveUserQuotas(user);
  const now = Date.now();
  const dayAgo = new Date(now - 86_400_000);
  const monthAgo = new Date(now - 30 * 86_400_000);

  const [dailyRows, monthlyRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(usageLogs)
      .where(
        and(
          eq(usageLogs.userId, user.id),
          gte(usageLogs.createdAt, dayAgo),
          ne(usageLogs.status, "quota_blocked")
        )
      ),
    db
      .select({ count: sql<number>`count(*)` })
      .from(usageLogs)
      .where(
        and(
          eq(usageLogs.userId, user.id),
          gte(usageLogs.createdAt, monthAgo),
          ne(usageLogs.status, "quota_blocked")
        )
      ),
  ]);

  const dailyRequests = Number(dailyRows[0]?.count || 0);
  const monthlyRequests = Number(monthlyRows[0]?.count || 0);

  if (dailyRequests >= dailyLimit) {
    return {
      allowed: false,
      reason: `Daily API quota exceeded (${dailyRequests}/${dailyLimit} requests in the last 24h). Please upgrade quota or wait for reset.`,
      dailyRequests,
      dailyLimit,
      monthlyRequests,
      monthlyLimit,
    };
  }
  if (monthlyRequests >= monthlyLimit) {
    return {
      allowed: false,
      reason: `Monthly API quota exceeded (${monthlyRequests}/${monthlyLimit} requests in the last 30 days).`,
      dailyRequests,
      dailyLimit,
      monthlyRequests,
      monthlyLimit,
    };
  }
  return { allowed: true, dailyRequests, dailyLimit, monthlyRequests, monthlyLimit };
}

function serializeUser(u: typeof users.$inferSelect) {
  const quotas = resolveUserQuotas(u);
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName || u.email.split("@")[0],
    photoUrl: u.photoUrl || "",
    role: u.role === "admin" ? "admin" : "user",
    emailVerified: u.emailVerified,
    suspended: u.suspended,
    onboardingCompleted: u.onboardingCompleted,
    onboardingStep: u.onboardingStep ?? 1,
    dailyQuotaLimit: quotas.dailyLimit,
    monthlyQuotaLimit: quotas.monthlyLimit,
    deletionRequestedAt: u.deletionRequestedAt ?? null,
    deletionReason: u.deletionReason ?? null,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

function cleanupUserSandboxDir(userId: number) {
  try {
    const dir = path.resolve(process.cwd(), "data", "sandboxes", `user_${userId}`);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // Non-fatal cleanup
  }
}

function shouldIssueBearerToken(req: AuthRequest): boolean {
  const clientHeader = String(req.headers["x-mayra-client"] || "").toLowerCase();
  return clientHeader === "android" || clientHeader === "mobile";
}

async function issueSession(req: AuthRequest, res: Response, userId: number): Promise<string> {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const userAgent = String(req.headers["user-agent"] || "Browser").slice(0, 180);
  const ip = getClientIp(req);
  await db.insert(authSessions).values({
    userId,
    tokenHash,
    userAgent,
    ip,
    expiresAt,
  });
  setSessionCookie(req, res, rawToken, SESSION_TTL_MS);
  return rawToken;
}

export async function getUserDecryptedKeys(userId?: number): Promise<{
  geminiKey: string | null;
  groqKey: string | null;
  geminiSource: "user_byok" | "platform_env" | "none";
  groqSource: "user_byok" | "platform_env" | "none";
}> {
  let userGemini: string | null = null;
  let userGroq: string | null = null;

  if (userId) {
    try {
      const rows = await db
        .select()
        .from(userSecrets)
        .where(eq(userSecrets.userId, userId))
        .limit(1);
      if (rows[0]) {
        userGemini = decryptSecret(rows[0].geminiKeyEnc);
        userGroq = decryptSecret(rows[0].groqKeyEnc);
      }
    } catch {
      // Ignore decrypt errors
    }
  }

  const envGemini = process.env.GEMINI_API_KEY?.trim();
  const validEnvGemini =
    envGemini && envGemini !== "MY_GEMINI_API_KEY" && !envGemini.startsWith("your_")
      ? envGemini
      : null;

  const envGroq = process.env.GROQ_API_KEY?.trim();
  const validEnvGroq =
    envGroq && envGroq !== "MY_GROQ_API_KEY" && !envGroq.startsWith("your_")
      ? envGroq
      : null;

  return {
    geminiKey: userGemini || validEnvGemini,
    groqKey: userGroq || validEnvGroq,
    geminiSource: userGemini ? "user_byok" : validEnvGemini ? "platform_env" : "none",
    groqSource: userGroq ? "user_byok" : validEnvGroq ? "platform_env" : "none",
  };
}

function buildUsageAggregates(
  rows: Array<typeof usageLogs.$inferSelect>,
  dailyLimit: number,
  monthlyLimit: number
) {
  const now = Date.now();
  const dayAgo = now - 86_400_000;
  const monthAgo = now - 30 * 86_400_000;

  const validRows = rows.filter((r) => r.status !== "quota_blocked");
  const dailyRequests = validRows.filter((r) => r.createdAt.getTime() >= dayAgo).length;
  const monthlyRequests = validRows.filter((r) => r.createdAt.getTime() >= monthAgo).length;
  const totalTokens = validRows.reduce((acc, r) => acc + r.promptTokens + r.completionTokens, 0);
  const errorCount = validRows.filter((r) => r.status !== "ok").length;
  const avgLatencyMs = validRows.length
    ? Math.round(validRows.reduce((acc, r) => acc + r.latencyMs, 0) / validRows.length)
    : 0;

  const byProvider: Record<string, { requests: number; tokens: number; errors: number }> = {};
  const modelMap = new Map<
    string,
    { provider: string; model: string; requests: number; tokens: number; errors: number }
  >();

  for (const r of validRows) {
    if (!byProvider[r.provider]) byProvider[r.provider] = { requests: 0, tokens: 0, errors: 0 };
    byProvider[r.provider].requests += 1;
    byProvider[r.provider].tokens += r.promptTokens + r.completionTokens;
    if (r.status !== "ok") byProvider[r.provider].errors += 1;

    const mk = `${r.provider}::${r.model}`;
    const prev = modelMap.get(mk) || {
      provider: r.provider,
      model: r.model,
      requests: 0,
      tokens: 0,
      errors: 0,
    };
    prev.requests += 1;
    prev.tokens += r.promptTokens + r.completionTokens;
    if (r.status !== "ok") prev.errors += 1;
    modelMap.set(mk, prev);
  }

  // Last 14 calendar days UTC bucketed cleanly from real usageLogs rows
  const dayBuckets = new Map<
    string,
    { date: string; requests: number; gemini: number; groq: number; tokens: number; errors: number }
  >();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    dayBuckets.set(d, { date: d, requests: 0, gemini: 0, groq: 0, tokens: 0, errors: 0 });
  }
  for (const r of validRows) {
    const d = r.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(d);
    if (bucket) {
      bucket.requests += 1;
      if (r.provider === "gemini") bucket.gemini += 1;
      else if (r.provider === "groq") bucket.groq += 1;
      bucket.tokens += r.promptTokens + r.completionTokens;
      if (r.status !== "ok") bucket.errors += 1;
    }
  }

  return {
    totalRequests: validRows.length,
    dailyRequests,
    dailyLimit,
    remainingDaily: Math.max(0, dailyLimit - dailyRequests),
    monthlyRequests,
    monthlyLimit,
    remainingMonthly: Math.max(0, monthlyLimit - monthlyRequests),
    totalTokens,
    avgLatencyMs,
    errorCount,
    byProvider,
    byModel: Array.from(modelMap.values()).sort((a, b) => b.requests - a.requests),
    dailyHistory: Array.from(dayBuckets.values()),
    recent: validRows.slice(0, 25),
  };
}

export function registerPlatformRoutes(app: Express) {
  const authLimiter = createRateLimiter({ windowMs: 60_000, max: 25, keyPrefix: "auth" });
  const ticketLimiter = createRateLimiter({ windowMs: 60_000, max: 12, keyPrefix: "ticket" });

  // Register with email & password
  app.post("/api/auth/register", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const { email = "", password = "", displayName = "" } = req.body || {};
      const cleanEmail = String(email).trim().toLowerCase();
      const rawPassword = String(password);
      const cleanName = String(displayName).trim() || cleanEmail.split("@")[0];

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: "Please enter a valid email address." });
      }
      if (rawPassword.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters long." });
      }

      let registrationBlocked = false;
      try {
        const flagRow = await withSchemaRetry(() =>
          db
            .select()
            .from(featureFlags)
            .where(eq(featureFlags.key, "public_registration"))
            .limit(1)
        );
        if (flagRow[0] && !flagRow[0].enabled) {
          registrationBlocked = true;
        }
      } catch (flagErr) {
        if (!isMissingTableError(flagErr)) {
          throw flagErr;
        }
        // Gracefully allow registration if feature_flags table is unavailable
      }
      if (registrationBlocked) {
        return res.status(403).json({ error: "Public registration is temporarily disabled." });
      }

      const existing = await withSchemaRetry(() =>
        db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${cleanEmail}`)
          .limit(1)
      );
      if (existing[0]) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }

      const verifyCode = generateNumericCode();
      const verificationCodeHash = hashToken(verifyCode);
      const verificationExpiresAt = new Date(Date.now() + 1000 * 60 * 30);

      const inserted = await db
        .insert(users)
        .values({
          uid: `local:${generateSecureToken(12)}`,
          email: cleanEmail,
          displayName: cleanName.slice(0, 80),
          passwordHash: hashPassword(rawPassword),
          role: "user",
          emailVerified: false,
          verificationCodeHash,
          verificationExpiresAt,
          onboardingCompleted: false,
          onboardingStep: 1,
          lastLoginAt: new Date(),
        })
        .returning();

      const user = inserted[0];
      const rawSessionToken = await issueSession(req, res, user.id);
      await recordAudit(user.id, "auth.register", `Registered account ${cleanEmail}`, getClientIp(req));

      const mailRes = await sendVerificationEmail(cleanEmail, cleanName, verifyCode);

      res.status(201).json({
        user: serializeUser(user),
        verificationRequired: true,
        deliveryMode: mailRes.mode,
        emailDelivered: mailRes.delivered,
        ...(shouldIssueBearerToken(req)
          ? { sessionToken: rawSessionToken, expiresInMs: SESSION_TTL_MS }
          : {}),
      });
    } catch (err: unknown) {
      console.error("[Auth Register] Error:", err);
      const friendly = formatFriendlyAuthError(err, "Registration failed.");
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // Admin password-only status check (does not expose admin email addresses)
  app.get("/api/auth/admin-status", async (_req: AuthRequest, res: Response) => {
    const hasEnvPassword = Boolean(getEnvAdminSecret());
    const hasBootstrapSecret = Boolean(getAdminBootstrapSecret());
    try {
      const admins = await findExistingAdminUsers();
      const hasDbAdminHash = admins.some((u) => Boolean(u.passwordHash));
      if (hasEnvPassword) {
        return res.json({
          configured: true,
          mode: "env",
          dbReady: true,
          bootstrapSecretConfigured: hasBootstrapSecret,
        });
      }
      if (hasDbAdminHash) {
        return res.json({
          configured: true,
          mode: "db_admin",
          dbReady: true,
          bootstrapSecretConfigured: hasBootstrapSecret,
        });
      }
      return res.json({
        configured: false,
        mode: hasBootstrapSecret ? "bootstrap_required" : "secret_missing",
        dbReady: true,
        bootstrapSecretConfigured: hasBootstrapSecret,
      });
    } catch {
      return res.status(503).json({
        configured: hasEnvPassword,
        mode: hasEnvPassword ? "env" : "db_unavailable",
        dbReady: false,
        dbUnavailable: true,
        bootstrapSecretConfigured: hasBootstrapSecret,
      });
    }
  });

  // One-time Admin password claim (requires ADMIN_BOOTSTRAP_SECRET set on server and verified)
  app.post("/api/auth/admin-setup", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      if (getEnvAdminSecret()) {
        return res.status(403).json({ error: "Admin password is already configured on the server." });
      }
      if (!getAdminBootstrapSecret()) {
        return res.status(403).json({
          error: "Admin setup is disabled until ADMIN_BOOTSTRAP_SECRET or ADMIN_PASSWORD is set on the server.",
        });
      }
      const suppliedSecret = String(req.body?.bootstrapSecret || "").trim();
      if (!verifyAdminBootstrapSecret(suppliedSecret)) {
        await recordAudit(null, "auth.admin_setup_denied", "Invalid or missing admin bootstrap secret", getClientIp(req));
        return res.status(403).json({ error: "Invalid server bootstrap secret." });
      }
      const rawPassword = String(req.body?.password || "");
      if (rawPassword.length < 8) {
        return res.status(400).json({ error: "Admin password must be at least 8 characters long." });
      }

      const admins = await findExistingAdminUsers();
      if (admins.some((u) => Boolean(u.passwordHash))) {
        return res.status(403).json({ error: "Admin password is already claimed. Use Admin Sign In." });
      }

      const adminEmail = getConfiguredAdminEmail();
      const existingBootstrap = await withSchemaRetry(() =>
        db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${adminEmail}`)
          .limit(1)
      );

      let adminUser: typeof users.$inferSelect;
      if (existingBootstrap[0]) {
        const updated = await db
          .update(users)
          .set({
            role: "admin",
            passwordHash: hashPassword(rawPassword),
            emailVerified: true,
            onboardingCompleted: true,
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, existingBootstrap[0].id))
          .returning();
        adminUser = updated[0];
      } else {
        const inserted = await db
          .insert(users)
          .values({
            uid: `admin:${generateSecureToken(12)}`,
            email: adminEmail,
            displayName: "Admin",
            passwordHash: hashPassword(rawPassword),
            role: "admin",
            emailVerified: true,
            onboardingCompleted: true,
            onboardingStep: 9,
            lastLoginAt: new Date(),
          })
          .returning();
        adminUser = inserted[0];
      }

      await issueSession(req, res, adminUser.id);
      await recordAudit(adminUser.id, "auth.admin_setup", "Claimed initial admin password with bootstrap secret", getClientIp(req));
      res.status(201).json({ user: serializeUser(adminUser) });
    } catch (err: unknown) {
      console.error("[Auth Admin Setup] Error:", err);
      const friendly = formatFriendlyAuthError(err, "Admin setup failed.");
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // Fast Admin password-only login
  app.post("/api/auth/admin-login", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const rawPassword = String(req.body?.password || "");
      const result = await authenticateAdminPasswordOnly(rawPassword);
      if (!result.ok) {
        await recordAudit(null, "auth.admin_login_failed", "Failed admin password-only login", getClientIp(req));
        return res.status(result.status).json({
          error: result.error,
          setupRequired: result.setupRequired || false,
        });
      }
      await issueSession(req, res, result.user.id);
      await recordAudit(
        result.user.id,
        "auth.admin_login",
        result.viaEnv ? "Logged in via server ADMIN_PASSWORD" : "Logged in via admin password-only",
        getClientIp(req)
      );
      res.json({ user: serializeUser(result.user) });
    } catch (err: unknown) {
      console.error("[Auth Admin Login] Error:", err);
      const friendly = formatFriendlyAuthError(err, "Admin login failed.");
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // Login with email & password (or password-only for Admin when email is omitted)
  app.post("/api/auth/login", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const { email = "", password = "" } = req.body || {};
      const cleanEmail = String(email).trim().toLowerCase();
      const rawPassword = String(password);
      if (!rawPassword) {
        return res.status(400).json({ error: "Password is required." });
      }
      if (!cleanEmail) {
        const adminRes = await authenticateAdminPasswordOnly(rawPassword);
        if (!adminRes.ok) {
          await recordAudit(null, "auth.login_failed", "Failed password-only admin login attempt", getClientIp(req));
          return res.status(adminRes.status).json({
            error: adminRes.error,
            setupRequired: adminRes.setupRequired || false,
          });
        }
        await issueSession(req, res, adminRes.user.id);
        await recordAudit(adminRes.user.id, "auth.login", "Logged in via admin password-only", getClientIp(req));
        return res.json({ user: serializeUser(adminRes.user) });
      }

      const found = await withSchemaRetry(() =>
        db
          .select()
          .from(users)
          .where(sql`lower(${users.email}) = ${cleanEmail}`)
          .limit(1)
      );
      const user = found[0];
      if (!user || !verifyPassword(rawPassword, user.passwordHash)) {
        await recordAudit(user?.id ?? null, "auth.login_failed", `Failed login attempt for ${cleanEmail}`, getClientIp(req));
        return res.status(401).json({ error: "Invalid email or password." });
      }
      if (user.suspended) {
        return res.status(403).json({ error: "Your account is suspended. Please contact support." });
      }

      const updated = await db
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();

      const rawSessionToken = await issueSession(req, res, user.id);
      await recordAudit(user.id, "auth.login", `Logged in via password`, getClientIp(req));

      res.json({
        user: serializeUser(updated[0] || user),
        ...(shouldIssueBearerToken(req)
          ? { sessionToken: rawSessionToken, expiresInMs: SESSION_TTL_MS }
          : {}),
      });
    } catch (err: unknown) {
      console.error("[Auth Login] Error:", err);
      const friendly = formatFriendlyAuthError(err, "Login failed.");
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  // Exchange Firebase Google Sign-In ID token into a server-side session
  app.post("/api/auth/google", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const bodyToken = req.body?.idToken ? String(req.body.idToken) : "";
      const headerToken = req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7)
        : "";
      const idToken = bodyToken || headerToken;
      if (!idToken) {
        return res.status(400).json({ error: "Missing Google ID token." });
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      const user = await getOrCreateUser(
        decoded.uid,
        decoded.email || `${decoded.uid}@firebase.local`,
        decoded.name || undefined,
        decoded.picture || undefined,
        Boolean(decoded.email_verified ?? true)
      );
      if (user.suspended) {
        return res.status(403).json({ error: "Your account is suspended. Please contact support." });
      }
      await issueSession(req, res, user.id);
      await recordAudit(user.id, "auth.google_login", `Signed in via Google OAuth`, getClientIp(req));
      res.json({ user: serializeUser(user) });
    } catch (err: unknown) {
      console.error("[Auth Google] Error:", err);
      const friendly = formatFriendlyAuthError(err, "Google verification failed.");
      res.status(friendly.status === 503 ? 503 : 401).json({ error: friendly.message });
    }
  });

  // Extend/refresh current session (supports both web cookie & Android Bearer session)
  app.post("/api/auth/refresh", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      if (req.sessionId) {
        await db
          .update(authSessions)
          .set({ expiresAt, lastActiveAt: new Date() })
          .where(eq(authSessions.id, req.sessionId));
      }
      const nextToken = shouldIssueBearerToken(req)
        ? await issueSession(req, res, req.dbUserId!)
        : undefined;
      if (nextToken && req.sessionId) {
        await db.delete(authSessions).where(eq(authSessions.id, req.sessionId)).catch(() => {});
      }
      res.json({
        ok: true,
        user: serializeUser(req.dbUser!),
        expiresAt: expiresAt.toISOString(),
        ...(nextToken ? { sessionToken: nextToken, expiresInMs: SESSION_TTL_MS } : {}),
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeErrorMessage(err) });
    }
  });

  // Logout & invalidate current session
  app.post("/api/auth/logout", optionalAuth, async (req: AuthRequest, res: Response) => {
    if (req.sessionId) {
      await db.delete(authSessions).where(eq(authSessions.id, req.sessionId)).catch(() => {});
    }
    if (req.dbUserId) {
      await recordAudit(req.dbUserId, "auth.logout", "Signed out", getClientIp(req));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Current authenticated user + flags + active announcements
  app.get("/api/auth/me", optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const [flags, announcements] = await withSchemaRetry(() =>
        Promise.all([
          db.select().from(featureFlags),
          db
            .select()
            .from(systemAnnouncements)
            .where(eq(systemAnnouncements.active, true))
            .orderBy(desc(systemAnnouncements.createdAt))
            .limit(5),
        ])
      );

      res.json({
        authenticated: Boolean(req.dbUser && !req.dbUser.suspended),
        user: req.dbUser ? serializeUser(req.dbUser) : null,
        featureFlags: Object.fromEntries(flags.map((f) => [f.key, f.enabled])),
        announcements,
        emailDeliveryMode: getEmailDeliveryMode(),
        googleOAuthConfigured: Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId),
      });
    } catch (err) {
      const pgCode =
        (err as { code?: string; cause?: { code?: string } })?.code ||
        (err as { cause?: { code?: string } })?.cause?.code ||
        "";
      const hint =
        pgCode === "ECONNREFUSED"
          ? "PostgreSQL service band hai. App Local Mode mein khul raha hai — 'mayra doctor' chalao."
          : pgCode === "28P01" || pgCode === "3D000"
            ? "Database login/naam (.env SQL_*) match nahi hua. App Local Mode mein khul raha hai — 'mayra doctor' chalao."
            : "Database connect nahi hua. App Local Mode mein khul raha hai — check karne ke liye 'mayra doctor' chalao.";
      console.warn("[Auth /me] DB unavailable — Local Mode active:", hint);
      res.status(200).json({
        authenticated: false,
        user: null,
        featureFlags: {},
        announcements: [],
        dbUnavailable: true,
        dbMessage: hint,
        error: hint,
      });
    }
  });

  // Email verification
  app.post("/api/auth/verify-email", requireAuth, async (req: AuthRequest, res: Response) => {
    const code = String(req.body?.code || "").trim();
    if (!code) return res.status(400).json({ error: "Verification code is required." });
    const user = req.dbUser!;
    if (user.emailVerified) {
      return res.json({ ok: true, user: serializeUser(user) });
    }
    const valid =
      user.verificationCodeHash &&
      user.verificationExpiresAt &&
      user.verificationExpiresAt > new Date() &&
      hashToken(code) === user.verificationCodeHash;

    if (!valid) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }
    const updated = await db
      .update(users)
      .set({
        emailVerified: true,
        verificationCodeHash: null,
        verificationExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();
    await recordAudit(user.id, "auth.email_verified", "Email address verified", getClientIp(req));
    res.json({ ok: true, user: serializeUser(updated[0]) });
  });

  app.post("/api/auth/resend-verification", requireAuth, authLimiter, async (req: AuthRequest, res: Response) => {
    const user = req.dbUser!;
    const code = generateNumericCode();
    await db
      .update(users)
      .set({
        verificationCodeHash: hashToken(code),
        verificationExpiresAt: new Date(Date.now() + 1000 * 60 * 30),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const mailRes = await sendVerificationEmail(user.email, user.displayName || user.email, code);
    res.json({
      ok: true,
      deliveryMode: mailRes.mode,
      emailDelivered: mailRes.delivered,
    });
  });

  // Password recovery flow (never returns reset codes in API responses or reveals whether an email exists)
  app.post("/api/auth/forgot-password", authLimiter, async (req: AuthRequest, res: Response) => {
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    if (!cleanEmail) return res.status(400).json({ error: "Email is required." });

    const found = await withSchemaRetry(() =>
      db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${cleanEmail}`)
        .limit(1)
    );

    if (found[0] && isSmtpConfigured()) {
      const code = generateNumericCode();
      await db
        .update(users)
        .set({
          resetCodeHash: hashToken(code),
          resetExpiresAt: new Date(Date.now() + 1000 * 60 * 20),
          updatedAt: new Date(),
        })
        .where(eq(users.id, found[0].id));
      await recordAudit(found[0].id, "auth.password_reset_requested", "Password reset code issued", getClientIp(req));
      await sendPasswordResetEmail(found[0].email, found[0].displayName || found[0].email, code);
    }

    res.json({
      ok: true,
      deliveryMode: getEmailDeliveryMode(),
      emailDelivered: isSmtpConfigured(),
      message: isSmtpConfigured()
        ? "If an account exists for that email, a password reset code has been sent."
        : "Email delivery is not configured on this server. Configure SMTP_* settings to receive password reset codes.",
    });
  });

  app.post("/api/auth/reset-password", authLimiter, async (req: AuthRequest, res: Response) => {
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const code = String(req.body?.code || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!cleanEmail || !code || newPassword.length < 8) {
      return res.status(400).json({
        error: "Valid email, 6-digit reset code, and new password (8+ chars) are required.",
      });
    }

    const found = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);
    const user = found[0];
    const valid =
      user &&
      user.resetCodeHash &&
      user.resetExpiresAt &&
      user.resetExpiresAt > new Date() &&
      hashToken(code) === user.resetCodeHash;

    if (!valid || !user) {
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(newPassword),
        resetCodeHash: null,
        resetExpiresAt: null,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await db.delete(authSessions).where(eq(authSessions.userId, user.id));
    await recordAudit(user.id, "auth.password_reset", "Password reset completed", getClientIp(req));
    res.json({ ok: true });
  });

  // Change password for signed-in user
  app.post("/api/auth/change-password", requireAuth, async (req: AuthRequest, res: Response) => {
    const user = req.dbUser!;
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }
    if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }
    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
      .where(eq(users.id, user.id));
    await recordAudit(user.id, "auth.password_changed", "Password updated", getClientIp(req));
    res.json({ ok: true });
  });

  // Onboarding step progress & completion
  app.post("/api/auth/onboarding", requireAuth, async (req: AuthRequest, res: Response) => {
    const patch: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.completed === "boolean") {
      patch.onboardingCompleted = req.body.completed;
    } else if (req.body?.step === undefined) {
      patch.onboardingCompleted = true;
    }
    if (req.body?.step !== undefined) {
      const s = Number(req.body.step);
      if (Number.isFinite(s)) {
        patch.onboardingStep = Math.max(1, Math.min(9, Math.round(s)));
      }
    }
    const updated = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, req.dbUserId!))
      .returning();
    res.json({ ok: true, user: serializeUser(updated[0]) });
  });

  // Active sessions management
  app.get("/api/auth/sessions", requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.userId, req.dbUserId!), gt(authSessions.expiresAt, new Date())))
      .orderBy(desc(authSessions.lastActiveAt));
    res.json({
      sessions: rows.map((s) => ({
        id: s.id,
        userAgent: s.userAgent || "Browser Session",
        ip: s.ip || "Unknown",
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        expiresAt: s.expiresAt,
        current: s.id === req.sessionId,
      })),
    });
  });

  app.delete("/api/auth/sessions/:id", requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid session ID." });
    const deleted = await db
      .delete(authSessions)
      .where(and(eq(authSessions.id, id), eq(authSessions.userId, req.dbUserId!)))
      .returning({ id: authSessions.id });
    if (deleted.length === 0) return res.status(404).json({ error: "Session not found." });
    res.json({ ok: true });
  });

  // Request Account Deletion (for admin review or scheduled cleanup)
  app.post("/api/auth/request-deletion", requireAuth, async (req: AuthRequest, res: Response) => {
    const reason = String(req.body?.reason || "User requested account deletion").trim().slice(0, 300);
    const updated = await db
      .update(users)
      .set({ deletionRequestedAt: new Date(), deletionReason: reason, updatedAt: new Date() })
      .where(eq(users.id, req.dbUserId!))
      .returning();
    await recordAudit(req.dbUserId!, "account.deletion_requested", reason, getClientIp(req));
    res.json({ ok: true, user: serializeUser(updated[0]) });
  });

  app.post("/api/auth/cancel-deletion", requireAuth, async (req: AuthRequest, res: Response) => {
    const updated = await db
      .update(users)
      .set({ deletionRequestedAt: null, deletionReason: null, updatedAt: new Date() })
      .where(eq(users.id, req.dbUserId!))
      .returning();
    await recordAudit(req.dbUserId!, "account.deletion_cancelled", "Cancelled deletion request", getClientIp(req));
    res.json({ ok: true, user: serializeUser(updated[0]) });
  });

  // Immediate Self Account Deletion (cascades all user records & cleans sandbox)
  app.delete("/api/auth/account", requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUserId!;
    const confirm = String(req.body?.confirm || "").trim();
    if (confirm !== "DELETE") {
      return res.status(400).json({ error: 'Type "DELETE" to permanently delete your account.' });
    }
    await recordAudit(userId, "account.deleted", `Account ${req.dbUser?.email} deleted`, getClientIp(req));
    await db.delete(users).where(eq(users.id, userId));
    cleanupUserSandboxDir(userId);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Encrypted per-user BYOK API Key Management (ONLY Gemini & Groq)
  app.get("/api/keys", requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(userSecrets)
      .where(eq(userSecrets.userId, req.dbUserId!))
      .limit(1);
    const row = rows[0];
    const resolved = await getUserDecryptedKeys(req.dbUserId);
    res.json({
      gemini: {
        configured: Boolean(row?.geminiKeyEnc),
        masked: row?.geminiKeyMask || null,
        effectiveConfigured: Boolean(resolved.geminiKey),
        source: resolved.geminiSource,
      },
      groq: {
        configured: Boolean(row?.groqKeyEnc),
        masked: row?.groqKeyMask || null,
        effectiveConfigured: Boolean(resolved.groqKey),
        source: resolved.groqSource,
      },
    });
  });

  app.put("/api/keys", requireAuth, async (req: AuthRequest, res: Response) => {
    const { geminiKey, groqKey } = req.body || {};
    const existing = await db
      .select()
      .from(userSecrets)
      .where(eq(userSecrets.userId, req.dbUserId!))
      .limit(1);

    const nextGeminiEnc =
      typeof geminiKey === "string" && geminiKey.trim()
        ? encryptSecret(geminiKey.trim())
        : existing[0]?.geminiKeyEnc || null;
    const nextGeminiMask =
      typeof geminiKey === "string" && geminiKey.trim()
        ? maskApiKey(geminiKey.trim())
        : existing[0]?.geminiKeyMask || null;

    const nextGroqEnc =
      typeof groqKey === "string" && groqKey.trim()
        ? encryptSecret(groqKey.trim())
        : existing[0]?.groqKeyEnc || null;
    const nextGroqMask =
      typeof groqKey === "string" && groqKey.trim()
        ? maskApiKey(groqKey.trim())
        : existing[0]?.groqKeyMask || null;

    await db
      .insert(userSecrets)
      .values({
        userId: req.dbUserId!,
        geminiKeyEnc: nextGeminiEnc,
        geminiKeyMask: nextGeminiMask,
        groqKeyEnc: nextGroqEnc,
        groqKeyMask: nextGroqMask,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userSecrets.userId,
        set: {
          geminiKeyEnc: nextGeminiEnc,
          geminiKeyMask: nextGeminiMask,
          groqKeyEnc: nextGroqEnc,
          groqKeyMask: nextGroqMask,
          updatedAt: new Date(),
        },
      });

    await recordAudit(req.dbUserId!, "keys.updated", "Updated encrypted BYOK API keys", getClientIp(req));
    res.json({
      ok: true,
      gemini: { configured: Boolean(nextGeminiEnc), masked: nextGeminiMask },
      groq: { configured: Boolean(nextGroqEnc), masked: nextGroqMask },
    });
  });

  app.delete("/api/keys/:provider", requireAuth, async (req: AuthRequest, res: Response) => {
    const provider = req.params.provider;
    if (provider !== "gemini" && provider !== "groq") {
      return res.status(400).json({ error: "Provider must be 'gemini' or 'groq'." });
    }
    const patch =
      provider === "gemini"
        ? { geminiKeyEnc: null, geminiKeyMask: null, updatedAt: new Date() }
        : { groqKeyEnc: null, groqKeyMask: null, updatedAt: new Date() };
    await db
      .update(userSecrets)
      .set(patch)
      .where(eq(userSecrets.userId, req.dbUserId!));
    await recordAudit(req.dbUserId!, "keys.removed", `Removed ${provider} BYOK key`, getClientIp(req));
    res.json({ ok: true });
  });

  // Full validated account JSON backup & restore
  app.get("/api/account/export", requireAuth, async (req: AuthRequest, res: Response) => {
    const workspace = await getUserWorkspace(req.dbUserId!);
    res.json({
      schemaVersion: "mayra-backup-v2",
      exportedAt: new Date().toISOString(),
      account: serializeUser(req.dbUser!),
      workspace,
    });
  });

  app.post("/api/account/restore", requireAuth, async (req: AuthRequest, res: Response) => {
    const payload = req.body?.workspace || req.body;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Invalid backup JSON payload." });
    }
    await saveUserWorkspace(req.dbUserId!, payload);
    await recordAudit(req.dbUserId!, "account.restore", "Restored workspace JSON backup", getClientIp(req));
    res.json({ ok: true });
  });

  // Usage Analytics & Quotas (per-user, comprehensive)
  app.get("/api/usage", requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUserId!;
    const [{ dailyLimit, monthlyLimit }, resolvedKeys, rows] = await Promise.all([
      Promise.resolve(resolveUserQuotas(req.dbUser!)),
      getUserDecryptedKeys(userId),
      db
        .select()
        .from(usageLogs)
        .where(eq(usageLogs.userId, userId))
        .orderBy(desc(usageLogs.createdAt))
        .limit(1000),
    ]);

    const agg = buildUsageAggregates(rows, dailyLimit, monthlyLimit);
    res.json({
      ...agg,
      usingCustomByok:
        resolvedKeys.geminiSource === "user_byok" || resolvedKeys.groqSource === "user_byok",
    });
  });

  // Support Tickets (user-scoped, optional sanitized diagnostic report)
  app.get("/api/support/tickets", requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, req.dbUserId!))
      .orderBy(desc(supportTickets.createdAt));
    res.json({ tickets: rows });
  });

  app.post("/api/support/tickets", requireAuth, ticketLimiter, async (req: AuthRequest, res: Response) => {
    const {
      subject = "",
      category = "general",
      message = "",
      screenshotMeta = "",
      diagnosticReport = null,
    } = req.body || {};
    if (!String(subject).trim() || !String(message).trim()) {
      return res.status(400).json({ error: "Subject and description message are required." });
    }
    const sanitizedDiag = diagnosticReport
      ? sanitizeDiagnosticPayload(diagnosticReport)
      : screenshotMeta
        ? sanitizeErrorMessage(String(screenshotMeta)).slice(0, 250)
        : null;

    const inserted = await db
      .insert(supportTickets)
      .values({
        userId: req.dbUserId!,
        userEmail: req.dbUser!.email,
        subject: sanitizeErrorMessage(String(subject).trim()).slice(0, 140),
        category: String(category).trim().slice(0, 40),
        message: sanitizeErrorMessage(String(message).trim()).slice(0, 3000),
        screenshotMeta: sanitizedDiag,
        status: "open",
      })
      .returning();
    res.status(201).json({ ticket: inserted[0] });
  });

  // Announcements & Flags (public read)
  app.get("/api/announcements", async (_req, res: Response) => {
    const [announcements, flags] = await Promise.all([
      db
        .select()
        .from(systemAnnouncements)
        .where(eq(systemAnnouncements.active, true))
        .orderBy(desc(systemAnnouncements.createdAt))
        .limit(10),
      db.select().from(featureFlags),
    ]);
    res.json({
      announcements,
      featureFlags: Object.fromEntries(flags.map((f) => [f.key, f.enabled])),
    });
  });

  // Desktop Companion Pairing (per-user isolation)
  app.get("/api/companion/pairing", requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(agentPairings)
      .where(eq(agentPairings.userId, req.dbUserId!))
      .orderBy(desc(agentPairings.createdAt));
    res.json({
      pairings: rows.map((p) => ({
        id: p.id,
        deviceName: p.deviceName,
        platform: p.platform,
        status: p.status,
        lastSeenAt: p.lastSeenAt,
        createdAt: p.createdAt,
      })),
    });
  });

  app.post("/api/companion/pairing", requireAuth, async (req: AuthRequest, res: Response) => {
    const deviceName = String(req.body?.deviceName || "Linux Desktop").trim().slice(0, 80);
    const platform = String(req.body?.platform || "linux").trim().slice(0, 40);
    const rawToken = `mayra_agent_${generateSecureToken(24)}`;
    const inserted = await db
      .insert(agentPairings)
      .values({
        userId: req.dbUserId!,
        tokenHash: hashToken(rawToken),
        deviceName,
        platform,
        status: "pending",
      })
      .returning();
    await recordAudit(req.dbUserId!, "companion.pairing_created", `Created pairing for ${deviceName}`, getClientIp(req));
    res.status(201).json({
      pairing: {
        id: inserted[0].id,
        deviceName: inserted[0].deviceName,
        platform: inserted[0].platform,
        status: inserted[0].status,
        createdAt: inserted[0].createdAt,
      },
      pairingToken: rawToken,
    });
  });

  app.delete("/api/companion/pairing/:id", requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid pairing ID." });
    const deleted = await db
      .delete(agentPairings)
      .where(and(eq(agentPairings.id, id), eq(agentPairings.userId, req.dbUserId!)))
      .returning({ id: agentPairings.id });
    if (deleted.length === 0) return res.status(404).json({ error: "Pairing not found." });
    res.json({ ok: true });
  });

  app.post("/api/companion/exchange", authLimiter, async (req: AuthRequest, res: Response) => {
    try {
      const rawToken = String(req.body?.token || "").trim();
      if (!rawToken || !rawToken.startsWith("mayra_agent_")) {
        return res.status(400).json({ error: "Valid companion pairing token required." });
      }
      const rows = await db
        .select()
        .from(agentPairings)
        .where(eq(agentPairings.tokenHash, hashToken(rawToken)))
        .limit(1);
      const pairing = rows[0];
      if (!pairing) {
        return res.status(401).json({ error: "Invalid or revoked pairing token." });
      }

      const userRows = await db
        .select()
        .from(users)
        .where(eq(users.id, pairing.userId))
        .limit(1);
      const user = userRows[0];
      if (!user || user.suspended || Boolean(user.deletionRequestedAt)) {
        return res.status(403).json({ error: "Companion account unavailable." });
      }

      await issueSession(req, res, user.id);
      await db
        .update(agentPairings)
        .set({ lastSeenAt: new Date(), status: "connected" })
        .where(eq(agentPairings.id, pairing.id));
      await recordAudit(
        user.id,
        "companion.session_exchanged",
        `Authenticated floating companion (${pairing.deviceName})`,
        getClientIp(req)
      );

      res.json({ ok: true, user: serializeUser(user), deviceName: pairing.deviceName });
    } catch (err) {
      console.error("Companion session exchange error:", err);
      res.status(500).json({ error: "Unable to authenticate companion session." });
    }
  });

  app.get("/api/companion/download-launcher", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const requestedOrigin = typeof req.query.origin === "string" ? req.query.origin.trim() : "";
      const fallbackOrigin = `${req.headers["x-forwarded-proto"] || req.protocol || "https"}://${req.get("host")}`;
      let safeBaseUrl = fallbackOrigin;
      if (requestedOrigin) {
        try {
          const parsed = new URL(requestedOrigin);
          if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            safeBaseUrl = parsed.origin;
          }
        } catch {
          // Keep fallbackOrigin
        }
      }

      const rawToken = `mayra_agent_${generateSecureToken(24)}`;
      await db.insert(agentPairings).values({
        userId: req.dbUserId!,
        tokenHash: hashToken(rawToken),
        deviceName: "Kali Linux Desktop Companion",
        platform: "linux",
        status: "pending",
      });
      await recordAudit(
        req.dbUserId!,
        "companion.launcher_downloaded",
        `Downloaded standalone Kali desktop companion bundle (${safeBaseUrl})`,
        getClientIp(req)
      );

      const envFile = `export MAYRA_URL="${safeBaseUrl}"\nexport MAYRA_PAIRING_TOKEN="${rawToken}"\n`;

      const launchSh = `#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$DIR/companion.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$DIR/companion.env"
  set +a
fi

TARGET_URL="\${MAYRA_URL:-http://127.0.0.1:3000}"
BROWSER=""
for candidate in chromium chromium-browser google-chrome google-chrome-stable brave-browser; do
  if command -v "$candidate" >/dev/null 2>&1; then
    BROWSER="$(command -v "$candidate")"
    break
  fi
done

if [ -n "$BROWSER" ]; then
  mkdir -p "$HOME/.config/mayra/browser-profile"
  exec "$BROWSER" \\
    --app="$TARGET_URL" \\
    --user-data-dir="$HOME/.config/mayra/browser-profile" \\
    --autoplay-policy=no-user-gesture-required \\
    --class="MAYRA-AI" \\
    --no-first-run \\
    --disable-features=TranslateUI
fi

if command -v xdg-open >/dev/null 2>&1; then
  exec xdg-open "$TARGET_URL"
fi

echo "Open this URL in your browser: $TARGET_URL"
`;

      const readme = `MAYRA AI — Pure Localhost Web Launcher (No Electron)
====================================================

1. Extract this folder anywhere on your Kali Linux PC (e.g. ~/mayra-launcher)
2. Open Terminal inside the extracted folder and run:
   chmod +x launch-kali.sh && ./launch-kali.sh

Requirements:
- Chromium, Google Chrome, or Brave (for a clean frameless app window without browser bars)
- For full Kali Linux OS control, run desktop-helper/install.sh from the main MAYRA AI repo.
`;

      const desktopFile = `[Desktop Entry]
Type=Application
Name=MAYRA AI
Comment=Launch MAYRA AI Web App Window
Exec=bash -lc 'cd "$(dirname "%k")" && ./launch-kali.sh'
Terminal=false
Categories=Utility;
`;

      const zip = new JSZip();
      const folder = zip.folder("mayra-web-launcher")!;
      folder.file("companion.env", envFile);
      folder.file("launch-kali.sh", launchSh, { unixPermissions: 0o755 });
      folder.file("MAYRA-AI.desktop", desktopFile, { unixPermissions: 0o755 });
      folder.file("README.txt", readme);

      const buffer = await zip.generateAsync({ type: "nodebuffer", platform: "UNIX" });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="mayra-web-launcher.zip"');
      res.send(buffer);
    } catch (err) {
      console.error("Web launcher download error:", err);
      res.status(500).json({ error: "Failed to build MAYRA web launcher bundle." });
    }
  });

  // ================== ADMIN CONTROL CENTER (STRICT RBAC) ==================
  app.get("/api/admin/overview", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const now = Date.now();
    const dayAgo = new Date(now - 86_400_000);
    const weekAgo = new Date(now - 7 * 86_400_000);

    const [
      userCount,
      activeUsersCount,
      newUsers24hCount,
      newUsers7dCount,
      deletionReqCount,
      sessionCount,
      ticketCount,
      usageRows,
      pairingCount,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(users),
      db
        .select({ count: sql<number>`count(distinct ${users.id})` })
        .from(users)
        .where(gte(users.lastLoginAt, dayAgo)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(gte(users.createdAt, dayAgo)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(gte(users.createdAt, weekAgo)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(sql`${users.deletionRequestedAt} is not null`),
      db.select({ count: sql<number>`count(*)` }).from(authSessions).where(gt(authSessions.expiresAt, new Date())),
      db.select({ count: sql<number>`count(*)` }).from(supportTickets).where(eq(supportTickets.status, "open")),
      db.select().from(usageLogs).orderBy(desc(usageLogs.createdAt)).limit(500),
      db.select({ count: sql<number>`count(*)` }).from(agentPairings).where(eq(agentPairings.status, "connected")),
    ]);

    const totalTokens = usageRows.reduce((a, r) => a + r.promptTokens + r.completionTokens, 0);
    const avgLatencyMs = usageRows.length
      ? Math.round(usageRows.reduce((a, r) => a + r.latencyMs, 0) / usageRows.length)
      : 0;
    const errorCount = usageRows.filter((r) => r.status !== "ok").length;

    res.json({
      totalUsers: Number(userCount[0]?.count || 0),
      activeUsers24h: Number(activeUsersCount[0]?.count || 0),
      newUsers24h: Number(newUsers24hCount[0]?.count || 0),
      newUsers7d: Number(newUsers7dCount[0]?.count || 0),
      deletionRequestsCount: Number(deletionReqCount[0]?.count || 0),
      activeSessions: Number(sessionCount[0]?.count || 0),
      openTickets: Number(ticketCount[0]?.count || 0),
      connectedAgents: Number(pairingCount[0]?.count || 0),
      recentRequests: usageRows.length,
      totalTokens,
      avgLatencyMs,
      errorCount,
      errorRatePct: usageRows.length ? Math.round((errorCount / usageRows.length) * 100) : 0,
      emailDeliveryMode: getEmailDeliveryMode(),
    });
  });

  app.get("/api/admin/users", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const [rows, usageCounts] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)).limit(200),
      db
        .select({
          userId: usageLogs.userId,
          count: sql<number>`count(*)`,
        })
        .from(usageLogs)
        .groupBy(usageLogs.userId),
    ]);
    const countMap = new Map<number, number>();
    for (const u of usageCounts) {
      if (u.userId) countMap.set(u.userId, Number(u.count || 0));
    }
    res.json({
      users: rows.map((u) => ({
        ...serializeUser(u),
        requestCount: countMap.get(u.id) || 0,
      })),
    });
  });

  app.patch("/api/admin/users/:id", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId)) return res.status(400).json({ error: "Invalid user ID." });
    if (targetId === req.dbUserId && req.body?.suspended === true) {
      return res.status(400).json({ error: "You cannot suspend your own admin account." });
    }
    const patch: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.suspended === "boolean") patch.suspended = req.body.suspended;
    if (req.body?.role === "user" || req.body?.role === "admin") patch.role = req.body.role;
    if (req.body?.dailyQuotaLimit !== undefined) {
      const n = req.body.dailyQuotaLimit === null ? null : Number(req.body.dailyQuotaLimit);
      if (n !== null && (!Number.isFinite(n) || n < 1 || n > 1000000)) {
        return res.status(400).json({ error: "Invalid daily quota limit." });
      }
      patch.dailyQuotaLimit = n === null ? null : Math.round(n);
    }
    if (req.body?.monthlyQuotaLimit !== undefined) {
      const n = req.body.monthlyQuotaLimit === null ? null : Number(req.body.monthlyQuotaLimit);
      if (n !== null && (!Number.isFinite(n) || n < 1 || n > 10000000)) {
        return res.status(400).json({ error: "Invalid monthly quota limit." });
      }
      patch.monthlyQuotaLimit = n === null ? null : Math.round(n);
    }
    if (req.body?.clearDeletionRequest === true) {
      patch.deletionRequestedAt = null;
      patch.deletionReason = null;
    }

    const updated = await db.update(users).set(patch).where(eq(users.id, targetId)).returning();
    if (!updated[0]) return res.status(404).json({ error: "User not found." });
    if (patch.suspended) {
      await db.delete(authSessions).where(eq(authSessions.userId, targetId));
    }
    await recordAudit(req.dbUserId!, "admin.user_updated", `Updated user #${targetId}: ${JSON.stringify(patch)}`, getClientIp(req));
    res.json({ user: serializeUser(updated[0]) });
  });

  app.delete("/api/admin/users/:id", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (!Number.isFinite(targetId)) return res.status(400).json({ error: "Invalid user ID." });
    if (targetId === req.dbUserId) {
      return res.status(400).json({ error: "Admin cannot delete their own active account from the admin table." });
    }
    const existing = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, targetId)).limit(1);
    if (!existing[0]) return res.status(404).json({ error: "User not found." });

    await db.delete(users).where(eq(users.id, targetId));
    cleanupUserSandboxDir(targetId);
    await recordAudit(req.dbUserId!, "admin.user_deleted", `Approved deletion & removed user #${targetId} (${existing[0].email})`, getClientIp(req));
    res.json({ ok: true });
  });

  // Platform-wide Usage Analytics (never exposes private user prompts/keys/files)
  app.get("/api/admin/analytics", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const monthAgo = new Date(Date.now() - 30 * 86_400_000);
    const rows = await db
      .select()
      .from(usageLogs)
      .where(gte(usageLogs.createdAt, monthAgo))
      .orderBy(desc(usageLogs.createdAt))
      .limit(2000);
    const agg = buildUsageAggregates(rows, 5000, 100000);
    res.json({
      totalRequests: agg.totalRequests,
      totalTokens: agg.totalTokens,
      avgLatencyMs: agg.avgLatencyMs,
      errorCount: agg.errorCount,
      byProvider: agg.byProvider,
      byModel: agg.byModel,
      dailyHistory: agg.dailyHistory,
    });
  });

  // API Service Health & Sanitized System Error Logs
  app.get("/api/admin/health", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    let dbOk = false;
    let dbLatencyMs = 0;
    const t0 = Date.now();
    try {
      await db.execute(sql`SELECT 1`);
      dbOk = true;
      dbLatencyMs = Date.now() - t0;
    } catch {
      dbOk = false;
      dbLatencyMs = Date.now() - t0;
    }

    const mem = process.memoryUsage();
    const envGemini = process.env.GEMINI_API_KEY?.trim();
    const envGroq = process.env.GROQ_API_KEY?.trim();
    res.json({
      status: dbOk ? "healthy" : "degraded",
      dbOk,
      dbLatencyMs,
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMb: Math.round(mem.rss / 1024 / 1024),
      memoryHeapMb: Math.round(mem.heapUsed / 1024 / 1024),
      nodeVersion: process.version,
      emailDeliveryMode: getEmailDeliveryMode(),
      smtpConfigured: isSmtpConfigured(),
      platformGeminiConfigured: Boolean(envGemini && envGemini !== "MY_GEMINI_API_KEY" && !envGemini.startsWith("your_")),
      platformGroqConfigured: Boolean(envGroq && envGroq !== "MY_GROQ_API_KEY" && !envGroq.startsWith("your_")),
      googleOAuthConfigured: Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId),
    });
  });

  app.get("/api/admin/errors", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const errorRows = await db
      .select()
      .from(usageLogs)
      .where(ne(usageLogs.status, "ok"))
      .orderBy(desc(usageLogs.createdAt))
      .limit(60);

    res.json({
      errors: errorRows.map((r) => ({
        id: r.id,
        userId: r.userId,
        provider: r.provider,
        model: r.model,
        endpoint: r.endpoint,
        status: r.status,
        errorMessage: sanitizeErrorMessage(r.errorMessage || "Upstream API or quota error"),
        latencyMs: r.latencyMs,
        createdAt: r.createdAt,
      })),
    });
  });

  app.get("/api/admin/tickets", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const rows = await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt)).limit(100);
    res.json({ tickets: rows });
  });

  app.patch("/api/admin/tickets/:id", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid ticket ID." });
    const status = ["open", "in_progress", "resolved", "closed"].includes(String(req.body?.status))
      ? String(req.body.status)
      : undefined;
    const adminReply =
      req.body?.adminReply !== undefined ? String(req.body.adminReply).slice(0, 2000) : undefined;
    const updated = await db
      .update(supportTickets)
      .set({
        ...(status ? { status } : {}),
        ...(adminReply !== undefined ? { adminReply } : {}),
        updatedAt: new Date(),
      })
      .where(eq(supportTickets.id, id))
      .returning();
    if (!updated[0]) return res.status(404).json({ error: "Ticket not found." });
    await recordAudit(req.dbUserId!, "admin.ticket_updated", `Updated ticket #${id} (${status || "reply"})`, getClientIp(req));
    res.json({ ticket: updated[0] });
  });

  app.get("/api/admin/flags", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const rows = await db.select().from(featureFlags).orderBy(featureFlags.key);
    res.json({ flags: rows });
  });

  app.put("/api/admin/flags", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const { key, enabled } = req.body || {};
    if (!key || typeof enabled !== "boolean") {
      return res.status(400).json({ error: "key and boolean enabled are required." });
    }
    const updated = await db
      .update(featureFlags)
      .set({ enabled, updatedAt: new Date() })
      .where(eq(featureFlags.key, String(key)))
      .returning();
    if (!updated[0]) return res.status(404).json({ error: "Flag not found." });
    await recordAudit(req.dbUserId!, "admin.flag_toggled", `${key} = ${enabled}`, getClientIp(req));
    res.json({ flag: updated[0] });
  });

  app.get("/api/admin/announcements", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(systemAnnouncements)
      .orderBy(desc(systemAnnouncements.createdAt));
    res.json({ announcements: rows });
  });

  app.post("/api/admin/announcements", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const { title = "", body = "", level = "info" } = req.body || {};
    if (!String(title).trim() || !String(body).trim()) {
      return res.status(400).json({ error: "Announcement title and body are required." });
    }
    const inserted = await db
      .insert(systemAnnouncements)
      .values({
        title: String(title).trim().slice(0, 140),
        body: String(body).trim().slice(0, 1000),
        level: ["info", "warning", "success"].includes(String(level)) ? String(level) : "info",
        active: true,
        createdBy: req.dbUser!.email,
      })
      .returning();
    res.status(201).json({ announcement: inserted[0] });
  });

  app.delete("/api/admin/announcements/:id", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: "Invalid ID." });
    await db.delete(systemAnnouncements).where(eq(systemAnnouncements.id, id));
    res.json({ ok: true });
  });

  app.get("/api/admin/audit", requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    res.json({ logs: rows });
  });

  void userProfiles;
  void userSettings;
}
