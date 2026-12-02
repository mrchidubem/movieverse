import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createNodeSqlitePort } from "../src/db/node-sqlite.js";
import { parseEnv } from "../src/env.js";
import workerEntry from "../src/worker.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJson<T = Record<string, any>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

function makeTestApp(opts: { apiKey?: string; fetcher?: typeof fetch } = {}) {
  const db = createNodeSqlitePort(":memory:");
  const env = parseEnv({
    NODE_ENV: "test",
    PORT: "8788",
    APP_ORIGIN: "http://localhost:5173",
    SESSION_SECRET: "test-secret-key-at-least-32-bytes-long-9999",
    TMDB_API_KEY: opts.apiKey ?? "",
  });
  const app = createApp({ db, env, fetcher: opts.fetcher, secureCookies: false });
  return { app, db, env };
}

function extractSessionCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/mv_session=([^;]+)/);
  return match ? `mv_session=${match[1]}` : "";
}

describe("MovieVerse 3.0 — Principal Engineering & Security Suite", () => {
  it("1. Fail-fast environment validator rejects weak secrets in production", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        SESSION_SECRET: "short-secret",
      })
    ).toThrow(/at least 32 characters/);

    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        SESSION_SECRET: "dev-only-movieverse-session-secret-32chars!",
      })
    ).toThrow(/default development SESSION_SECRET/);
  });

  it("2. Serves /health, /openapi.json, CSP, X-Frame-Options, and X-Request-Id", async () => {
    const { app } = makeTestApp();
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("content-security-policy")).toContain("frame-src https://www.youtube-nocookie.com");
    expect(res.headers.get("x-request-id")).toBeTruthy();

    const body = await readJson(res);
    expect(body).toMatchObject({
      ok: true,
      service: "movieverse-api",
      version: "2.0.0",
    });

    const specRes = await app.request("/openapi.json");
    expect(specRes.status).toBe(200);
    const spec = await readJson(specRes);
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/api/v1/taste"]).toBeDefined();
  });

  it("3. Registers, authenticates with PBKDF2-SHA256, and truly revokes sessions on logout", async () => {
    const { app } = makeTestApp();

    const regRes = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Chidi Nwosu",
        email: "chidi@example.com",
        password: "StrongPassword!2026",
        region: "NG",
      }),
    });
    expect(regRes.status).toBe(201);
    const cookie = extractSessionCookie(regRes);
    expect(cookie).toContain("mv_session=");
    expect(regRes.headers.get("set-cookie")).toContain("HttpOnly");

    const regBody = await readJson(regRes);
    expect(regBody.user.email).toBe("chidi@example.com");
    expect(regBody.csrfToken).toHaveLength(48);

    // Duplicate registration rejected with 409
    const dupRes = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Chidi Nwosu",
        email: "chidi@example.com",
        password: "StrongPassword!2026",
      }),
    });
    expect(dupRes.status).toBe(409);

    // Wrong password rejected with 401
    const badLogin = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "chidi@example.com", password: "WrongPassword" }),
    });
    expect(badLogin.status).toBe(401);

    // Valid session accesses /me
    const meBefore = await app.request("/api/v1/auth/me", { headers: { Cookie: cookie } });
    expect((await readJson(meBefore)).user.email).toBe("chidi@example.com");

    // Logout revokes server-side session row — replaying stolen cookie fails!
    const outRes = await app.request("/api/v1/auth/logout", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "X-CSRF-Token": regBody.csrfToken,
      },
    });
    expect(outRes.status).toBe(200);

    const replayMe = await app.request("/api/v1/auth/me", { headers: { Cookie: cookie } });
    expect((await readJson(replayMe)).user).toBeNull();

    const replayProtected = await app.request("/api/v1/library/watchlist", {
      headers: { Cookie: cookie },
    });
    expect(replayProtected.status).toBe(401);
  });

  it("4. Enforces CSRF token validation on all authenticated state mutations", async () => {
    const { app } = makeTestApp();
    const demoRes = await app.request("/api/v1/auth/demo", { method: "POST" });
    const cookie = extractSessionCookie(demoRes);
    const { csrfToken } = await readJson(demoRes);

    // Mutation WITHOUT X-CSRF-Token -> 403 CSRF_INVALID
    const noCsrf = await app.request("/api/v1/auth/profile", {
      method: "PATCH",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Attacker" }),
    });
    expect(noCsrf.status).toBe(403);
    expect((await readJson(noCsrf)).error.code).toBe("CSRF_INVALID");

    // Mutation WITH valid X-CSRF-Token -> 200 OK
    const withCsrf = await app.request("/api/v1/auth/profile", {
      method: "PATCH",
      headers: {
        Cookie: cookie,
        "X-CSRF-Token": csrfToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Adaeze Verified" }),
    });
    expect(withCsrf.status).toBe(200);
    expect((await readJson(withCsrf)).user.name).toBe("Adaeze Verified");
  });

  it("5. Prevents cross-user IDOR across Lists, Diary entries, and Reviews", async () => {
    const { app } = makeTestApp();

    // User A creates a list, diary entry, and review
    const resA = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "User A", email: "a@example.com", password: "Password123!" }),
    });
    const cookieA = extractSessionCookie(resA);
    const csrfA = (await readJson(resA)).csrfToken;

    const listRes = await app.request("/api/v1/lists", {
      method: "POST",
      headers: { Cookie: cookieA, "X-CSRF-Token": csrfA, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "A's Canon", description: "Private ownership", isPublic: true, isRanked: true }),
    });
    const listA = await readJson(listRes);

    const diaryRes = await app.request("/api/v1/library/diary", {
      method: "POST",
      headers: { Cookie: cookieA, "X-CSRF-Token": csrfA, "Content-Type": "application/json" },
      body: JSON.stringify({
        movieId: 693134,
        title: "Dune: Part Two",
        watchedOn: "2026-11-20",
        ratingHalf: 9,
      }),
    });
    const diaryA = await readJson(diaryRes);

    // User B registers and tries to mutate/delete User A's resources
    const resB = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "User B", email: "b@example.com", password: "Password123!" }),
    });
    const cookieB = extractSessionCookie(resB);
    const csrfB = (await readJson(resB)).csrfToken;

    const hijackList = await app.request(`/api/v1/lists/${listA.id}/items`, {
      method: "POST",
      headers: { Cookie: cookieB, "X-CSRF-Token": csrfB, "Content-Type": "application/json" },
      body: JSON.stringify({ movieId: 496243, title: "Parasite" }),
    });
    expect(hijackList.status).toBe(403);

    const deleteList = await app.request(`/api/v1/lists/${listA.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieB, "X-CSRF-Token": csrfB },
    });
    expect(deleteList.status).toBe(403);

    const deleteDiary = await app.request(`/api/v1/library/diary/${diaryA.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieB, "X-CSRF-Token": csrfB },
    });
    expect(deleteDiary.status).toBe(404);
  });

  it("6. Enforces SQLite/D1 rate limiting on brute-force auth attempts", async () => {
    const { app } = makeTestApp();
    let lastStatus = 200;
    for (let i = 0; i < 21; i++) {
      const r = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.77",
        },
        body: JSON.stringify({ email: "nobody@example.com", password: "bad" }),
      });
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("7. Proxies TMDB without leaking secret key, caches in 2 tiers, and survives upstream outages", async () => {
    let upstreamCalls = 0;
    const secretKey = "super_secret_tmdb_v3_api_key_do_not_leak";
    const mockFetch: typeof fetch = async (input) => {
      upstreamCalls += 1;
      const url = String(input);
      expect(url).toContain(secretKey);
      return new Response(
        JSON.stringify({
          page: 1,
          total_pages: 1,
          total_results: 1,
          results: [
            {
              id: 693134,
              title: "Dune: Part Two",
              overview: "Arrakis.",
              poster_path: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
              backdrop_path: "/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
              release_date: "2024-02-27",
              vote_average: 8.3,
              vote_count: 6000,
              genre_ids: [878, 12],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const { app } = makeTestApp({ apiKey: secretKey, fetcher: mockFetch });
    const first = await app.request("/api/v1/catalog/discover?q=Dune");
    expect(first.status).toBe(200);
    const rawText = await first.text();
    expect(rawText).not.toContain(secretKey);
    expect(upstreamCalls).toBe(1);

    // Second identical request hits cache — 0 extra upstream calls!
    const second = await app.request("/api/v1/catalog/discover?q=Dune");
    expect(second.status).toBe(200);
    expect((await readJson(second)).source).toBe("l1");
    expect(upstreamCalls).toBe(1);

    // Upstream 503 outage falls back cleanly to Archival Seed
    const brokenApp = makeTestApp({
      apiKey: secretKey,
      fetcher: async () => new Response("Gateway Timeout", { status: 503 }),
    }).app;
    const fallbackHome = await brokenApp.request("/api/v1/catalog/home?region=NG");
    expect(fallbackHome.status).toBe(200);
    const homeJson = await readJson(fallbackHome);
    expect(homeJson.source).toBe("archival-seed");
    expect(homeJson.spotlight.length).toBeGreaterThan(0);
  });

  it("8. Seeds 1-click Demo Sandbox, computes Explainable Taste Vectors, auto-clears Watchlist on Diary log, and neutralizes CSV formula injection", async () => {
    const { app } = makeTestApp();
    const demoRes = await app.request("/api/v1/auth/demo", {
      method: "POST",
      headers: { "cf-ipcountry": "NG" },
    });
    expect(demoRes.status).toBe(201);
    const cookie = extractSessionCookie(demoRes);
    const { csrfToken } = await readJson(demoRes);

    // Taste engine returns scored unseen recommendations with human-readable reasons
    const tasteRes = await app.request("/api/v1/taste", { headers: { Cookie: cookie } });
    expect(tasteRes.status).toBe(200);
    const taste = await readJson(tasteRes);
    expect(taste.analytics.totalFilmsLogged).toBe(7);
    expect(taste.recommendations.length).toBeGreaterThan(3);
    expect(taste.recommendations[0].matchScore).toBeGreaterThanOrEqual(64);
    expect(taste.recommendations[0].reasons[0]).toBeTruthy();

    // Past Lives (666277) is in Demo Watchlist -> logging it in Diary removes it from Watchlist
    const wlBefore = await readJson(
      await app.request("/api/v1/library/watchlist", { headers: { Cookie: cookie } })
    );
    expect(wlBefore.items.some((i: { movieId: number }) => i.movieId === 666277)).toBe(true);

    const logRes = await app.request("/api/v1/library/diary", {
      method: "POST",
      headers: { Cookie: cookie, "X-CSRF-Token": csrfToken, "Content-Type": "application/json" },
      body: JSON.stringify({
        movieId: 666277,
        title: "Past Lives",
        releaseYear: 2023,
        watchedOn: "2026-11-30",
        ratingHalf: 10,
        notes: "=CMD|' /C calc'!A0 dangerous note",
      }),
    });
    expect(logRes.status).toBe(201);

    const wlAfter = await readJson(
      await app.request("/api/v1/library/watchlist", { headers: { Cookie: cookie } })
    );
    expect(wlAfter.items.some((i: { movieId: number }) => i.movieId === 666277)).toBe(false);

    // CSV export neutralizes leading '=' formula injection with leading apostrophe
    const csvRes = await app.request("/api/v1/library/diary/export.csv", {
      headers: { Cookie: cookie },
    });
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain("Watched Date,Name,Year,Director,Rating,Rewatch,Review");
    expect(csvText).toContain("'=CMD|' /C calc'!A0 dangerous note");
  });

  it("9. Boots cleanly through the Cloudflare Workers entry point (worker.ts)", async () => {
    const nodePort = createNodeSqlitePort(":memory:");
    const d1Shim = {
      prepare(sql: string) {
        let bound: (string | number | null)[] = [];
        return {
          bind(...args: (string | number | null)[]) {
            bound = args;
            return this;
          },
          async all() {
            return { results: await nodePort.all(sql, bound) };
          },
          async first() {
            return await nodePort.first(sql, bound);
          },
          async run() {
            const r = await nodePort.run(sql, bound);
            return { meta: { changes: r.changes } };
          },
          _sql: sql,
          _params: () => bound,
        };
      },
      async batch(stmts: { _sql: string; _params: () => (string | number | null)[] }[]) {
        await nodePort.batch(stmts.map((s) => ({ sql: s._sql, params: s._params() })));
        return [];
      },
    } as unknown as D1Database;

    const res = await workerEntry.fetch(new Request("https://movieverse.josephokafor.workers.dev/health"), {
      DB: d1Shim,
      ASSETS: { fetch: async () => new Response("SPA HTML", { headers: { "content-type": "text/html; charset=utf-8" } }) } as unknown as Fetcher,
      NODE_ENV: "production",
      SESSION_SECRET: "prod-worker-secret-key-at-least-32-chars-long!",
    });
    expect(res.status).toBe(200);
    const data = await readJson(res);
    expect(data.runtime).toBe("cloudflare-workers");

    const htmlRes = await workerEntry.fetch(new Request("https://movieverse.josephokafor.workers.dev/"), {
      DB: d1Shim,
      ASSETS: { fetch: async () => new Response("<!doctype html>", { headers: { "content-type": "text/html; charset=utf-8" } }) } as unknown as Fetcher,
      NODE_ENV: "production",
      SESSION_SECRET: "prod-worker-secret-key-at-least-32-chars-long!",
    });
    expect(htmlRes.headers.get("cache-control")).toBe("no-cache, must-revalidate");
  });

  it("10. Serves 6-Territory Streaming Radar and deterministic SHA-256 Ballot Seals", async () => {
    const { app } = makeTestApp();
    const radarRes = await app.request("/api/v1/catalog/radar?region=NG");
    expect(radarRes.status).toBe(200);
    const radar = await readJson(radarRes);
    expect(radar.rows.length).toBeGreaterThan(0);
    expect(radar.rows[0].matrix).toHaveLength(6);
    expect(radar.rows[0].matrix.map((m: { region: string }) => m.region)).toEqual([
      "NG",
      "US",
      "GB",
      "CA",
      "FR",
      "ZA",
    ]);

    const demoRes = await app.request("/api/v1/auth/demo", { method: "POST" });
    const cookie = extractSessionCookie(demoRes);
    const listsRes = await app.request("/api/v1/lists", { headers: { Cookie: cookie } });
    const { lists } = await readJson(listsRes);
    expect(lists.length).toBeGreaterThan(0);

    const detailRes = await app.request(`/api/v1/lists/${lists[0].slug}`, {
      headers: { Cookie: cookie },
    });
    expect(detailRes.status).toBe(200);
    const { list } = await readJson(detailRes);
    expect(list.sealHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("11. Serves Global Daily Drops across 25 countries and D1-backed Release Notifications & Film Alerts", async () => {
    const { app } = makeTestApp();

    // 1. Live Global Drops endpoint (supports any of 25 cinema markets + world languages)
    const dropsRes = await app.request("/api/v1/catalog/drops?region=KR&language=ko");
    expect(dropsRes.status).toBe(200);
    const drops = await readJson(dropsRes);
    expect(drops.region).toBe("KR");
    expect(Array.isArray(drops.justDropped)).toBe(true);
    expect(Array.isArray(drops.droppingSoon)).toBe(true);
    expect(drops.justDropped.length).toBeGreaterThan(0);

    // 2. Authenticated Notification Center + Settings + Per-Film Alerts
    const demoRes = await app.request("/api/v1/auth/demo", { method: "POST" });
    const cookie = extractSessionCookie(demoRes);
    const { csrfToken } = await readJson(demoRes);

    const feedRes = await app.request("/api/v1/notifications?region=NG", {
      headers: { Cookie: cookie },
    });
    expect(feedRes.status).toBe(200);
    const feed = await readJson(feedRes);
    expect(feed.prefs.notifyDailyDrops).toBe(true);
    expect(feed.items.length).toBeGreaterThan(0);
    expect(feed.unreadCount).toBeGreaterThan(0);

    // CSRF is enforced on alert subscriptions
    const alertBody = JSON.stringify({
      movieId: 1013865,
      title: "Mami Wata",
      posterPath: null,
      releaseDate: "2023-09-08",
      targetRegion: "ng",
    });
    const noCsrfAlert = await app.request("/api/v1/notifications/alerts", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: alertBody,
    });
    expect(noCsrfAlert.status).toBe(403);

    // Subscribe to a per-film release alert
    const alertRes = await app.request("/api/v1/notifications/alerts", {
      method: "POST",
      headers: { Cookie: cookie, "X-CSRF-Token": csrfToken, "Content-Type": "application/json" },
      body: alertBody,
    });
    expect(alertRes.status).toBe(201);

    // Next feed sync materialises the triggered alert (release date has passed)
    const feedWithAlert = await readJson(
      await app.request("/api/v1/notifications?region=NG", { headers: { Cookie: cookie } })
    );
    expect(feedWithAlert.alerts.some((a: { movieId: number; targetRegion: string }) => a.movieId === 1013865 && a.targetRegion === "NG")).toBe(true);
    expect(feedWithAlert.items.some((i: { kind: string; movieId: number }) => i.kind === "alert_triggered" && i.movieId === 1013865)).toBe(true);

    // Update notification settings
    const prefsRes = await app.request("/api/v1/notifications/prefs", {
      method: "PATCH",
      headers: { Cookie: cookie, "X-CSRF-Token": csrfToken, "Content-Type": "application/json" },
      body: JSON.stringify({
        browserPushEnabled: true,
        preferredLanguages: ["ja", "ko"],
        trackedRegions: ["jp", "kr", "ng"],
      }),
    });
    expect(prefsRes.status).toBe(200);
    const updated = await readJson(prefsRes);
    expect(updated.prefs.browserPushEnabled).toBe(true);
    expect(updated.prefs.notifyDailyDrops).toBe(true);
    expect(updated.prefs.preferredLanguages).toEqual(["ja", "ko"]);
    expect(updated.prefs.trackedRegions).toEqual(["JP", "KR", "NG"]);

    // Unsubscribing removes the alert
    const delRes = await app.request("/api/v1/notifications/alerts/1013865", {
      method: "DELETE",
      headers: { Cookie: cookie, "X-CSRF-Token": csrfToken },
    });
    expect(delRes.status).toBe(200);

    // Mark all notifications read -> unreadCount drops to 0
    const readAllRes = await app.request("/api/v1/notifications/read-all", {
      method: "POST",
      headers: {
        Cookie: cookie,
        "X-CSRF-Token": csrfToken,
      },
    });
    expect(readAllRes.status).toBe(200);

    const feedAfterRead = await readJson(
      await app.request("/api/v1/notifications?region=NG", { headers: { Cookie: cookie } })
    );
    expect(feedAfterRead.unreadCount).toBe(0);
  });

  it("12. Widens the release window adaptively for low-volume cinema languages (e.g. Yoruba)", async () => {
    const calls: string[] = [];
    const raw = (id: number, title: string, date: string) => ({
      id,
      title,
      overview: "",
      poster_path: `/p${id}.jpg`,
      backdrop_path: null,
      release_date: date,
      vote_average: 0,
      vote_count: 0,
      genre_ids: [18],
      original_language: "yo",
    });
    const mockFetch: typeof fetch = async (input) => {
      const url = new URL(String(input));
      calls.push(url.searchParams.get("sort_by") || "");
      const sort = url.searchParams.get("sort_by");
      const results =
        sort === "primary_release_date.desc"
          ? [raw(9001, "Recent Yoruba Feature", "2026-09-14")]
          : sort === "primary_release_date.asc"
            ? [raw(9002, "Upcoming Yoruba Epic", "2027-02-01")]
            : [];
      return new Response(JSON.stringify({ page: 1, total_pages: 1, total_results: results.length, results }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    const { app } = makeTestApp({ apiKey: "test_tmdb_v3_key_0123456789", fetcher: mockFetch });
    const res = await app.request("/api/v1/catalog/drops?region=NG&language=yo");
    expect(res.status).toBe(200);
    const body = await readJson(res);
    expect(body.language).toBe("yo");
    expect(body.justDropped.map((m: { id: number }) => m.id)).toEqual([9001]);
    expect(body.droppingSoon.map((m: { id: number }) => m.id)).toEqual([9002]);
    expect(calls).toContain("primary_release_date.desc");
    expect(calls).toContain("primary_release_date.asc");
  });
});
