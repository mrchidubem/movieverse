import type {
  FilmAlertItem,
  FilmAlertUpsertInput,
  MovieSummary,
  NotificationItem,
  NotificationPrefs,
  NotificationPrefsUpdate,
} from "@movieverse/shared";
import { randomHex } from "../security/crypto.js";
import type { DatabasePort } from "../db/port.js";

function parseStringArray(raw: string | null | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

export async function getOrCreatePrefs(
  db: DatabasePort,
  userId: string,
  defaultRegion = "NG"
): Promise<NotificationPrefs> {
  const row = await db.first<{
    notify_watchlist_drops: number;
    notify_daily_drops: number;
    notify_streaming_arrivals: number;
    browser_push_enabled: number;
    preferred_languages: string;
    tracked_regions: string;
  }>(`SELECT * FROM notification_prefs WHERE user_id = ?`, [userId]);

  if (row) {
    return {
      notifyWatchlistDrops: Boolean(row.notify_watchlist_drops),
      notifyDailyDrops: Boolean(row.notify_daily_drops),
      notifyStreamingArrivals: Boolean(row.notify_streaming_arrivals),
      browserPushEnabled: Boolean(row.browser_push_enabled),
      preferredLanguages: parseStringArray(row.preferred_languages, ["en"]),
      trackedRegions: parseStringArray(row.tracked_regions, [defaultRegion, "US", "GB"]),
    };
  }

  const nowIso = new Date().toISOString();
  const initialRegions = Array.from(new Set([defaultRegion, "NG", "US", "GB"])).slice(0, 4);
  await db.run(
    `INSERT INTO notification_prefs
     (user_id, notify_watchlist_drops, notify_daily_drops, notify_streaming_arrivals, browser_push_enabled, preferred_languages, tracked_regions, updated_at)
     VALUES (?, 1, 1, 1, 0, ?, ?, ?)
     ON CONFLICT(user_id) DO NOTHING`,
    [userId, JSON.stringify(["en"]), JSON.stringify(initialRegions), nowIso]
  );

  return {
    notifyWatchlistDrops: true,
    notifyDailyDrops: true,
    notifyStreamingArrivals: true,
    browserPushEnabled: false,
    preferredLanguages: ["en"],
    trackedRegions: initialRegions,
  };
}

export async function updateNotificationPrefs(
  db: DatabasePort,
  userId: string,
  patch: NotificationPrefsUpdate,
  defaultRegion = "NG"
): Promise<NotificationPrefs> {
  const cur = await getOrCreatePrefs(db, userId, defaultRegion);
  const next: NotificationPrefs = {
    notifyWatchlistDrops: patch.notifyWatchlistDrops ?? cur.notifyWatchlistDrops,
    notifyDailyDrops: patch.notifyDailyDrops ?? cur.notifyDailyDrops,
    notifyStreamingArrivals: patch.notifyStreamingArrivals ?? cur.notifyStreamingArrivals,
    browserPushEnabled: patch.browserPushEnabled ?? cur.browserPushEnabled,
    preferredLanguages: patch.preferredLanguages ?? cur.preferredLanguages,
    trackedRegions: patch.trackedRegions ?? cur.trackedRegions,
  };

  await db.run(
    `UPDATE notification_prefs
     SET notify_watchlist_drops = ?,
         notify_daily_drops = ?,
         notify_streaming_arrivals = ?,
         browser_push_enabled = ?,
         preferred_languages = ?,
         tracked_regions = ?,
         updated_at = ?
     WHERE user_id = ?`,
    [
      next.notifyWatchlistDrops ? 1 : 0,
      next.notifyDailyDrops ? 1 : 0,
      next.notifyStreamingArrivals ? 1 : 0,
      next.browserPushEnabled ? 1 : 0,
      JSON.stringify(next.preferredLanguages),
      JSON.stringify(next.trackedRegions),
      new Date().toISOString(),
      userId,
    ]
  );

  return next;
}

export async function listFilmAlerts(db: DatabasePort, userId: string): Promise<FilmAlertItem[]> {
  const rows = await db.all<{
    movie_id: number;
    title: string;
    poster_path: string | null;
    release_date: string | null;
    target_region: string;
    channel: "any" | "streaming" | "theatrical";
    created_at: string;
  }>(`SELECT * FROM film_alerts WHERE user_id = ? ORDER BY created_at DESC`, [userId]);

  return rows.map((r) => ({
    movieId: r.movie_id,
    title: r.title,
    posterPath: r.poster_path,
    releaseDate: r.release_date,
    targetRegion: r.target_region,
    channel: r.channel,
    createdAt: r.created_at,
  }));
}

export async function upsertFilmAlert(
  db: DatabasePort,
  userId: string,
  input: FilmAlertUpsertInput
): Promise<void> {
  const nowIso = new Date().toISOString();
  await db.run(
    `INSERT INTO film_alerts (user_id, movie_id, title, poster_path, release_date, target_region, channel, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, movie_id) DO UPDATE SET
       target_region = excluded.target_region,
       channel = excluded.channel`,
    [
      userId,
      input.movieId,
      input.title,
      input.posterPath,
      input.releaseDate,
      input.targetRegion,
      input.channel,
      nowIso,
    ]
  );
}

export async function removeFilmAlert(
  db: DatabasePort,
  userId: string,
  movieId: number
): Promise<void> {
  await db.run(`DELETE FROM film_alerts WHERE user_id = ? AND movie_id = ?`, [userId, movieId]);
}

/**
 * Reconciles live global drops, Watchlist releases, and per-film alerts into the user's
 * deduplicated notification inbox according to their saved settings.
 */
export async function syncAndListNotifications(
  db: DatabasePort,
  userId: string,
  region: string,
  justDropped: MovieSummary[]
): Promise<{
  prefs: NotificationPrefs;
  alerts: FilmAlertItem[];
  items: NotificationItem[];
  unreadCount: number;
}> {
  const prefs = await getOrCreatePrefs(db, userId, region);
  const alerts = await listFilmAlerts(db, userId);
  const todayIso = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const inserts: { sql: string; params: (string | number | null)[] }[] = [];

  // 1. Daily / Recent Global Drops matching user preferences
  if (prefs.notifyDailyDrops && justDropped.length > 0) {
    for (const m of justDropped.slice(0, 3)) {
      inserts.push({
        sql: `INSERT INTO notifications
              (id, user_id, dedupe_key, movie_id, kind, title, body, poster_path, region, is_read, created_at)
              VALUES (?, ?, ?, ?, 'dropped_today', ?, ?, ?, ?, 0, ?)
              ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
        params: [
          `ntf_${randomHex(8)}`,
          userId,
          `drop_${m.id}_${todayIso.slice(0, 7)}`,
          m.id,
          `New release: ${m.title}`,
          m.releaseDate === todayIso
            ? `Dropped today (${m.releaseDate}) — check streaming & cinema options in ${region}.`
            : `Recently released (${m.releaseDate || "Now out"}) — see how to watch in ${region}.`,
          m.posterPath,
          region,
          nowIso,
        ],
      });
    }
  }

  // 2. Watchlist titles that have reached their release date
  if (prefs.notifyWatchlistDrops) {
    const wlRows = await db.all<{
      movie_id: number;
      title: string;
      poster_path: string | null;
      release_date: string | null;
    }>(`SELECT movie_id, title, poster_path, release_date FROM watchlist_items WHERE user_id = ? LIMIT 12`, [
      userId,
    ]);
    for (const w of wlRows.slice(0, 2)) {
      if (!w.release_date || w.release_date <= todayIso) {
        inserts.push({
          sql: `INSERT INTO notifications
                (id, user_id, dedupe_key, movie_id, kind, title, body, poster_path, region, is_read, created_at)
                VALUES (?, ?, ?, ?, 'watchlist_release', ?, ?, ?, ?, 0, ?)
                ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
          params: [
            `ntf_${randomHex(8)}`,
            userId,
            `wl_rel_${w.movie_id}`,
            w.movie_id,
            `On your Watchlist: ${w.title}`,
            `Now available to check across ${region} streaming & rental platforms.`,
            w.poster_path,
            region,
            nowIso,
          ],
        });
      }
    }
  }

  // 3. Per-film explicit Release Alerts that have dropped
  for (const a of alerts) {
    if (a.releaseDate && a.releaseDate <= todayIso) {
      inserts.push({
        sql: `INSERT INTO notifications
              (id, user_id, dedupe_key, movie_id, kind, title, body, poster_path, region, is_read, created_at)
              VALUES (?, ?, ?, ?, 'alert_triggered', ?, ?, ?, ?, 0, ?)
              ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
        params: [
          `ntf_${randomHex(8)}`,
          userId,
          `alert_hit_${a.movieId}_${a.targetRegion}`,
          a.movieId,
          `${a.title} has released`,
          `Your release alert for ${a.targetRegion} is ready — view where to watch now.`,
          a.posterPath,
          a.targetRegion,
          nowIso,
        ],
      });
    }
  }

  if (inserts.length > 0) {
    await db.batch(inserts);
  }

  const rows = await db.all<{
    id: string;
    movie_id: number;
    kind: NotificationItem["kind"];
    title: string;
    body: string;
    poster_path: string | null;
    region: string;
    is_read: number;
    created_at: string;
  }>(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`, [userId]);

  const items: NotificationItem[] = rows.map((r) => ({
    id: r.id,
    movieId: r.movie_id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    posterPath: r.poster_path,
    region: r.region,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  }));

  return {
    prefs,
    alerts,
    items,
    unreadCount: items.filter((i) => !i.isRead).length,
  };
}

export async function markAllNotificationsRead(db: DatabasePort, userId: string): Promise<void> {
  await db.run(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, [userId]);
}

export async function markNotificationRead(
  db: DatabasePort,
  userId: string,
  id: string
): Promise<void> {
  await db.run(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`, [id, userId]);
}
