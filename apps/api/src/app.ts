import { Hono, type Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import {
  AuthLoginSchema,
  AuthRegisterSchema,
  CINEMA_LANGUAGES,
  DiaryCreateSchema,
  DiscoverQuerySchema,
  FavoriteUpsertSchema,
  FilmAlertUpsertSchema,
  GENRES,
  ListAddItemSchema,
  ListCreateSchema,
  NotificationPrefsUpdateSchema,
  ProfileUpdateSchema,
  REGIONS,
  ReviewUpsertSchema,
  WatchlistUpsertSchema,
} from "@movieverse/shared";
import type { z } from "zod";
import { getEditorialCollections } from "./catalog/archival-seed.js";
import { TmdbGateway } from "./catalog/tmdb-gateway.js";
import { ensureSchema, type DatabasePort } from "./db/port.js";
import type { AppEnv } from "./env.js";
import {
  SESSION_COOKIE,
  createGlobalGauntlet,
  jsonError,
  rateLimit,
  requireAuth,
  type AppVariables,
} from "./middleware/gauntlet.js";
import { OPENAPI_SPEC } from "./openapi.js";
import {
  authenticateUser,
  createDemoSandbox,
  createSession,
  registerUserAccount,
  updateOwnProfile,
} from "./services/auth-service.js";
import {
  addMovieToOwnList,
  createFilmList,
  deleteDiaryEntry,
  deleteOwnList,
  deleteOwnReview,
  exportDiaryCsv,
  getLibraryStatusIds,
  getListDetail,
  listDiary,
  listFavorites,
  listMovieReviews,
  listUserAndPublicLists,
  listWatchlist,
  logDiaryEntry,
  removeFavorite,
  removeMovieFromOwnList,
  removeWatchlistItem,
  upsertFavorite,
  upsertReview,
  upsertWatchlistItem,
} from "./services/library-service.js";
import { computeTasteAndAnalytics } from "./services/taste-engine.js";
import {
  markAllNotificationsRead,
  markNotificationRead,
  removeFilmAlert,
  syncAndListNotifications,
  updateNotificationPrefs,
  upsertFilmAlert,
} from "./services/notification-service.js";

export interface CreateAppOptions {
  db: DatabasePort;
  env: AppEnv;
  fetcher?: typeof fetch;
  secureCookies?: boolean;
}

function formatZodIssues(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((i) => ({
    path: i.path.join(".") || "root",
    message: i.message,
  }));
}

async function parseJsonBody<T>(
  c: Context<{ Variables: AppVariables }>,
  schema: z.ZodType<T>
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return {
      ok: false,
      response: jsonError(c, 400, "INVALID_JSON", "Request body must be valid JSON"),
    };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError(
        c,
        422,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid request payload",
        formatZodIssues(parsed.error)
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function createApp(opts: CreateAppOptions) {
  const { db, env } = opts;
  const secureCookies = opts.secureCookies ?? env.NODE_ENV === "production";
  const tmdb = new TmdbGateway({
    db,
    apiKey: env.TMDB_API_KEY,
    fetcher: opts.fetcher,
  });

  const app = new Hono<{ Variables: AppVariables }>();

  // Ensure schema on every isolate / process startup before handling requests
  app.use("*", async (_c, next) => {
    await ensureSchema(db);
    await next();
  });

  app.use("*", createGlobalGauntlet(db, env));

  /* ---------- System & Contract Endpoints ---------- */
  app.get("/health", (c) =>
    c.json({
      ok: true,
      service: "movieverse-api",
      version: "2.0.0",
      runtime: db.dialect === "d1" ? "cloudflare-workers" : "node",
      database: db.dialect,
      tmdbConfigured: tmdb.isLiveKeyConfigured,
    })
  );

  app.get("/openapi.json", (c) => c.json(OPENAPI_SPEC));

  /* ---------- Auth & 1-Click Demo Sandbox ---------- */
  const authLimiter = rateLimit({ prefix: "auth", limit: 20, windowSeconds: 60 });

  function writeSessionCookie(c: Context<{ Variables: AppVariables }>, rawToken: string, maxAge: number) {
    setCookie(c, SESSION_COOKIE, rawToken, {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "Lax",
      path: "/",
      maxAge,
    });
  }

  app.post("/api/v1/auth/register", authLimiter, async (c) => {
    const body = await parseJsonBody(c, AuthRegisterSchema);
    if (!body.ok) return body.response;

    const created = await registerUserAccount(db, body.data);
    if (!created.ok) {
      return jsonError(c, 409, created.code, created.message);
    }

    const ua = c.req.header("user-agent") || "";
    const ip = c.req.header("cf-connecting-ip") || "local";
    const ses = await createSession(db, env, created.user.id, ua, ip);
    writeSessionCookie(c, ses.rawToken, ses.maxAgeSeconds);

    return c.json(
      {
        ok: true,
        user: created.user,
        csrfToken: ses.csrfToken,
      },
      201
    );
  });

  app.post("/api/v1/auth/login", authLimiter, async (c) => {
    const body = await parseJsonBody(c, AuthLoginSchema);
    if (!body.ok) return body.response;

    const authed = await authenticateUser(db, body.data);
    if (!authed.ok) {
      return jsonError(c, 401, authed.code, authed.message);
    }

    const ua = c.req.header("user-agent") || "";
    const ip = c.req.header("cf-connecting-ip") || "local";
    const ses = await createSession(db, env, authed.user.id, ua, ip);
    writeSessionCookie(c, ses.rawToken, ses.maxAgeSeconds);

    return c.json({
      ok: true,
      user: authed.user,
      csrfToken: ses.csrfToken,
    });
  });

  app.post("/api/v1/auth/demo", authLimiter, async (c) => {
    const viewerRegion = c.get("viewerRegion") || "NG";
    const demoUser = await createDemoSandbox(db, viewerRegion);
    const ua = c.req.header("user-agent") || "";
    const ip = c.req.header("cf-connecting-ip") || "local";
    const ses = await createSession(db, env, demoUser.id, ua, ip);
    writeSessionCookie(c, ses.rawToken, ses.maxAgeSeconds);

    return c.json(
      {
        ok: true,
        user: demoUser,
        csrfToken: ses.csrfToken,
      },
      201
    );
  });

  app.post("/api/v1/auth/logout", async (c) => {
    const session = c.get("session");
    if (session) {
      await db.run(`DELETE FROM sessions WHERE id = ?`, [session.id]);
    }
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/api/v1/auth/me", (c) => {
    const user = c.get("user");
    const session = c.get("session");
    return c.json({
      ok: true,
      user,
      csrfToken: session?.csrfToken ?? null,
      viewerRegion: user?.region || c.get("viewerRegion"),
    });
  });

  app.patch("/api/v1/auth/profile", requireAuth, async (c) => {
    const body = await parseJsonBody(c, ProfileUpdateSchema);
    if (!body.ok) return body.response;

    const user = c.get("user")!;
    const updated = await updateOwnProfile(db, user.id, body.data);
    if (!updated) return jsonError(c, 404, "USER_NOT_FOUND", "Account not found");
    return c.json({ ok: true, user: updated });
  });

  /* ---------- Catalog & TMDB Proxy Gateway ---------- */
  app.get("/api/v1/catalog/genres", (c) =>
    c.json({ ok: true, genres: GENRES, regions: REGIONS, languages: CINEMA_LANGUAGES })
  );

  app.get("/api/v1/catalog/collections", (c) =>
    c.json({ ok: true, collections: getEditorialCollections() })
  );

  app.get("/api/v1/catalog/home", async (c) => {
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      c.get("user")?.region ||
      c.get("viewerRegion") ||
      "NG";
    const feed = await tmdb.getHomeFeed(region);
    return c.json({ ok: true, ...feed });
  });

  app.get("/api/v1/catalog/drops", async (c) => {
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      c.get("user")?.region ||
      c.get("viewerRegion") ||
      "NG";
    const language = c.req.query("language")?.trim().toLowerCase() || undefined;
    const drops = await tmdb.getGlobalDrops(region, language);
    return c.json({ ok: true, ...drops });
  });

  app.get("/api/v1/catalog/discover", async (c) => {
    const parsed = DiscoverQuerySchema.safeParse({
      q: c.req.query("q"),
      genre: c.req.query("genre"),
      decade: c.req.query("decade"),
      minRating: c.req.query("minRating"),
      language: c.req.query("language") || undefined,
      releaseWindow: c.req.query("releaseWindow") || undefined,
      sort: c.req.query("sort") || undefined,
      page: c.req.query("page") || undefined,
      region: c.req.query("region") || undefined,
    });
    if (!parsed.success) {
      return jsonError(
        c,
        422,
        "VALIDATION_ERROR",
        "Invalid discovery filter query",
        formatZodIssues(parsed.error)
      );
    }
    const res = await tmdb.discover(parsed.data);
    return c.json({ ok: true, ...res.data, source: res.source });
  });

  app.get("/api/v1/catalog/calendar", async (c) => {
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      c.get("user")?.region ||
      c.get("viewerRegion") ||
      "NG";
    const cal = await tmdb.getReleaseCalendar(region);
    return c.json({ ok: true, region, releases: cal.data, source: cal.source });
  });

  app.get("/api/v1/catalog/radar", async (c) => {
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      c.get("user")?.region ||
      c.get("viewerRegion") ||
      "NG";
    const radar = await tmdb.getStreamingRadar(region);
    return c.json({ ok: true, ...radar });
  });

  app.get("/api/v1/catalog/movies/:id", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return jsonError(c, 400, "INVALID_MOVIE_ID", "Movie ID must be a positive integer");
    }
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      c.get("user")?.region ||
      c.get("viewerRegion") ||
      "NG";
    try {
      const [{ detail, source }, reviews] = await Promise.all([
        tmdb.getMovieDetail(id, region),
        listMovieReviews(db, id),
      ]);
      return c.json({ ok: true, movie: detail, reviews, source });
    } catch {
      return jsonError(c, 404, "MOVIE_NOT_FOUND", "Film could not be found in catalog");
    }
  });

  /* ---------- Library: Watchlist, Favorites & Film Diary ---------- */
  app.get("/api/v1/library/status", async (c) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ ok: true, watchlistIds: [], favoriteIds: [], diaryRatings: {} });
    }
    const status = await getLibraryStatusIds(db, user.id);
    return c.json({ ok: true, ...status });
  });

  app.get("/api/v1/library/watchlist", requireAuth, async (c) => {
    const items = await listWatchlist(db, c.get("user")!.id);
    return c.json({ ok: true, items });
  });

  app.post("/api/v1/library/watchlist", requireAuth, async (c) => {
    const body = await parseJsonBody(c, WatchlistUpsertSchema);
    if (!body.ok) return body.response;
    await upsertWatchlistItem(db, c.get("user")!.id, body.data);
    return c.json({ ok: true }, 201);
  });

  app.delete("/api/v1/library/watchlist/:movieId", requireAuth, async (c) => {
    const movieId = Number(c.req.param("movieId"));
    if (!Number.isInteger(movieId) || movieId <= 0) {
      return jsonError(c, 400, "INVALID_MOVIE_ID", "Movie ID must be a positive integer");
    }
    await removeWatchlistItem(db, c.get("user")!.id, movieId);
    return c.json({ ok: true });
  });

  app.get("/api/v1/library/favorites", requireAuth, async (c) => {
    const items = await listFavorites(db, c.get("user")!.id);
    return c.json({ ok: true, items });
  });

  app.post("/api/v1/library/favorites", requireAuth, async (c) => {
    const body = await parseJsonBody(c, FavoriteUpsertSchema);
    if (!body.ok) return body.response;
    await upsertFavorite(db, c.get("user")!.id, body.data);
    return c.json({ ok: true }, 201);
  });

  app.delete("/api/v1/library/favorites/:movieId", requireAuth, async (c) => {
    const movieId = Number(c.req.param("movieId"));
    if (!Number.isInteger(movieId) || movieId <= 0) {
      return jsonError(c, 400, "INVALID_MOVIE_ID", "Movie ID must be a positive integer");
    }
    await removeFavorite(db, c.get("user")!.id, movieId);
    return c.json({ ok: true });
  });

  app.get("/api/v1/library/diary", requireAuth, async (c) => {
    const entries = await listDiary(db, c.get("user")!.id);
    return c.json({ ok: true, entries });
  });

  app.post("/api/v1/library/diary", requireAuth, async (c) => {
    const body = await parseJsonBody(c, DiaryCreateSchema);
    if (!body.ok) return body.response;
    const id = await logDiaryEntry(db, c.get("user")!.id, body.data);
    return c.json({ ok: true, id }, 201);
  });

  app.delete("/api/v1/library/diary/:entryId", requireAuth, async (c) => {
    const entryId = c.req.param("entryId");
    const res = await deleteDiaryEntry(db, c.get("user")!.id, entryId);
    if (!res.changes) return jsonError(c, 404, "ENTRY_NOT_FOUND", "Diary entry not found");
    return c.json({ ok: true });
  });

  app.get("/api/v1/library/diary/export.csv", requireAuth, async (c) => {
    const csv = await exportDiaryCsv(db, c.get("user")!.id);
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header("Content-Disposition", 'attachment; filename="movieverse-diary.csv"');
    return c.body(csv);
  });

  /* ---------- Reviews ---------- */
  app.get("/api/v1/reviews/movie/:movieId", async (c) => {
    const movieId = Number(c.req.param("movieId"));
    if (!Number.isInteger(movieId) || movieId <= 0) {
      return jsonError(c, 400, "INVALID_MOVIE_ID", "Movie ID must be a positive integer");
    }
    const reviews = await listMovieReviews(db, movieId);
    return c.json({ ok: true, reviews });
  });

  app.post(
    "/api/v1/reviews",
    requireAuth,
    rateLimit({ prefix: "reviews", limit: 15, windowSeconds: 60 }),
    async (c) => {
      const body = await parseJsonBody(c, ReviewUpsertSchema);
      if (!body.ok) return body.response;
      await upsertReview(db, c.get("user")!.id, body.data);
      return c.json({ ok: true }, 201);
    }
  );

  app.delete("/api/v1/reviews/:reviewId", requireAuth, async (c) => {
    const res = await deleteOwnReview(db, c.get("user")!.id, c.req.param("reviewId"));
    if (!res.changes) {
      return jsonError(c, 404, "REVIEW_NOT_FOUND", "Review not found or not owned by you");
    }
    return c.json({ ok: true });
  });

  /* ---------- Ranked & Curated Lists ---------- */
  app.get("/api/v1/lists", async (c) => {
    const lists = await listUserAndPublicLists(db, c.get("user")?.id ?? null);
    return c.json({ ok: true, lists });
  });

  app.get("/api/v1/lists/:slug", async (c) => {
    const detail = await getListDetail(db, c.req.param("slug"), c.get("user")?.id ?? null);
    if (!detail) return jsonError(c, 404, "LIST_NOT_FOUND", "List not found or private");
    return c.json({ ok: true, list: detail });
  });

  app.post("/api/v1/lists", requireAuth, async (c) => {
    const body = await parseJsonBody(c, ListCreateSchema);
    if (!body.ok) return body.response;
    const created = await createFilmList(db, c.get("user")!.id, body.data);
    return c.json({ ok: true, ...created }, 201);
  });

  app.post("/api/v1/lists/:listId/items", requireAuth, async (c) => {
    const body = await parseJsonBody(c, ListAddItemSchema);
    if (!body.ok) return body.response;
    const res = await addMovieToOwnList(db, c.get("user")!.id, c.req.param("listId"), body.data);
    if (res === "not_found") return jsonError(c, 404, "LIST_NOT_FOUND", "List not found");
    if (res === "forbidden") {
      return jsonError(c, 403, "FORBIDDEN", "You can only modify lists that belong to you");
    }
    return c.json({ ok: true }, 201);
  });

  app.delete("/api/v1/lists/:listId/items/:movieId", requireAuth, async (c) => {
    const movieId = Number(c.req.param("movieId"));
    const res = await removeMovieFromOwnList(
      db,
      c.get("user")!.id,
      c.req.param("listId"),
      movieId
    );
    if (res === "not_found") return jsonError(c, 404, "LIST_NOT_FOUND", "List not found");
    if (res === "forbidden") {
      return jsonError(c, 403, "FORBIDDEN", "You can only modify lists that belong to you");
    }
    return c.json({ ok: true });
  });

  app.delete("/api/v1/lists/:listId", requireAuth, async (c) => {
    const res = await deleteOwnList(db, c.get("user")!.id, c.req.param("listId"));
    if (res === "not_found") return jsonError(c, 404, "LIST_NOT_FOUND", "List not found");
    if (res === "forbidden") {
      return jsonError(c, 403, "FORBIDDEN", "You can only delete lists that belong to you");
    }
    return c.json({ ok: true });
  });

  /* ---------- Explainable Taste-Vector Engine & Analytics ---------- */
  app.get("/api/v1/taste", requireAuth, async (c) => {
    const user = c.get("user")!;
    const home = await tmdb.getHomeFeed(user.region || "NG");
    const candidatePool = [...home.trending, ...home.topRated];
    const taste = await computeTasteAndAnalytics(db, user.id, candidatePool);
    return c.json({ ok: true, ...taste });
  });

  /* ---------- Release & Streaming Drop Notifications ---------- */
  app.get("/api/v1/notifications", requireAuth, async (c) => {
    const user = c.get("user")!;
    const region =
      c.req.query("region")?.toUpperCase().slice(0, 2) ||
      user.region ||
      c.get("viewerRegion") ||
      "NG";
    const drops = await tmdb.getGlobalDrops(region);
    const state = await syncAndListNotifications(db, user.id, region, drops.justDropped);
    return c.json({ ok: true, ...state });
  });

  app.patch("/api/v1/notifications/prefs", requireAuth, async (c) => {
    const body = await parseJsonBody(c, NotificationPrefsUpdateSchema);
    if (!body.ok) return body.response;
    const user = c.get("user")!;
    const prefs = await updateNotificationPrefs(db, user.id, body.data, user.region || "NG");
    return c.json({ ok: true, prefs });
  });

  app.post("/api/v1/notifications/read-all", requireAuth, async (c) => {
    await markAllNotificationsRead(db, c.get("user")!.id);
    return c.json({ ok: true });
  });

  app.post("/api/v1/notifications/:id/read", requireAuth, async (c) => {
    await markNotificationRead(db, c.get("user")!.id, c.req.param("id"));
    return c.json({ ok: true });
  });

  app.post("/api/v1/notifications/alerts", requireAuth, async (c) => {
    const body = await parseJsonBody(c, FilmAlertUpsertSchema);
    if (!body.ok) return body.response;
    await upsertFilmAlert(db, c.get("user")!.id, body.data);
    return c.json({ ok: true }, 201);
  });

  app.delete("/api/v1/notifications/alerts/:movieId", requireAuth, async (c) => {
    const movieId = Number(c.req.param("movieId"));
    if (!Number.isInteger(movieId) || movieId <= 0) {
      return jsonError(c, 400, "INVALID_MOVIE_ID", "Movie ID must be a positive integer");
    }
    await removeFilmAlert(db, c.get("user")!.id, movieId);
    return c.json({ ok: true });
  });

  app.notFound((c) => jsonError(c, 404, "NOT_FOUND", `No API route matches ${c.req.path}`));

  app.onError((err, c) => {
    console.error(`[movieverse-api] ${c.get("requestId")}:`, err);
    return jsonError(c, 500, "INTERNAL_ERROR", "An unexpected error occurred");
  });

  return app;
}
