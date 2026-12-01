import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { UserPublic } from "@movieverse/shared";
import type { DatabasePort } from "../db/port.js";
import type { AppEnv } from "../env.js";
import { sha256Hex, timingSafeEqualHex } from "../security/crypto.js";

export const SESSION_COOKIE = "mv_session";

export interface SessionInfo {
  id: string;
  userId: string;
  csrfToken: string;
  expiresAt: number;
}

export interface AppVariables {
  requestId: string;
  db: DatabasePort;
  appEnv: AppEnv;
  user: UserPublic | null;
  session: SessionInfo | null;
  viewerRegion: string;
}

export function jsonError(
  c: Context<{ Variables: AppVariables }>,
  status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 502,
  code: string,
  message: string,
  issues?: { path: string; message: string }[]
) {
  return c.json(
    {
      ok: false as const,
      error: {
        code,
        message,
        requestId: c.get("requestId") || "req_unknown",
        ...(issues ? { issues } : {}),
      },
    },
    status
  );
}

/** Zone 1: Request ID, Security/CSP Headers, Region Detection & CORS */
export function createGlobalGauntlet(
  db: DatabasePort,
  env: AppEnv
): MiddlewareHandler<{ Variables: AppVariables }> {
  return async (c, next) => {
    const reqId = c.req.header("x-request-id")?.slice(0, 64) || crypto.randomUUID();
    c.set("requestId", reqId);
    c.set("db", db);
    c.set("appEnv", env);
    c.set("user", null);
    c.set("session", null);

    // Zero-leak edge geo detection (Cloudflare `cf.country` -> header -> NG default)
    const cfCountry = (c.req.raw as Request & { cf?: { country?: string } }).cf?.country;
    const hdrCountry = c.req.header("cf-ipcountry");
    const region =
      cfCountry && /^[A-Z]{2}$/.test(cfCountry) && cfCountry !== "XX"
        ? cfCountry
        : hdrCountry && /^[A-Z]{2}$/.test(hdrCountry) && hdrCountry !== "XX"
          ? hdrCountry
          : "NG";
    c.set("viewerRegion", region);

    c.header("X-Request-Id", reqId);
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    c.header(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https://image.tmdb.org",
        "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; ")
    );

    const origin = c.req.header("origin");
    const reqOrigin = new URL(c.req.url).origin;
    const allowedOrigins = new Set([env.APP_ORIGIN, reqOrigin]);
    if (env.NODE_ENV !== "production") {
      allowedOrigins.add("http://localhost:5173");
      allowedOrigins.add("http://127.0.0.1:5173");
    }

    if (origin && allowedOrigins.has(origin)) {
      c.header("Access-Control-Allow-Origin", origin);
      c.header("Access-Control-Allow-Credentials", "true");
      c.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      c.header("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, X-Request-Id");
      c.header("Vary", "Origin");
    }

    if (c.req.method === "OPTIONS") {
      return c.body(null, 204);
    }

    // Load session if cookie is present
    const rawToken = getCookie(c, SESSION_COOKIE);
    if (rawToken && rawToken.length >= 32) {
      const tokenHash = await sha256Hex(`${env.SESSION_SECRET}:${rawToken}`);
      const now = Date.now();
      const row = await db.first<{
        session_id: string;
        csrf_token: string;
        expires_at: number;
        id: string;
        email: string;
        name: string;
        handle: string;
        bio: string;
        region: string;
        favorite_genres: string;
        is_demo: number;
        created_at: string;
      }>(
        `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
                u.id, u.email, u.name, u.handle, u.bio, u.region, u.favorite_genres, u.is_demo, u.created_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
        [tokenHash, now]
      );

      if (row) {
        let favGenres: number[] = [];
        try {
          favGenres = JSON.parse(row.favorite_genres);
        } catch {
          favGenres = [];
        }
        c.set("session", {
          id: row.session_id,
          userId: row.id,
          csrfToken: row.csrf_token,
          expiresAt: row.expires_at,
        });
        c.set("user", {
          id: row.id,
          email: row.email,
          name: row.name,
          handle: row.handle,
          bio: row.bio,
          region: row.region,
          favoriteGenres: favGenres,
          isDemo: Boolean(row.is_demo),
          createdAt: row.created_at,
        });
      }
    }

    // CSRF verification on state-mutating endpoints when a session is active
    const mutating = ["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method);
    const csrfExempt =
      c.req.path === "/api/v1/auth/login" ||
      c.req.path === "/api/v1/auth/register" ||
      c.req.path === "/api/v1/auth/demo";

    const activeSession = c.get("session");
    if (mutating && activeSession && !csrfExempt) {
      const headerToken = c.req.header("x-csrf-token") || "";
      if (!headerToken || !timingSafeEqualHex(headerToken, activeSession.csrfToken)) {
        return jsonError(
          c,
          403,
          "CSRF_INVALID",
          "Missing or invalid CSRF token for authenticated state mutation"
        );
      }
    }

    await next();
  };
}

/** Require an authenticated session */
export const requireAuth: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
  if (!c.get("user") || !c.get("session")) {
    return jsonError(c, 401, "AUTH_REQUIRED", "Sign in or launch the instant demo to continue");
  }
  await next();
};

/** Fixed-window SQLite/D1 rate limiter */
export function rateLimit(opts: {
  prefix: string;
  limit: number;
  windowSeconds: number;
}): MiddlewareHandler<{ Variables: AppVariables }> {
  return async (c, next) => {
    const db = c.get("db");
    const env = c.get("appEnv");
    const ip =
      c.req.header("cf-connecting-ip") ||
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local";
    const ipKey = (await sha256Hex(`${env.SESSION_SECRET}:rl:${ip}`)).slice(0, 20);
    const bucketKey = `${opts.prefix}:${ipKey}`;
    const now = Date.now();
    const resetAt = now + opts.windowSeconds * 1000;

    const existing = await db.first<{ hits: number; reset_at: number }>(
      `SELECT hits, reset_at FROM rate_limits WHERE bucket_key = ?`,
      [bucketKey]
    );

    if (!existing || existing.reset_at <= now) {
      await db.run(
        `INSERT INTO rate_limits (bucket_key, hits, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(bucket_key) DO UPDATE SET hits = 1, reset_at = excluded.reset_at`,
        [bucketKey, resetAt]
      );
    } else if (existing.hits >= opts.limit) {
      const retryAfter = Math.max(1, Math.ceil((existing.reset_at - now) / 1000));
      c.header("Retry-After", String(retryAfter));
      return jsonError(
        c,
        429,
        "RATE_LIMITED",
        `Too many requests. Please wait ${retryAfter} seconds and try again.`
      );
    } else {
      await db.run(`UPDATE rate_limits SET hits = hits + 1 WHERE bucket_key = ?`, [bucketKey]);
    }

    await next();
  };
}
