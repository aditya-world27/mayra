import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

// Ensure .env is loaded before reading SQL_* / DATABASE_URL at import time.
for (const envFile of [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), ".env.local"),
]) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile, override: false });
  }
}

declare global {
  var _postgresPool: Pool | undefined;
}

export function isTransientDbError(err: unknown): boolean {
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
  const code = String(e?.cause?.code || e?.code || "");
  const msg = String(`${e?.message || ""} ${e?.cause?.message || ""}`).toLowerCase();
  if (
    ["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE", "ENOTFOUND", "57P01", "57P02", "57P03", "08000", "08003", "08006", "53300"].includes(code)
  ) {
    return true;
  }
  return (
    msg.includes("connection terminated") ||
    msg.includes("timeout expired") ||
    msg.includes("client has encountered a connection error") ||
    msg.includes("connection closed") ||
    msg.includes("server closed the connection unexpectedly")
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const commonOpts = {
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    };
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (databaseUrl) {
      global._postgresPool = new Pool({
        connectionString: databaseUrl,
        ...commonOpts,
      });
    } else {
      const portRaw = process.env.SQL_PORT?.trim();
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST?.trim() || "127.0.0.1",
        port: portRaw ? Number(portRaw) || 5432 : 5432,
        user: process.env.SQL_USER?.trim(),
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME?.trim(),
        ...commonOpts,
      });
    }

    global._postgresPool.on("error", (err) => {
      console.warn("Idle SQL pool client reset:", (err as Error)?.message || err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });
