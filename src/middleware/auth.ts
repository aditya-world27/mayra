import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth } from "../lib/firebase-admin.ts";
import { db, isTransientDbError } from "../db/index.ts";
import { authSessions, users } from "../db/schema.ts";
import { getOrCreateUser } from "../db/users.ts";
import { hashToken, parseCookies, SESSION_COOKIE_NAME } from "../../server/security.ts";

export type DbUserRow = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUserId?: number;
  dbUser?: DbUserRow;
  sessionId?: number;
  authSource?: "session" | "firebase";
}

export async function resolveRequestUser(req: AuthRequest): Promise<DbUserRow | null> {
  if (req.dbUser) return req.dbUser;

  // 1. Check HttpOnly server session cookie first
  const cookies = parseCookies(req.headers.cookie);
  const rawCookie = cookies[SESSION_COOKIE_NAME];
  if (rawCookie) {
    const tokenHash = hashToken(rawCookie);
    const runLookup = () =>
      db
        .select({
          session: authSessions,
          user: users,
        })
        .from(authSessions)
        .innerJoin(users, eq(authSessions.userId, users.id))
        .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, new Date())))
        .limit(1);

    try {
      let rows;
      try {
        rows = await runLookup();
      } catch (firstErr) {
        if (!isTransientDbError(firstErr)) throw firstErr;
        await new Promise((r) => setTimeout(r, 150));
        rows = await runLookup();
      }

      if (rows[0]) {
        req.dbUserId = rows[0].user.id;
        req.dbUser = rows[0].user;
        req.sessionId = rows[0].session.id;
        req.authSource = "session";
        return rows[0].user;
      }
    } catch (err) {
      const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
      const reason = e?.cause?.message || e?.message || "unknown error";
      const code = e?.cause?.code || e?.code || "";
      console.warn(
        `Session cookie check skipped (${code ? `${code}: ` : ""}${reason})`
      );
    }
  }

  // 2. Fallback to Authorization Bearer token (supports both server-issued session tokens for Android/mobile & Firebase ID tokens)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      // 2a. Server-issued opaque session token stored hashed in auth_sessions
      if (/^[a-f0-9]{48,128}$/i.test(token)) {
        const tokenHash = hashToken(token);
        try {
          const rows = await db
            .select({
              session: authSessions,
              user: users,
            })
            .from(authSessions)
            .innerJoin(users, eq(authSessions.userId, users.id))
            .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, new Date())))
            .limit(1);
          if (rows[0]) {
            req.dbUserId = rows[0].user.id;
            req.dbUser = rows[0].user;
            req.sessionId = rows[0].session.id;
            req.authSource = "session";
            return rows[0].user;
          }
        } catch {
          // Fall through to Firebase check
        }
      }

      // 2b. Firebase ID token verification
      try {
        const decodedToken = await adminAuth.verifyIdToken(token);
        req.user = decodedToken;
        const dbUser = await getOrCreateUser(
          decodedToken.uid,
          decodedToken.email || `${decodedToken.uid}@firebase.local`,
          decodedToken.name || undefined,
          decodedToken.picture || undefined,
          Boolean(decodedToken.email_verified ?? true)
        );
        req.dbUserId = dbUser.id;
        req.dbUser = dbUser;
        req.authSource = "firebase";
        return dbUser;
      } catch {
        return null;
      }
    }
  }

  return null;
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  await resolveRequestUser(req);
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const user = await resolveRequestUser(req);
  if (!user) {
    return res.status(401).json({ error: "Authentication required. Please sign in." });
  }
  if (user.suspended) {
    return res.status(403).json({ error: "Your account has been suspended. Contact support." });
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const user = await resolveRequestUser(req);
  if (!user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  if (user.suspended) {
    return res.status(403).json({ error: "Account suspended." });
  }
  if (user.role !== "admin") {
    return res.status(403).json({ error: "Administrator privileges required." });
  }
  next();
};
