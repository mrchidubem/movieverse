import type {
  DiaryCreateInput,
  DiscoverQuery,
  EditorialCollection,
  FavoriteUpsertInput,
  FilmAlertItem,
  FilmAlertUpsertInput,
  ListAddItemInput,
  ListCreateInput,
  MovieDetail,
  MovieSummary,
  NotificationItem,
  NotificationPrefs,
  NotificationPrefsUpdate,
  ProfileUpdateInput,
  RegionalProviders,
  ReviewUpsertInput,
  TasteRecommendation,
  UserPublic,
  WatchlistUpsertInput,
} from "@movieverse/shared";

let csrfTokenCache: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenCache = token;
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (csrfTokenCache && init.method && init.method !== "GET") {
    headers.set("X-CSRF-Token", csrfTokenCache);
  }

  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new ApiClientError(
      res.status,
      data?.error?.code || `HTTP_${res.status}`,
      data?.error?.message || `Request failed (${res.status})`
    );
  }
  return data as T;
}

export function tmdbImg(
  path: string | null | undefined,
  size: "w92" | "w185" | "w342" | "w500" | "w780" | "w1280" = "w500"
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function formatRuntime(mins: number | null | undefined): string {
  if (!mins || mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/**
 * Direct Streaming & Cinema Watch URL Resolver.
 * Opens the exact streaming platform search/title page (Netflix, Prime Video, Apple TV,
 * Showmax, Disney+, MUBI, YouTube, Google Play, Max, Hulu, Canal+) or TMDB/JustWatch hub.
 */
export function providerWatchUrl(
  providerName: string,
  movieTitle: string,
  fallbackLink?: string | null
): string {
  const q = encodeURIComponent(movieTitle);
  const p = providerName.toLowerCase();
  if (p.includes("netflix")) return `https://www.netflix.com/search?q=${q}`;
  if (p.includes("prime") || p.includes("amazon")) return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  if (p.includes("apple")) return `https://tv.apple.com/search?term=${q}`;
  if (p.includes("showmax")) return `https://www.showmax.com/ng/search?q=${q}`;
  if (p.includes("disney")) return `https://www.disneyplus.com/search?q=${q}`;
  if (p.includes("mubi")) return `https://mubi.com/en/search/films?query=${q}`;
  if (p.includes("youtube")) return `https://www.youtube.com/results?search_query=${q}+full+movie`;
  if (p.includes("google play")) return `https://play.google.com/store/search?q=${q}&c=movies`;
  if (p.includes("max") || p.includes("hbo")) return `https://www.max.com/search?q=${q}`;
  if (p.includes("hulu")) return `https://www.hulu.com/search?q=${q}`;
  if (p.includes("rakuten")) return `https://www.rakuten.tv/uk/search?q=${q}`;
  if (p.includes("canal")) return `https://www.canalplus.com/recherche/${q}`;
  if (p.includes("plex")) return `https://watch.plex.tv/search?query=${q}`;
  if (fallbackLink) return fallbackLink;
  return `https://www.justwatch.com/us/search?q=${q}`;
}

export function cinemaShowtimesUrl(movieTitle: string, regionName: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${movieTitle} showtimes ${regionName}`)}`;
}

/** Browser-side WebCrypto SHA-256 verification for Ranked Film Lists */
export async function computeClientBallotSeal(
  slug: string,
  isRanked: boolean,
  items: { position: number; movieId: number; title: string }[]
): Promise<string> {
  const payload = JSON.stringify({
    slug,
    isRanked,
    entries: items.map((x) => [x.position, x.movieId, x.title]),
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const api = {
  me: () =>
    apiFetch<{ ok: true; user: UserPublic | null; csrfToken: string | null; viewerRegion: string }>(
      "/api/v1/auth/me"
    ),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ ok: true; user: UserPublic; csrfToken: string }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  register: (body: { name: string; email: string; password: string; region?: string }) =>
    apiFetch<{ ok: true; user: UserPublic; csrfToken: string }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  launchDemo: () =>
    apiFetch<{ ok: true; user: UserPublic; csrfToken: string }>("/api/v1/auth/demo", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  logout: () =>
    apiFetch<{ ok: true }>("/api/v1/auth/logout", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  updateProfile: (body: ProfileUpdateInput) =>
    apiFetch<{ ok: true; user: UserPublic }>("/api/v1/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  homeFeed: (region?: string) =>
    apiFetch<{
      ok: true;
      region: string;
      source: string;
      spotlight: MovieSummary[];
      trending: MovieSummary[];
      nowPlaying: MovieSummary[];
      topRated: MovieSummary[];
      upcoming: MovieSummary[];
      collections: EditorialCollection[];
    }>(`/api/v1/catalog/home${region ? `?region=${encodeURIComponent(region)}` : ""}`),
  drops: (region?: string, language?: string) => {
    const sp = new URLSearchParams();
    if (region) sp.set("region", region);
    if (language) sp.set("language", language);
    const qs = sp.toString();
    return apiFetch<{
      ok: true;
      region: string;
      language: string | null;
      todayIso: string;
      justDropped: MovieSummary[];
      droppingSoon: MovieSummary[];
      source: string;
    }>(`/api/v1/catalog/drops${qs ? `?${qs}` : ""}`);
  },
  discover: (params: Partial<DiscoverQuery>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
    }
    return apiFetch<{
      ok: true;
      results: MovieSummary[];
      page: number;
      totalPages: number;
      totalResults: number;
      source: string;
    }>(`/api/v1/catalog/discover?${sp.toString()}`);
  },
  radar: (region?: string) =>
    apiFetch<{
      ok: true;
      region: string;
      rows: {
        movie: MovieSummary;
        runtime: number | null;
        director: string;
        matrix: RegionalProviders[];
      }[];
    }>(`/api/v1/catalog/radar${region ? `?region=${encodeURIComponent(region)}` : ""}`),
  collections: () =>
    apiFetch<{ ok: true; collections: EditorialCollection[] }>("/api/v1/catalog/collections"),
  calendar: (region?: string) =>
    apiFetch<{ ok: true; region: string; releases: MovieSummary[]; source: string }>(
      `/api/v1/catalog/calendar${region ? `?region=${encodeURIComponent(region)}` : ""}`
    ),
  movieDetail: (id: number, region?: string) =>
    apiFetch<{
      ok: true;
      movie: MovieDetail;
      reviews: {
        id: string;
        userId: string;
        authorName: string;
        authorHandle: string;
        movieId: number;
        ratingHalf: number;
        headline: string;
        body: string;
        containsSpoilers: boolean;
        helpfulCount: number;
        createdAt: string;
      }[];
      source: string;
    }>(`/api/v1/catalog/movies/${id}${region ? `?region=${encodeURIComponent(region)}` : ""}`),
  libraryStatus: () =>
    apiFetch<{
      ok: true;
      watchlistIds: number[];
      favoriteIds: number[];
      diaryRatings: Record<string, number | null>;
    }>("/api/v1/library/status"),
  watchlist: () =>
    apiFetch<{
      ok: true;
      items: (WatchlistUpsertInput & { createdAt: string })[];
    }>("/api/v1/library/watchlist"),
  addWatchlist: (body: WatchlistUpsertInput) =>
    apiFetch<{ ok: true }>("/api/v1/library/watchlist", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  removeWatchlist: (movieId: number) =>
    apiFetch<{ ok: true }>(`/api/v1/library/watchlist/${movieId}`, { method: "DELETE" }),
  favorites: () =>
    apiFetch<{
      ok: true;
      items: (FavoriteUpsertInput & { createdAt: string })[];
    }>("/api/v1/library/favorites"),
  addFavorite: (body: FavoriteUpsertInput) =>
    apiFetch<{ ok: true }>("/api/v1/library/favorites", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  removeFavorite: (movieId: number) =>
    apiFetch<{ ok: true }>(`/api/v1/library/favorites/${movieId}`, { method: "DELETE" }),
  diary: () =>
    apiFetch<{
      ok: true;
      entries: {
        id: string;
        movieId: number;
        title: string;
        posterPath: string | null;
        backdropPath: string | null;
        releaseYear: number | null;
        runtimeMins: number | null;
        genreIds: number[];
        director: string;
        watchedOn: string;
        ratingHalf: number | null;
        rewatch: boolean;
        liked: boolean;
        notes: string;
        containsSpoilers: boolean;
        createdAt: string;
      }[];
    }>("/api/v1/library/diary"),
  logDiary: (body: DiaryCreateInput) =>
    apiFetch<{ ok: true; id: string }>("/api/v1/library/diary", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteDiary: (id: string) =>
    apiFetch<{ ok: true }>(`/api/v1/library/diary/${id}`, { method: "DELETE" }),
  saveReview: (body: ReviewUpsertInput) =>
    apiFetch<{ ok: true }>("/api/v1/reviews", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteReview: (id: string) =>
    apiFetch<{ ok: true }>(`/api/v1/reviews/${id}`, { method: "DELETE" }),
  lists: () =>
    apiFetch<{
      ok: true;
      lists: {
        id: string;
        userId: string;
        ownerName: string;
        slug: string;
        title: string;
        description: string;
        isPublic: boolean;
        isRanked: boolean;
        coverBackdrop: string | null;
        updatedAt: string;
        itemCount: number;
        previews: { movieId: number; title: string; posterPath: string | null }[];
      }[];
    }>("/api/v1/lists"),
  listDetail: (slug: string) =>
    apiFetch<{
      ok: true;
      list: {
        id: string;
        userId: string;
        ownerName: string;
        ownerHandle: string;
        slug: string;
        title: string;
        description: string;
        isPublic: boolean;
        isRanked: boolean;
        isOwner: boolean;
        sealHash: string;
        updatedAt: string;
        items: {
          movieId: number;
          position: number;
          title: string;
          posterPath: string | null;
          releaseDate: string | null;
          voteAverage: number;
          director: string;
          curatorNote: string;
        }[];
      };
    }>(`/api/v1/lists/${encodeURIComponent(slug)}`),
  createList: (body: ListCreateInput) =>
    apiFetch<{ ok: true; id: string; slug: string }>("/api/v1/lists", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  addListItem: (listId: string, body: ListAddItemInput) =>
    apiFetch<{ ok: true }>(`/api/v1/lists/${encodeURIComponent(listId)}/items`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  removeListItem: (listId: string, movieId: number) =>
    apiFetch<{ ok: true }>(`/api/v1/lists/${encodeURIComponent(listId)}/items/${movieId}`, {
      method: "DELETE",
    }),
  deleteList: (listId: string) =>
    apiFetch<{ ok: true }>(`/api/v1/lists/${encodeURIComponent(listId)}`, {
      method: "DELETE",
    }),
  taste: () =>
    apiFetch<{
      ok: true;
      analytics: {
        totalFilmsLogged: number;
        totalHoursWatched: number;
        averageRatingStars: number;
        rewatchCount: number;
        favoritesCount: number;
        ratingHistogram: Record<string, number>;
        topGenres: { id: number; name: string; count: number; avgStars: number }[];
        topDirectors: { name: string; count: number }[];
        monthlyActivity: { month: string; count: number }[];
      };
      recommendations: TasteRecommendation[];
    }>("/api/v1/taste"),
  notifications: (region?: string) =>
    apiFetch<{
      ok: true;
      prefs: NotificationPrefs;
      alerts: FilmAlertItem[];
      items: NotificationItem[];
      unreadCount: number;
    }>(`/api/v1/notifications${region ? `?region=${encodeURIComponent(region)}` : ""}`),
  updateNotificationPrefs: (body: NotificationPrefsUpdate) =>
    apiFetch<{ ok: true; prefs: NotificationPrefs }>("/api/v1/notifications/prefs", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  markAllNotificationsRead: () =>
    apiFetch<{ ok: true }>("/api/v1/notifications/read-all", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  markNotificationRead: (id: string) =>
    apiFetch<{ ok: true }>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  upsertFilmAlert: (body: FilmAlertUpsertInput) =>
    apiFetch<{ ok: true }>("/api/v1/notifications/alerts", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  removeFilmAlert: (movieId: number) =>
    apiFetch<{ ok: true }>(`/api/v1/notifications/alerts/${movieId}`, {
      method: "DELETE",
    }),
};
