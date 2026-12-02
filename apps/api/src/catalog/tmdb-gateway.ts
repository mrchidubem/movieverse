import type {
  DiscoverQuery,
  MovieDetail,
  MovieSummary,
  RegionalProviders,
} from "@movieverse/shared";
import type { DatabasePort } from "../db/port.js";
import {
  ARCHIVAL_FILMS,
  getEditorialCollections,
  seedFilmToDetail,
} from "./archival-seed.js";

const TMDB_BASE = "https://api.themoviedb.org/3";

interface TmdbRawMovie {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string | null;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  original_language?: string;
}

function normalizeMovieSummary(raw: TmdbRawMovie): MovieSummary {
  const releaseDate = raw.release_date || null;
  const yearMatch = releaseDate?.match(/^(\d{4})/);
  const seedMatch = ARCHIVAL_FILMS.find((f) => f.id === raw.id);
  return {
    id: Number(raw.id),
    title: String(raw.title || raw.name || "Untitled Film"),
    overview: String(raw.overview || ""),
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    releaseDate,
    releaseYear: yearMatch ? Number(yearMatch[1]) : null,
    voteAverage: Number(raw.vote_average ?? 0),
    voteCount: Number(raw.vote_count ?? 0),
    genreIds: Array.isArray(raw.genre_ids)
      ? raw.genre_ids
      : Array.isArray(raw.genres)
        ? raw.genres.map((g) => g.id)
        : [],
    originalLanguage: String(raw.original_language || "en"),
    ...(seedMatch?.director ? { director: seedMatch.director } : {}),
  };
}

function isoDaysFromNow(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** Bounded L1 RAM Cache (prevents unbounded heap growth — max 240 keys) */
class BoundedLru<T> {
  private map = new Map<string, { value: T; freshUntil: number }>();
  constructor(private readonly maxEntries = 240) {}

  get(key: string): T | null {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.freshUntil <= Date.now()) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.value;
  }

  set(key: string, value: T, ttlSeconds: number): void {
    if (this.map.size >= this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    this.map.set(key, { value, freshUntil: Date.now() + ttlSeconds * 1000 });
  }
}

export interface TmdbGatewayOptions {
  db: DatabasePort;
  apiKey: string;
  fetcher?: typeof fetch;
}

export class TmdbGateway {
  private readonly db: DatabasePort;
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;
  private readonly l1 = new BoundedLru<unknown>(240);

  constructor(opts: TmdbGatewayOptions) {
    this.db = opts.db;
    this.apiKey = opts.apiKey.trim();
    this.fetcher = opts.fetcher ?? globalThis.fetch.bind(globalThis);
  }

  get isLiveKeyConfigured(): boolean {
    return this.apiKey.length >= 16;
  }

  /** 2-Tier Stale-While-Revalidate Cache Read/Write */
  private async cached<T>(
    cacheKey: string,
    freshSeconds: number,
    staleSeconds: number,
    loader: () => Promise<T>,
    fallback: () => T
  ): Promise<{ data: T; source: "l1" | "d1-cache" | "tmdb-live" | "stale-cache" | "archival-seed" }> {
    const l1Hit = this.l1.get(cacheKey) as T | null;
    if (l1Hit) return { data: l1Hit, source: "l1" };

    const now = Date.now();
    const row = await this.db.first<{
      payload_json: string;
      fresh_until: number;
      stale_until: number;
    }>(`SELECT payload_json, fresh_until, stale_until FROM catalog_cache WHERE cache_key = ?`, [
      cacheKey,
    ]);

    if (row && row.fresh_until > now) {
      try {
        const parsed = JSON.parse(row.payload_json) as T;
        this.l1.set(cacheKey, parsed, Math.min(freshSeconds, 300));
        return { data: parsed, source: "d1-cache" };
      } catch {
        // Ignore corrupt cache row and reload
      }
    }

    if (this.isLiveKeyConfigured) {
      try {
        const fresh = await loader();
        const json = JSON.stringify(fresh);
        await this.db.run(
          `INSERT INTO catalog_cache (cache_key, payload_json, fresh_until, stale_until, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET
             payload_json = excluded.payload_json,
             fresh_until = excluded.fresh_until,
             stale_until = excluded.stale_until,
             updated_at = excluded.updated_at`,
          [cacheKey, json, now + freshSeconds * 1000, now + staleSeconds * 1000, now]
        );
        this.l1.set(cacheKey, fresh, Math.min(freshSeconds, 300));
        return { data: fresh, source: "tmdb-live" };
      } catch {
        if (row && row.stale_until > now) {
          try {
            return { data: JSON.parse(row.payload_json) as T, source: "stale-cache" };
          } catch {
            // Fall through to archival seed
          }
        }
      }
    }

    const seeded = fallback();
    this.l1.set(cacheKey, seeded, 60);
    return { data: seeded, source: "archival-seed" };
  }

  private async fetchTmdbJson<T>(
    path: string,
    params: Record<string, string | number | undefined> = {}
  ): Promise<T> {
    const url = new URL(`${TMDB_BASE}${path}`);
    url.searchParams.set("api_key", this.apiKey);
    url.searchParams.set("include_adult", "false");
    url.searchParams.set("language", "en-US");
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5500);
    try {
      const res = await this.fetcher(url.toString(), {
        headers: { accept: "application/json" },
        signal: ctrl.signal,
      });
      if (!res.ok) {
        throw new Error(`TMDB HTTP ${res.status}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async getHomeFeed(region = "NG") {
    const cleanRegion = region.toUpperCase().slice(0, 2) || "NG";
    const result = await this.cached(
      `home:${cleanRegion}`,
      900,
      86_400,
      async () => {
        const [trending, nowPlaying, topRated, upcoming] = await Promise.all([
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/trending/movie/week"),
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/movie/now_playing", { region: cleanRegion }),
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/movie/top_rated"),
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/movie/upcoming", { region: cleanRegion }),
        ]);
        const tr = (trending.results || []).map(normalizeMovieSummary);
        const np = (nowPlaying.results || []).map(normalizeMovieSummary);
        const tp = (topRated.results || []).map(normalizeMovieSummary);
        const up = (upcoming.results || []).map(normalizeMovieSummary);
        return {
          spotlight: (tr.length ? tr : ARCHIVAL_FILMS).slice(0, 5),
          trending: tr.length ? tr.slice(0, 18) : [...ARCHIVAL_FILMS],
          nowPlaying: np.length ? np.slice(0, 12) : ARCHIVAL_FILMS.slice(0, 10),
          topRated: tp.length ? tp.slice(0, 12) : [...ARCHIVAL_FILMS].sort((a, b) => b.voteAverage - a.voteAverage).slice(0, 12),
          upcoming: up.length ? up.slice(0, 12) : ARCHIVAL_FILMS.slice(4, 14),
        };
      },
      () => ({
        spotlight: ARCHIVAL_FILMS.slice(0, 5),
        trending: [...ARCHIVAL_FILMS],
        nowPlaying: ARCHIVAL_FILMS.slice(0, 10),
        topRated: [...ARCHIVAL_FILMS].sort((a, b) => b.voteAverage - a.voteAverage).slice(0, 12),
        upcoming: ARCHIVAL_FILMS.slice(5, 15),
      })
    );

    return {
      ...result.data,
      region: cleanRegion,
      source: result.source,
      collections: getEditorialCollections(),
    };
  }

  /**
   * Global Releases Dropping Today, This Week & Upcoming Across Any Country or Language.
   * Zero vote_count floor so brand-new day-and-date releases appear immediately.
   */
  async getGlobalDrops(region = "NG", language?: string) {
    const cleanRegion = region.toUpperCase().slice(0, 2) || "NG";
    const cleanLang = language?.trim().toLowerCase() || "";
    const today = isoDaysFromNow(0);
    const minus14 = isoDaysFromNow(-14);
    const tomorrow = isoDaysFromNow(1);
    const plus45 = isoDaysFromNow(45);

    const res = await this.cached(
      `drops:v2:${cleanRegion}:${cleanLang || "all"}:${today}`,
      600,
      21_600,
      async () => {
        const baseParams: Record<string, string | number | undefined> = {
          with_original_language: cleanLang || undefined,
          region: cleanLang ? undefined : cleanRegion,
        };
        const [droppedRes, soonRes] = await Promise.all([
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            ...baseParams,
            "primary_release_date.gte": minus14,
            "primary_release_date.lte": today,
            sort_by: "popularity.desc",
            page: 1,
          }),
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            ...baseParams,
            "primary_release_date.gte": tomorrow,
            "primary_release_date.lte": plus45,
            sort_by: "popularity.desc",
            page: 1,
          }),
        ]);

        let dropped = (droppedRes.results || []).map(normalizeMovieSummary);
        let soon = (soonRes.results || []).map(normalizeMovieSummary);

        // If a specific country had sparse regional release dates, fall back to global date window
        if (dropped.length < 4 && !cleanLang) {
          const globalDrop = await this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            "primary_release_date.gte": minus14,
            "primary_release_date.lte": today,
            sort_by: "popularity.desc",
            page: 1,
          });
          dropped = (globalDrop.results || []).map(normalizeMovieSummary);
        }
        if (soon.length < 4 && !cleanLang) {
          const globalSoon = await this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            "primary_release_date.gte": tomorrow,
            "primary_release_date.lte": plus45,
            sort_by: "popularity.desc",
            page: 1,
          });
          soon = (globalSoon.results || []).map(normalizeMovieSummary);
        }

        // Smaller-volume languages (e.g. Yoruba, Igbo, Swahili) release less often: widen the
        // window adaptively so the shelf always shows the most recent and next releases.
        if (cleanLang && dropped.length < 4) {
          const wideDrop = await this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            with_original_language: cleanLang,
            "primary_release_date.gte": isoDaysFromNow(-120),
            "primary_release_date.lte": today,
            sort_by: "primary_release_date.desc",
            page: 1,
          });
          const seen = new Set(dropped.map((m) => m.id));
          dropped = [
            ...dropped,
            ...(wideDrop.results || []).map(normalizeMovieSummary).filter((m) => !seen.has(m.id)),
          ];
        }
        if (cleanLang && soon.length < 4) {
          const wideSoon = await this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/discover/movie", {
            with_original_language: cleanLang,
            "primary_release_date.gte": tomorrow,
            "primary_release_date.lte": isoDaysFromNow(180),
            sort_by: "primary_release_date.asc",
            page: 1,
          });
          const seen = new Set(soon.map((m) => m.id));
          soon = [
            ...soon,
            ...(wideSoon.results || []).map(normalizeMovieSummary).filter((m) => !seen.has(m.id)),
          ];
        }

        return {
          todayIso: today,
          justDropped: dropped.slice(0, 12),
          droppingSoon: soon.slice(0, 12),
        };
      },
      () => ({
        todayIso: today,
        justDropped: [...ARCHIVAL_FILMS].slice(0, 8),
        droppingSoon: [...ARCHIVAL_FILMS].slice(8, 16),
      })
    );

    return {
      region: cleanRegion,
      language: cleanLang || null,
      source: res.source,
      ...res.data,
    };
  }

  async discover(query: DiscoverQuery) {
    const key = `discover:${JSON.stringify(query)}`;
    return this.cached(
      key,
      600,
      43_200,
      async () => {
        if (query.q && query.q.trim().length > 0) {
          const raw = await this.fetchTmdbJson<{
            results: TmdbRawMovie[];
            page: number;
            total_pages: number;
            total_results: number;
          }>("/search/movie", {
            query: query.q.trim(),
            page: query.page,
          });
          let list = (raw.results || []).map(normalizeMovieSummary);
          if (query.genre) list = list.filter((m) => m.genreIds.includes(query.genre!));
          if (query.language) list = list.filter((m) => m.originalLanguage === query.language);
          if (query.minRating) list = list.filter((m) => m.voteAverage >= query.minRating!);
          if (query.decade) {
            list = list.filter(
              (m) => m.releaseYear != null && m.releaseYear >= query.decade! && m.releaseYear < query.decade! + 10
            );
          }
          return {
            results: list,
            page: raw.page || 1,
            totalPages: Math.min(raw.total_pages || 1, 50),
            totalResults: raw.total_results ?? list.length,
          };
        }

        const isFreshWindow =
          query.releaseWindow === "today" ||
          query.releaseWindow === "week" ||
          query.releaseWindow === "upcoming" ||
          query.sort === "primary_release_date.desc";

        const params: Record<string, string | number | undefined> = {
          sort_by: query.sort,
          page: query.page,
          "vote_count.gte":
            query.sort === "vote_average.desc"
              ? 200
              : isFreshWindow || query.language
                ? undefined
                : 10,
          with_genres: query.genre,
          with_original_language: query.language,
          region: query.region,
          "vote_average.gte": query.minRating,
        };

        if (query.releaseWindow === "today") {
          params["primary_release_date.gte"] = isoDaysFromNow(-7);
          params["primary_release_date.lte"] = isoDaysFromNow(0);
        } else if (query.releaseWindow === "week") {
          params["primary_release_date.gte"] = isoDaysFromNow(-14);
          params["primary_release_date.lte"] = isoDaysFromNow(7);
        } else if (query.releaseWindow === "upcoming") {
          params["primary_release_date.gte"] = isoDaysFromNow(1);
          params["primary_release_date.lte"] = isoDaysFromNow(180);
        } else if (query.decade) {
          params["primary_release_date.gte"] = `${query.decade}-01-01`;
          params["primary_release_date.lte"] = `${query.decade + 9}-12-31`;
        } else if (query.sort === "primary_release_date.desc") {
          params["primary_release_date.lte"] = isoDaysFromNow(0);
        }

        const raw = await this.fetchTmdbJson<{
          results: TmdbRawMovie[];
          page: number;
          total_pages: number;
          total_results: number;
        }>("/discover/movie", params);
        return {
          results: (raw.results || []).map(normalizeMovieSummary),
          page: raw.page || 1,
          totalPages: Math.min(raw.total_pages || 1, 50),
          totalResults: raw.total_results ?? 0,
        };
      },
      () => {
        let filtered = [...ARCHIVAL_FILMS] as MovieSummary[];
        if (query.q) {
          const q = query.q.toLowerCase();
          filtered = filtered.filter(
            (m) =>
              m.title.toLowerCase().includes(q) ||
              m.overview.toLowerCase().includes(q) ||
              (m.director || "").toLowerCase().includes(q)
          );
        }
        if (query.genre) filtered = filtered.filter((m) => m.genreIds.includes(query.genre!));
        if (query.language) filtered = filtered.filter((m) => m.originalLanguage === query.language);
        if (query.minRating) filtered = filtered.filter((m) => m.voteAverage >= query.minRating!);
        if (query.decade) {
          filtered = filtered.filter(
            (m) => m.releaseYear != null && m.releaseYear >= query.decade! && m.releaseYear < query.decade! + 10
          );
        }
        if (query.sort === "vote_average.desc") {
          filtered.sort((a, b) => b.voteAverage - a.voteAverage);
        } else if (query.sort === "primary_release_date.desc") {
          filtered.sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0));
        }
        return {
          results: filtered,
          page: 1,
          totalPages: 1,
          totalResults: filtered.length,
        };
      }
    );
  }

  async getMovieDetail(movieId: number, region = "NG"): Promise<{ detail: MovieDetail; source: string }> {
    const cleanRegion = region.toUpperCase().slice(0, 2) || "NG";
    const seed = ARCHIVAL_FILMS.find((f) => f.id === movieId);

    const res = await this.cached<MovieDetail>(
      `movie:${movieId}:${cleanRegion}`,
      3600,
      172_800,
      async () => {
        const raw = await this.fetchTmdbJson<{
          id: number;
          title?: string;
          tagline?: string;
          overview?: string;
          poster_path?: string | null;
          backdrop_path?: string | null;
          release_date?: string | null;
          runtime?: number | null;
          status?: string;
          budget?: number;
          revenue?: number;
          vote_average?: number;
          vote_count?: number;
          original_language?: string;
          genres?: { id: number; name: string }[];
          credits?: {
            cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
            crew?: { id: number; name: string; job?: string; department?: string; profile_path?: string | null }[];
          };
          videos?: {
            results?: { id: string; key: string; name: string; site: string; type: string; official?: boolean }[];
          };
          similar?: { results?: TmdbRawMovie[] };
          recommendations?: { results?: TmdbRawMovie[] };
          "watch/providers"?: {
            results?: Record<
              string,
              {
                link?: string;
                flatrate?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
                free?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
                ads?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
                rent?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
                buy?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
              }
            >;
          };
        }>(`/movie/${movieId}`, {
          append_to_response: "videos,credits,similar,recommendations,watch/providers",
        });

        const base = normalizeMovieSummary(raw);
        const crew = raw.credits?.crew || [];
        const directors = crew
          .filter((c) => c.job === "Director")
          .slice(0, 3)
          .map((c) => ({
            id: c.id,
            name: c.name,
            job: c.job || "Director",
            department: c.department || "Directing",
            profilePath: c.profile_path ?? null,
          }));
        const writers = crew
          .filter((c) => c.job === "Screenplay" || c.job === "Writer" || c.job === "Story")
          .slice(0, 4)
          .map((c) => ({
            id: c.id,
            name: c.name,
            job: c.job || "Writer",
            department: c.department || "Writing",
            profilePath: c.profile_path ?? null,
          }));
        const cast = (raw.credits?.cast || []).slice(0, 14).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character || "",
          profilePath: c.profile_path ?? null,
        }));

        const videos = (raw.videos?.results || [])
          .filter((v) => v.site === "YouTube" && v.key)
          .slice(0, 8)
          .map((v) => ({
            id: v.id,
            key: v.key,
            name: v.name,
            site: v.site,
            type: v.type,
            official: Boolean(v.official),
          }));
        const trailer =
          videos.find((v) => v.type === "Trailer" && v.official) ||
          videos.find((v) => v.type === "Trailer") ||
          videos[0] ||
          null;

        const provMap = raw["watch/providers"]?.results || {};
        const regRaw = provMap[cleanRegion] || null;
        const mapProv = (
          arr?: { provider_id: number; provider_name: string; logo_path?: string | null }[]
        ) =>
          (arr || []).slice(0, 6).map((p) => ({
            providerId: p.provider_id,
            providerName: p.provider_name,
            logoPath: p.logo_path ?? null,
          }));

        const mergeFree = (entry?: {
          free?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
          ads?: { provider_id: number; provider_name: string; logo_path?: string | null }[];
        }) => {
          const combined = [...(entry?.free || []), ...(entry?.ads || [])];
          const seen = new Set<number>();
          return mapProv(
            combined.filter((p) => {
              if (seen.has(p.provider_id)) return false;
              seen.add(p.provider_id);
              return true;
            })
          );
        };

        const providers: RegionalProviders = {
          region: cleanRegion,
          link: regRaw?.link ?? null,
          flatrate: mapProv(regRaw?.flatrate),
          free: mergeFree(regRaw || undefined),
          rent: mapProv(regRaw?.rent),
          buy: mapProv(regRaw?.buy),
        };

        const allMatrixCodes = Array.from(
          new Set([
            cleanRegion,
            "NG",
            "US",
            "GB",
            "CA",
            "FR",
            "ZA",
            "GH",
            "KE",
            "DE",
            "IN",
            "JP",
            "KR",
            "BR",
            "AU",
            ...Object.keys(provMap).slice(0, 12),
          ])
        );

        const providerMatrix: RegionalProviders[] = allMatrixCodes.map((code) => {
          const entry = provMap[code];
          return {
            region: code,
            link: entry?.link ?? null,
            flatrate: mapProv(entry?.flatrate),
            free: mergeFree(entry),
            rent: mapProv(entry?.rent),
            buy: mapProv(entry?.buy),
          };
        });

        const recPool = raw.recommendations?.results?.length
          ? raw.recommendations.results
          : raw.similar?.results || [];

        return {
          ...base,
          director: directors[0]?.name || base.director,
          tagline: String(raw.tagline || ""),
          runtime: raw.runtime ?? null,
          status: String(raw.status || "Released"),
          budget: Number(raw.budget ?? 0),
          revenue: Number(raw.revenue ?? 0),
          genres: raw.genres || [],
          directors,
          writers,
          cast,
          trailer,
          videos,
          similar: recPool.slice(0, 10).map(normalizeMovieSummary),
          providers,
          providerMatrix,
        };
      },
      () => {
        if (seed) return seedFilmToDetail(seed, cleanRegion);
        throw new Error("MOVIE_NOT_FOUND");
      }
    );

    return { detail: res.data, source: res.source };
  }

  async getReleaseCalendar(region = "NG") {
    const cleanRegion = region.toUpperCase().slice(0, 2) || "NG";
    return this.cached(
      `calendar:${cleanRegion}`,
      1800,
      86_400,
      async () => {
        const [p1, p2] = await Promise.all([
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/movie/upcoming", { region: cleanRegion, page: 1 }),
          this.fetchTmdbJson<{ results: TmdbRawMovie[] }>("/movie/now_playing", { region: cleanRegion, page: 1 }),
        ]);
        const seen = new Set<number>();
        const merged: MovieSummary[] = [];
        for (const r of [...(p1.results || []), ...(p2.results || [])]) {
          const m = normalizeMovieSummary(r);
          if (!seen.has(m.id) && m.releaseDate) {
            seen.add(m.id);
            merged.push(m);
          }
        }
        merged.sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""));
        return merged.slice(0, 24);
      },
      () =>
        [...ARCHIVAL_FILMS]
          .filter((f) => f.releaseDate)
          .sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""))
    );
  }

  async getStreamingRadar(region = "NG") {
    const cleanRegion = region.toUpperCase().slice(0, 2) || "NG";
    const home = await this.getHomeFeed(cleanRegion);
    const topPool = home.trending.slice(0, 8);
    const radarCodes = Array.from(new Set([cleanRegion, "NG", "US", "GB", "CA", "FR", "ZA"])).slice(0, 6);
    const rows = await Promise.all(
      topPool.map(async (m) => {
        try {
          const { detail } = await this.getMovieDetail(m.id, cleanRegion);
          const sixMatrix = radarCodes.map(
            (c) =>
              detail.providerMatrix.find((pm) => pm.region === c) || {
                region: c,
                link: null,
                flatrate: [],
                free: [],
                rent: [],
                buy: [],
              }
          );
          return {
            movie: m,
            runtime: detail.runtime,
            director: detail.directors[0]?.name || m.director || "—",
            matrix: sixMatrix,
          };
        } catch {
          return {
            movie: m,
            runtime: null,
            director: m.director || "—",
            matrix: [],
          };
        }
      })
    );
    return { region: cleanRegion, rows };
  }
}
