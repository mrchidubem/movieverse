import type {
  DiaryCreateInput,
  FavoriteUpsertInput,
  ListAddItemInput,
  ListCreateInput,
  ReviewUpsertInput,
  WatchlistUpsertInput,
} from "@movieverse/shared";
import type { DatabasePort } from "../db/port.js";
import { randomHex, sha256Hex } from "../security/crypto.js";

function parseJsonArr(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

/** Neutralizes RFC 4180 CSV spreadsheet formula injection (`=`, `+`, `-`, `@`) */
function csvCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return "";
  let s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function getLibraryStatusIds(db: DatabasePort, userId: string) {
  const [wl, fav, dry] = await Promise.all([
    db.all<{ movie_id: number }>(`SELECT movie_id FROM watchlist_items WHERE user_id = ?`, [userId]),
    db.all<{ movie_id: number }>(`SELECT movie_id FROM favorites WHERE user_id = ?`, [userId]),
    db.all<{ movie_id: number; rating_half: number | null }>(
      `SELECT movie_id, MAX(rating_half) AS rating_half FROM diary_entries WHERE user_id = ? GROUP BY movie_id`,
      [userId]
    ),
  ]);
  return {
    watchlistIds: wl.map((r) => r.movie_id),
    favoriteIds: fav.map((r) => r.movie_id),
    diaryRatings: Object.fromEntries(dry.map((r) => [r.movie_id, r.rating_half])),
  };
}

export async function listWatchlist(db: DatabasePort, userId: string) {
  const rows = await db.all<{
    movie_id: number;
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date: string | null;
    vote_average: number;
    genre_ids: string;
    director: string;
    note: string;
    priority: string;
    created_at: string;
  }>(`SELECT * FROM watchlist_items WHERE user_id = ? ORDER BY CASE WHEN priority = 'high' THEN 0 ELSE 1 END, created_at DESC`, [
    userId,
  ]);
  return rows.map((r) => ({
    movieId: r.movie_id,
    title: r.title,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    releaseDate: r.release_date,
    voteAverage: r.vote_average,
    genreIds: parseJsonArr(r.genre_ids),
    director: r.director,
    note: r.note,
    priority: r.priority as "high" | "normal",
    createdAt: r.created_at,
  }));
}

export async function upsertWatchlistItem(
  db: DatabasePort,
  userId: string,
  input: WatchlistUpsertInput
) {
  const nowIso = new Date().toISOString();
  await db.run(
    `INSERT INTO watchlist_items (user_id, movie_id, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, note, priority, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, movie_id) DO UPDATE SET
       note = excluded.note,
       priority = excluded.priority`,
    [
      userId,
      input.movieId,
      input.title,
      input.posterPath,
      input.backdropPath,
      input.releaseDate,
      input.voteAverage,
      JSON.stringify(input.genreIds),
      input.director,
      input.note,
      input.priority,
      nowIso,
    ]
  );
}

export async function removeWatchlistItem(db: DatabasePort, userId: string, movieId: number) {
  return db.run(`DELETE FROM watchlist_items WHERE user_id = ? AND movie_id = ?`, [userId, movieId]);
}

export async function listFavorites(db: DatabasePort, userId: string) {
  const rows = await db.all<{
    movie_id: number;
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date: string | null;
    vote_average: number;
    genre_ids: string;
    director: string;
    created_at: string;
  }>(`SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC`, [userId]);
  return rows.map((r) => ({
    movieId: r.movie_id,
    title: r.title,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    releaseDate: r.release_date,
    voteAverage: r.vote_average,
    genreIds: parseJsonArr(r.genre_ids),
    director: r.director,
    createdAt: r.created_at,
  }));
}

export async function upsertFavorite(db: DatabasePort, userId: string, input: FavoriteUpsertInput) {
  const nowIso = new Date().toISOString();
  await db.run(
    `INSERT INTO favorites (user_id, movie_id, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, movie_id) DO NOTHING`,
    [
      userId,
      input.movieId,
      input.title,
      input.posterPath,
      input.backdropPath,
      input.releaseDate,
      input.voteAverage,
      JSON.stringify(input.genreIds),
      input.director,
      nowIso,
    ]
  );
}

export async function removeFavorite(db: DatabasePort, userId: string, movieId: number) {
  return db.run(`DELETE FROM favorites WHERE user_id = ? AND movie_id = ?`, [userId, movieId]);
}

export async function listDiary(db: DatabasePort, userId: string) {
  const rows = await db.all<{
    id: string;
    movie_id: number;
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_year: number | null;
    runtime_mins: number | null;
    genre_ids: string;
    director: string;
    watched_on: string;
    rating_half: number | null;
    rewatch: number;
    liked: number;
    notes: string;
    contains_spoilers: number;
    created_at: string;
  }>(`SELECT * FROM diary_entries WHERE user_id = ? ORDER BY watched_on DESC, created_at DESC`, [
    userId,
  ]);

  return rows.map((r) => ({
    id: r.id,
    movieId: r.movie_id,
    title: r.title,
    posterPath: r.poster_path,
    backdropPath: r.backdrop_path,
    releaseYear: r.release_year,
    runtimeMins: r.runtime_mins,
    genreIds: parseJsonArr(r.genre_ids),
    director: r.director,
    watchedOn: r.watched_on,
    ratingHalf: r.rating_half,
    rewatch: Boolean(r.rewatch),
    liked: Boolean(r.liked),
    notes: r.notes,
    containsSpoilers: Boolean(r.contains_spoilers),
    createdAt: r.created_at,
  }));
}

export async function logDiaryEntry(db: DatabasePort, userId: string, input: DiaryCreateInput) {
  const id = `dry_${randomHex(9)}`;
  const nowIso = new Date().toISOString();

  await db.batch([
    {
      sql: `INSERT INTO diary_entries
            (id, user_id, movie_id, title, poster_path, backdrop_path, release_year, runtime_mins, genre_ids, director, watched_on, rating_half, rewatch, liked, notes, contains_spoilers, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, movie_id, watched_on) DO UPDATE SET
              rating_half = excluded.rating_half,
              rewatch = excluded.rewatch,
              liked = excluded.liked,
              notes = excluded.notes,
              contains_spoilers = excluded.contains_spoilers`,
      params: [
        id,
        userId,
        input.movieId,
        input.title,
        input.posterPath,
        input.backdropPath,
        input.releaseYear,
        input.runtimeMins,
        JSON.stringify(input.genreIds),
        input.director,
        input.watchedOn,
        input.ratingHalf,
        input.rewatch ? 1 : 0,
        input.liked ? 1 : 0,
        input.notes,
        input.containsSpoilers ? 1 : 0,
        nowIso,
      ],
    },
    // Automatically clear film from watchlist once watched!
    {
      sql: `DELETE FROM watchlist_items WHERE user_id = ? AND movie_id = ?`,
      params: [userId, input.movieId],
    },
  ]);

  return id;
}

export async function deleteDiaryEntry(db: DatabasePort, userId: string, entryId: string) {
  return db.run(`DELETE FROM diary_entries WHERE id = ? AND user_id = ?`, [entryId, userId]);
}

/** Letterboxd-compatible CSV export (`Watched Date,Name,Year,Director,Rating,Rewatch,Review`) */
export async function exportDiaryCsv(db: DatabasePort, userId: string): Promise<string> {
  const entries = await listDiary(db, userId);
  const header = "Watched Date,Name,Year,Director,Rating,Rewatch,Review";
  const lines = entries.map((e) =>
    [
      csvCell(e.watchedOn),
      csvCell(e.title),
      csvCell(e.releaseYear ?? ""),
      csvCell(e.director),
      csvCell(e.ratingHalf ? (e.ratingHalf / 2).toFixed(1) : ""),
      csvCell(e.rewatch ? "Yes" : "No"),
      csvCell(e.notes),
    ].join(",")
  );
  return [header, ...lines].join("\n") + "\n";
}

/* ============================================================================
 * Reviews (Public Read, Strictly Ownership-Scoped Write/Delete)
 * ============================================================================ */
export async function listMovieReviews(db: DatabasePort, movieId: number) {
  const rows = await db.all<{
    id: string;
    user_id: string;
    author_name: string;
    author_handle: string;
    movie_id: number;
    movie_title: string;
    poster_path: string | null;
    rating_half: number;
    headline: string;
    body: string;
    contains_spoilers: number;
    helpful_count: number;
    created_at: string;
  }>(
    `SELECT r.*, u.name AS author_name, u.handle AS author_handle
       FROM reviews r
       JOIN users u ON u.id = r.user_id
      WHERE r.movie_id = ?
      ORDER BY r.helpful_count DESC, r.created_at DESC
      LIMIT 40`,
    [movieId]
  );

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    authorName: r.author_name,
    authorHandle: r.author_handle,
    movieId: r.movie_id,
    movieTitle: r.movie_title,
    posterPath: r.poster_path,
    ratingHalf: r.rating_half,
    headline: r.headline,
    body: r.body,
    containsSpoilers: Boolean(r.contains_spoilers),
    helpfulCount: r.helpful_count,
    createdAt: r.created_at,
  }));
}

export async function upsertReview(db: DatabasePort, userId: string, input: ReviewUpsertInput) {
  const id = `rev_${randomHex(9)}`;
  const nowIso = new Date().toISOString();
  await db.run(
    `INSERT INTO reviews (id, user_id, movie_id, movie_title, poster_path, rating_half, headline, body, contains_spoilers, helpful_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
     ON CONFLICT(user_id, movie_id) DO UPDATE SET
       rating_half = excluded.rating_half,
       headline = excluded.headline,
       body = excluded.body,
       contains_spoilers = excluded.contains_spoilers,
       updated_at = excluded.updated_at`,
    [
      id,
      userId,
      input.movieId,
      input.movieTitle,
      input.posterPath,
      input.ratingHalf,
      input.headline,
      input.body,
      input.containsSpoilers ? 1 : 0,
      nowIso,
      nowIso,
    ]
  );
}

export async function deleteOwnReview(db: DatabasePort, userId: string, reviewId: string) {
  return db.run(`DELETE FROM reviews WHERE id = ? AND user_id = ?`, [reviewId, userId]);
}

/* ============================================================================
 * Curated & Personal Ranked Film Lists
 * ============================================================================ */
export async function listUserAndPublicLists(db: DatabasePort, userId: string | null) {
  const rows = await db.all<{
    id: string;
    user_id: string;
    owner_name: string;
    slug: string;
    title: string;
    description: string;
    is_public: number;
    is_ranked: number;
    cover_backdrop: string | null;
    updated_at: string;
    item_count: number;
  }>(
    `SELECT l.*, u.name AS owner_name,
            (SELECT COUNT(*) FROM list_items li WHERE li.list_id = l.id) AS item_count
       FROM lists l
       JOIN users u ON u.id = l.user_id
      WHERE l.is_public = 1 OR l.user_id = ?
      ORDER BY CASE WHEN l.user_id = ? THEN 0 ELSE 1 END, l.updated_at DESC
      LIMIT 30`,
    [userId ?? "", userId ?? ""]
  );

  const out = [];
  for (const l of rows) {
    const previews = await db.all<{ movie_id: number; title: string; poster_path: string | null }>(
      `SELECT movie_id, title, poster_path FROM list_items WHERE list_id = ? ORDER BY position ASC LIMIT 4`,
      [l.id]
    );
    out.push({
      id: l.id,
      userId: l.user_id,
      ownerName: l.owner_name,
      slug: l.slug,
      title: l.title,
      description: l.description,
      isPublic: Boolean(l.is_public),
      isRanked: Boolean(l.is_ranked),
      coverBackdrop: l.cover_backdrop,
      updatedAt: l.updated_at,
      itemCount: Number(l.item_count || 0),
      previews: previews.map((p) => ({
        movieId: p.movie_id,
        title: p.title,
        posterPath: p.poster_path,
      })),
    });
  }
  return out;
}

export async function getListDetail(db: DatabasePort, slug: string, viewerUserId: string | null) {
  const list = await db.first<{
    id: string;
    user_id: string;
    owner_name: string;
    owner_handle: string;
    slug: string;
    title: string;
    description: string;
    is_public: number;
    is_ranked: number;
    cover_backdrop: string | null;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT l.*, u.name AS owner_name, u.handle AS owner_handle
       FROM lists l JOIN users u ON u.id = l.user_id
      WHERE l.slug = ?`,
    [slug]
  );

  if (!list) return null;
  if (!list.is_public && list.user_id !== viewerUserId) return null;

  const items = await db.all<{
    movie_id: number;
    position: number;
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date: string | null;
    vote_average: number;
    genre_ids: string;
    director: string;
    curator_note: string;
    added_at: string;
  }>(`SELECT * FROM list_items WHERE list_id = ? ORDER BY position ASC`, [list.id]);

  const mappedItems = items.map((i) => ({
    movieId: i.movie_id,
    position: i.position,
    title: i.title,
    posterPath: i.poster_path,
    backdropPath: i.backdrop_path,
    releaseDate: i.release_date,
    voteAverage: i.vote_average,
    genreIds: parseJsonArr(i.genre_ids),
    director: i.director,
    curatorNote: i.curator_note,
    addedAt: i.added_at,
  }));

  const canonicalPayload = JSON.stringify({
    slug: list.slug,
    isRanked: Boolean(list.is_ranked),
    entries: mappedItems.map((x) => [x.position, x.movieId, x.title]),
  });
  const sealHash = await sha256Hex(canonicalPayload);

  return {
    id: list.id,
    userId: list.user_id,
    ownerName: list.owner_name,
    ownerHandle: list.owner_handle,
    slug: list.slug,
    title: list.title,
    description: list.description,
    isPublic: Boolean(list.is_public),
    isRanked: Boolean(list.is_ranked),
    coverBackdrop: list.cover_backdrop,
    isOwner: list.user_id === viewerUserId,
    createdAt: list.created_at,
    updatedAt: list.updated_at,
    sealHash,
    items: mappedItems,
  };
}

export async function createFilmList(db: DatabasePort, userId: string, input: ListCreateInput) {
  const id = `lst_${randomHex(8)}`;
  const slugBase = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 42);
  const slug = `${slugBase || "film-list"}-${randomHex(3)}`;
  const nowIso = new Date().toISOString();

  await db.run(
    `INSERT INTO lists (id, user_id, slug, title, description, is_public, is_ranked, cover_backdrop, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    [id, userId, slug, input.title, input.description, input.isPublic ? 1 : 0, input.isRanked ? 1 : 0, nowIso, nowIso]
  );

  return { id, slug };
}

export async function addMovieToOwnList(
  db: DatabasePort,
  userId: string,
  listId: string,
  input: ListAddItemInput
): Promise<"ok" | "not_found" | "forbidden"> {
  const list = await db.first<{ id: string; user_id: string; cover_backdrop: string | null }>(
    `SELECT id, user_id, cover_backdrop FROM lists WHERE id = ?`,
    [listId]
  );
  if (!list) return "not_found";
  if (list.user_id !== userId) return "forbidden";

  const maxRow = await db.first<{ mx: number | null }>(
    `SELECT MAX(position) AS mx FROM list_items WHERE list_id = ?`,
    [listId]
  );
  const nextPos = (maxRow?.mx ?? 0) + 1;
  const nowIso = new Date().toISOString();

  await db.batch([
    {
      sql: `INSERT INTO list_items (list_id, movie_id, position, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, curator_note, added_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(list_id, movie_id) DO UPDATE SET curator_note = excluded.curator_note`,
      params: [
        listId,
        input.movieId,
        nextPos,
        input.title,
        input.posterPath,
        input.backdropPath,
        input.releaseDate,
        input.voteAverage,
        JSON.stringify(input.genreIds),
        input.director,
        input.curatorNote,
        nowIso,
      ],
    },
    {
      sql: `UPDATE lists SET cover_backdrop = COALESCE(cover_backdrop, ?), updated_at = ? WHERE id = ?`,
      params: [input.backdropPath, nowIso, listId],
    },
  ]);

  return "ok";
}

export async function removeMovieFromOwnList(
  db: DatabasePort,
  userId: string,
  listId: string,
  movieId: number
): Promise<"ok" | "not_found" | "forbidden"> {
  const list = await db.first<{ user_id: string }>(`SELECT user_id FROM lists WHERE id = ?`, [listId]);
  if (!list) return "not_found";
  if (list.user_id !== userId) return "forbidden";

  await db.run(`DELETE FROM list_items WHERE list_id = ? AND movie_id = ?`, [listId, movieId]);
  return "ok";
}

export async function deleteOwnList(
  db: DatabasePort,
  userId: string,
  listId: string
): Promise<"ok" | "not_found" | "forbidden"> {
  const list = await db.first<{ user_id: string }>(`SELECT user_id FROM lists WHERE id = ?`, [listId]);
  if (!list) return "not_found";
  if (list.user_id !== userId) return "forbidden";

  await db.run(`DELETE FROM lists WHERE id = ? AND user_id = ?`, [listId, userId]);
  return "ok";
}
