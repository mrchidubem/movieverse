import type {
  AuthLoginInput,
  AuthRegisterInput,
  ProfileUpdateInput,
  UserPublic,
} from "@movieverse/shared";
import { ARCHIVAL_FILMS } from "../catalog/archival-seed.js";
import type { DatabasePort } from "../db/port.js";
import type { AppEnv } from "../env.js";
import { hashPassword, randomHex, sha256Hex, verifyPassword } from "../security/crypto.js";

const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function slugifyHandle(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 16);
  return `${base || "cinephile"}${randomHex(2)}`;
}

export async function createSession(
  db: DatabasePort,
  env: AppEnv,
  userId: string,
  userAgent: string,
  ip: string
): Promise<{ rawToken: string; csrfToken: string; maxAgeSeconds: number }> {
  const rawToken = randomHex(32);
  const csrfToken = randomHex(24);
  const tokenHash = await sha256Hex(`${env.SESSION_SECRET}:${rawToken}`);
  const ipHash = (await sha256Hex(`${env.SESSION_SECRET}:ip:${ip}`)).slice(0, 24);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  await db.batch([
    { sql: `DELETE FROM sessions WHERE expires_at <= ?`, params: [now] },
    {
      sql: `INSERT INTO sessions (id, user_id, token_hash, csrf_token, user_agent, ip_hash, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        `ses_${randomHex(10)}`,
        userId,
        tokenHash,
        csrfToken,
        userAgent.slice(0, 180),
        ipHash,
        expiresAt,
        now,
      ],
    },
  ]);

  return { rawToken, csrfToken, maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000) };
}

export async function registerUserAccount(
  db: DatabasePort,
  input: AuthRegisterInput
): Promise<{ ok: true; user: UserPublic } | { ok: false; code: string; message: string }> {
  const existing = await db.first<{ id: string }>(`SELECT id FROM users WHERE email = ?`, [
    input.email,
  ]);
  if (existing) {
    return { ok: false, code: "EMAIL_TAKEN", message: "An account with this email already exists" };
  }

  const id = `usr_${randomHex(10)}`;
  const handle = slugifyHandle(input.name);
  const passwordHash = await hashPassword(input.password);
  const nowIso = new Date().toISOString();
  const defaultGenres = [18, 878, 53];

  await db.run(
    `INSERT INTO users (id, email, name, handle, bio, region, favorite_genres, password_hash, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.email,
      input.name,
      handle,
      "",
      input.region || "NG",
      JSON.stringify(defaultGenres),
      passwordHash,
      nowIso,
      nowIso,
    ]
  );

  return {
    ok: true,
    user: {
      id,
      email: input.email,
      name: input.name,
      handle,
      bio: "",
      region: input.region || "NG",
      favoriteGenres: defaultGenres,
      isDemo: false,
      createdAt: nowIso,
    },
  };
}

export async function authenticateUser(
  db: DatabasePort,
  input: AuthLoginInput
): Promise<{ ok: true; user: UserPublic } | { ok: false; code: string; message: string }> {
  const row = await db.first<{
    id: string;
    email: string;
    name: string;
    handle: string;
    bio: string;
    region: string;
    favorite_genres: string;
    password_hash: string;
    is_demo: number;
    created_at: string;
  }>(
    `SELECT id, email, name, handle, bio, region, favorite_genres, password_hash, is_demo, created_at
       FROM users WHERE email = ?`,
    [input.email]
  );

  if (!row) {
    // Perform dummy hash derivation to equalize timing against user enumeration
    await hashPassword("timing-equalizer-dummy-pass");
    return { ok: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password" };
  }

  const valid = await verifyPassword(input.password, row.password_hash);
  if (!valid) {
    return { ok: false, code: "INVALID_CREDENTIALS", message: "Invalid email or password" };
  }

  let favs: number[] = [];
  try {
    favs = JSON.parse(row.favorite_genres);
  } catch {
    favs = [];
  }

  return {
    ok: true,
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      handle: row.handle,
      bio: row.bio,
      region: row.region,
      favoriteGenres: favs,
      isDemo: Boolean(row.is_demo),
      createdAt: row.created_at,
    },
  };
}

/** Strictly scoped to authenticated userId — eliminates IDOR by construction */
export async function updateOwnProfile(
  db: DatabasePort,
  userId: string,
  patch: ProfileUpdateInput
): Promise<UserPublic | null> {
  const cur = await db.first<{
    id: string;
    email: string;
    name: string;
    handle: string;
    bio: string;
    region: string;
    favorite_genres: string;
    is_demo: number;
    created_at: string;
  }>(`SELECT * FROM users WHERE id = ?`, [userId]);

  if (!cur) return null;

  const nextName = patch.name ?? cur.name;
  const nextBio = patch.bio ?? cur.bio;
  const nextRegion = patch.region ?? cur.region;
  const nextGenres =
    patch.favoriteGenres ??
    (() => {
      try {
        return JSON.parse(cur.favorite_genres) as number[];
      } catch {
        return [];
      }
    })();

  await db.run(
    `UPDATE users SET name = ?, bio = ?, region = ?, favorite_genres = ?, updated_at = ? WHERE id = ?`,
    [nextName, nextBio, nextRegion, JSON.stringify(nextGenres), new Date().toISOString(), userId]
  );

  return {
    id: cur.id,
    email: cur.email,
    name: nextName,
    handle: cur.handle,
    bio: nextBio,
    region: nextRegion,
    favoriteGenres: nextGenres,
    isDemo: Boolean(cur.is_demo),
    createdAt: cur.created_at,
  };
}

/**
 * 1-Click Isolated Cinephile Demo Sandbox ("Adaeze Okafor · Lagos Film Society").
 * Pre-populates Diary, Favorites, Watchlist, Spoiler-Gated Reviews & Ranked Lists in < 15 ms.
 */
export async function createDemoSandbox(db: DatabasePort, viewerRegion = "NG"): Promise<UserPublic> {
  const suffix = randomHex(5);
  const userId = `usr_demo_${suffix}`;
  const handle = `adaeze_${suffix.slice(0, 6)}`;
  const email = `demo+${suffix}@movieverse.example`;
  const nowIso = new Date().toISOString();
  const favGenres = [18, 878, 53, 9648];
  const findFilm = (id: number) => ARCHIVAL_FILMS.find((f) => f.id === id)!;

  const diarySeeds: {
    id: number;
    daysAgo: number;
    half: number;
    rewatch: number;
    liked: number;
    notes: string;
  }[] = [
    {
      id: 693134,
      daysAgo: 2,
      half: 9,
      rewatch: 1,
      liked: 1,
      notes: "Greig Fraser's infrared Harkonnen arena sequence and Zimmer's low brass feel monumental even on rewatch.",
    },
    {
      id: 665429,
      daysAgo: 6,
      half: 9,
      rewatch: 0,
      liked: 1,
      notes: "16mm grain over Lagos traffic, generator hums, and quiet dignity — one of the finest Nigerian films ever made.",
    },
    {
      id: 496243,
      daysAgo: 12,
      half: 10,
      rewatch: 1,
      liked: 1,
      notes: "Architectural blocking as class warfare; every staircase cut lands like clockwork.",
    },
    {
      id: 915935,
      daysAgo: 19,
      half: 8,
      rewatch: 0,
      liked: 1,
      notes: "Sandra Hüller turns a courtroom transcript into an autopsy of modern marriage.",
    },
    {
      id: 329865,
      daysAgo: 27,
      half: 9,
      rewatch: 1,
      liked: 1,
      notes: "Science fiction built around field linguistics, grief, and Max Richter's strings.",
    },
    {
      id: 843,
      daysAgo: 35,
      half: 10,
      rewatch: 1,
      liked: 1,
      notes: "Christopher Doyle's framing through doorways and rain — pure visual poetry.",
    },
    {
      id: 1013865,
      daysAgo: 44,
      half: 8,
      rewatch: 0,
      liked: 1,
      notes: "Luminous high-contrast black-and-white cinematography along the West African coast.",
    },
  ];

  const statements: { sql: string; params?: (string | number | null)[] }[] = [
    // Opportunistically prune old demo accounts older than 48h to keep DB lean
    {
      sql: `DELETE FROM users WHERE is_demo = 1 AND created_at < ?`,
      params: [new Date(Date.now() - 48 * 3600 * 1000).toISOString()],
    },
    {
      sql: `INSERT INTO users (id, email, name, handle, bio, region, favorite_genres, password_hash, is_demo, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      params: [
        userId,
        email,
        "Adaeze Okafor",
        handle,
        "Film archivist & 16mm enthusiast in Lagos. Tracking West African cinema, speculative sci-fi, and Palme d'Or winners.",
        viewerRegion,
        JSON.stringify(favGenres),
        "demo_non_password_account",
        nowIso,
        nowIso,
      ],
    },
  ];

  for (const d of diarySeeds) {
    const f = findFilm(d.id);
    const watchedOn = new Date(Date.now() - d.daysAgo * 86_400_000).toISOString().slice(0, 10);
    statements.push({
      sql: `INSERT INTO diary_entries
            (id, user_id, movie_id, title, poster_path, backdrop_path, release_year, runtime_mins, genre_ids, director, watched_on, rating_half, rewatch, liked, notes, contains_spoilers, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      params: [
        `dry_${randomHex(8)}`,
        userId,
        f.id,
        f.title,
        f.posterPath,
        f.backdropPath,
        f.releaseYear,
        f.runtime,
        JSON.stringify(f.genreIds),
        f.director,
        watchedOn,
        d.half,
        d.rewatch,
        d.liked,
        d.notes,
        nowIso,
      ],
    });
  }

  for (const favId of [496243, 693134, 665429, 843, 129]) {
    const f = findFilm(favId);
    statements.push({
      sql: `INSERT INTO favorites (user_id, movie_id, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        userId,
        f.id,
        f.title,
        f.posterPath,
        f.backdropPath,
        f.releaseDate,
        f.voteAverage,
        JSON.stringify(f.genreIds),
        f.director,
        nowIso,
      ],
    });
  }

  for (const [wlId, prio, note] of [
    [666277, "high", "Friday night screening with the film club"],
    [872585, "high", "70mm cut revisit"],
    [335984, "normal", "Pair with original 1982 Final Cut"],
    [965150, "normal", "Recommended by Tunde"],
  ] as const) {
    const f = findFilm(wlId);
    statements.push({
      sql: `INSERT INTO watchlist_items (user_id, movie_id, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, note, priority, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        userId,
        f.id,
        f.title,
        f.posterPath,
        f.backdropPath,
        f.releaseDate,
        f.voteAverage,
        JSON.stringify(f.genreIds),
        f.director,
        note,
        prio,
        nowIso,
      ],
    });
  }

  // Seed 2 rich reviews (one spoiler-gated!)
  const dune = findFilm(693134);
  const fall = findFilm(915935);
  statements.push(
    {
      sql: `INSERT INTO reviews (id, user_id, movie_id, movie_title, poster_path, rating_half, headline, body, contains_spoilers, helpful_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 9, ?, ?, 0, 14, ?, ?)`,
      params: [
        `rev_${randomHex(8)}`,
        userId,
        dune.id,
        dune.title,
        dune.posterPath,
        "Monumental blockbuster craft that never loses its moral chill",
        "Villeneuve treats Paul Atreides' ascent not as a heroic triumph, but as a warning written across sand and fanaticism. Chani's final silent look carries more weight than ten speeches.",
        nowIso,
        nowIso,
      ],
    },
    {
      sql: `INSERT INTO reviews (id, user_id, movie_id, movie_title, poster_path, rating_half, headline, body, contains_spoilers, helpful_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 8, ?, ?, 1, 9, ?, ?)`,
      params: [
        `rev_${randomHex(8)}`,
        userId,
        fall.id,
        fall.title,
        fall.posterPath,
        "Daniel's final testimony reframes the entire trial",
        "When Daniel chooses how to interpret his father's conversation in the car, Triet reveals that truth in a courtroom is never recovered — it is decided when evidence runs out.",
        nowIso,
        nowIso,
      ],
    }
  );

  // Seed 1 public ranked list
  const listId = `lst_${randomHex(8)}`;
  const listSlug = `lagos-to-seoul-modern-canon-${suffix.slice(0, 5)}`;
  statements.push({
    sql: `INSERT INTO lists (id, user_id, slug, title, description, is_public, is_ranked, cover_backdrop, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`,
    params: [
      listId,
      userId,
      listSlug,
      "Lagos to Seoul: Essential 21st-Century Frames",
      "Five films where production design, sound architecture, and moral restraint stay with you for years.",
      dune.backdropPath,
      nowIso,
      nowIso,
    ],
  });

  const listPicks: [number, string][] = [
    [496243, "Every camera movement across the Park house threshold measures social altitude."],
    [665429, "Lagos captured with patience, tenderness, and grainy 16mm honesty."],
    [693134, "Blockbuster cinema operating with the discipline of 1970s epic filmmaking."],
    [329865, "Turns a first-contact thriller into an intimate meditation on time."],
    [1013865, "C.J. Obasi's monochrome compositions belong in a gallery."],
  ];
  listPicks.forEach(([mId, note], idx) => {
    const f = findFilm(mId);
    statements.push({
      sql: `INSERT INTO list_items (list_id, movie_id, position, title, poster_path, backdrop_path, release_date, vote_average, genre_ids, director, curator_note, added_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        listId,
        f.id,
        idx + 1,
        f.title,
        f.posterPath,
        f.backdropPath,
        f.releaseDate,
        f.voteAverage,
        JSON.stringify(f.genreIds),
        f.director,
        note,
        nowIso,
      ],
    });
  });

  // Seed default notification preferences + 2 release alerts + initial updates
  statements.push(
    {
      sql: `INSERT INTO notification_prefs (user_id, notify_watchlist_drops, notify_daily_drops, notify_streaming_arrivals, browser_push_enabled, preferred_languages, tracked_regions, updated_at)
            VALUES (?, 1, 1, 1, 0, ?, ?, ?)`,
      params: [userId, JSON.stringify(["en", "yo", "ko", "fr"]), JSON.stringify([viewerRegion, "US", "GB"]), nowIso],
    },
    {
      sql: `INSERT INTO notifications (id, user_id, dedupe_key, movie_id, kind, title, body, poster_path, region, is_read, created_at)
            VALUES (?, ?, ?, ?, 'streaming_live', ?, ?, ?, ?, 0, ?)`,
      params: [
        `ntf_${randomHex(8)}`,
        userId,
        `stream_${dune.id}_${viewerRegion}`,
        dune.id,
        `${dune.title} is streaming now`,
        `Available to stream in ${viewerRegion} — tap to open direct watch options.`,
        dune.posterPath,
        viewerRegion,
        nowIso,
      ],
    }
  );

  await db.batch(statements);

  return {
    id: userId,
    email,
    name: "Adaeze Okafor",
    handle,
    bio: "Film archivist & 16mm enthusiast in Lagos. Tracking West African cinema, speculative sci-fi, and Palme d'Or winners.",
    region: viewerRegion,
    favoriteGenres: favGenres,
    isDemo: true,
    createdAt: nowIso,
  };
}
