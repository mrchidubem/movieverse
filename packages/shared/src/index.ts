import { z } from "zod";

/* ============================================================================
 * 1. Canonical Genre, Global Country & World Cinema Language Taxonomy
 * ============================================================================ */
export const GENRES: readonly { id: number; name: string; slug: string }[] = [
  { id: 28, name: "Action", slug: "action" },
  { id: 12, name: "Adventure", slug: "adventure" },
  { id: 16, name: "Animation", slug: "animation" },
  { id: 35, name: "Comedy", slug: "comedy" },
  { id: 80, name: "Crime", slug: "crime" },
  { id: 99, name: "Documentary", slug: "documentary" },
  { id: 18, name: "Drama", slug: "drama" },
  { id: 10751, name: "Family", slug: "family" },
  { id: 14, name: "Fantasy", slug: "fantasy" },
  { id: 36, name: "History", slug: "history" },
  { id: 27, name: "Horror", slug: "horror" },
  { id: 10402, name: "Music", slug: "music" },
  { id: 9648, name: "Mystery", slug: "mystery" },
  { id: 10749, name: "Romance", slug: "romance" },
  { id: 878, name: "Sci-Fi", slug: "sci-fi" },
  { id: 53, name: "Thriller", slug: "thriller" },
  { id: 10752, name: "War", slug: "war" },
  { id: 37, name: "Western", slug: "western" },
] as const;

export const GENRE_BY_ID: Record<number, string> = Object.fromEntries(
  GENRES.map((g) => [g.id, g.name])
);

export const REGIONS: readonly { code: string; name: string }[] = [
  { code: "NG", name: "Nigeria" },
  { code: "GH", name: "Ghana" },
  { code: "KE", name: "Kenya" },
  { code: "ZA", name: "South Africa" },
  { code: "EG", name: "Egypt" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "IE", name: "Ireland" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "NL", name: "Netherlands" },
  { code: "SE", name: "Sweden" },
  { code: "PL", name: "Poland" },
  { code: "TR", name: "Turkey" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "IN", name: "India" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "ID", name: "Indonesia" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "AU", name: "Australia" },
] as const;

export const CINEMA_LANGUAGES: readonly { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "yo", name: "Yoruba" },
  { code: "ig", name: "Igbo" },
  { code: "ha", name: "Hausa" },
  { code: "fr", name: "French" },
  { code: "ko", name: "Korean" },
  { code: "ja", name: "Japanese" },
  { code: "es", name: "Spanish" },
  { code: "hi", name: "Hindi" },
  { code: "pt", name: "Portuguese" },
  { code: "zh", name: "Mandarin / Cantonese" },
  { code: "ar", name: "Arabic" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "tr", name: "Turkish" },
] as const;

/* ============================================================================
 * 2. Catalog & Film Domain Schemas
 * ============================================================================ */
export const MovieSummarySchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  overview: z.string(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  releaseDate: z.string().nullable(),
  releaseYear: z.number().int().nullable(),
  voteAverage: z.number(),
  voteCount: z.number().int(),
  genreIds: z.array(z.number().int()),
  originalLanguage: z.string().default("en"),
  director: z.string().optional(),
});
export type MovieSummary = z.infer<typeof MovieSummarySchema>;

export const CastMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  character: z.string(),
  profilePath: z.string().nullable(),
});
export type CastMember = z.infer<typeof CastMemberSchema>;

export const CrewMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  job: z.string(),
  department: z.string(),
  profilePath: z.string().nullable(),
});
export type CrewMember = z.infer<typeof CrewMemberSchema>;

export const VideoItemSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  site: z.string(),
  type: z.string(),
  official: z.boolean().default(false),
});
export type VideoItem = z.infer<typeof VideoItemSchema>;

export const WatchProviderSchema = z.object({
  providerId: z.number().int(),
  providerName: z.string(),
  logoPath: z.string().nullable(),
});
export type WatchProvider = z.infer<typeof WatchProviderSchema>;

export const RegionalProvidersSchema = z.object({
  region: z.string(),
  link: z.string().nullable(),
  flatrate: z.array(WatchProviderSchema),
  free: z.array(WatchProviderSchema).default([]),
  rent: z.array(WatchProviderSchema),
  buy: z.array(WatchProviderSchema),
});
export type RegionalProviders = z.infer<typeof RegionalProvidersSchema>;

export const MovieDetailSchema = MovieSummarySchema.extend({
  tagline: z.string(),
  runtime: z.number().int().nullable(),
  status: z.string(),
  budget: z.number(),
  revenue: z.number(),
  genres: z.array(z.object({ id: z.number().int(), name: z.string() })),
  directors: z.array(CrewMemberSchema),
  writers: z.array(CrewMemberSchema),
  cast: z.array(CastMemberSchema),
  trailer: VideoItemSchema.nullable(),
  videos: z.array(VideoItemSchema),
  similar: z.array(MovieSummarySchema),
  providers: RegionalProvidersSchema,
  providerMatrix: z.array(RegionalProvidersSchema).default([]),
});
export type MovieDetail = z.infer<typeof MovieDetailSchema>;

export const DiscoverQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.coerce.number().int().positive().optional(),
  decade: z.coerce.number().int().min(1920).max(2030).optional(),
  minRating: z.coerce.number().min(0).max(10).optional(),
  language: z.string().trim().min(2).max(5).toLowerCase().optional(),
  releaseWindow: z.enum(["all", "today", "week", "upcoming"]).optional(),
  sort: z
    .enum(["popularity.desc", "vote_average.desc", "primary_release_date.desc", "revenue.desc"])
    .default("popularity.desc"),
  page: z.coerce.number().int().min(1).max(50).default(1),
  region: z.string().trim().length(2).toUpperCase().optional(),
});
export type DiscoverQuery = z.infer<typeof DiscoverQuerySchema>;

/* ============================================================================
 * 3. Auth, Profile & Session Boundary Schemas
 * ============================================================================ */
export const AuthRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  region: z.string().trim().length(2).toUpperCase().default("NG"),
});
export type AuthRegisterInput = z.infer<typeof AuthRegisterSchema>;

export const AuthLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(120),
  password: z.string().min(1, "Password is required").max(128),
});
export type AuthLoginInput = z.infer<typeof AuthLoginSchema>;

export const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(280).optional(),
  region: z.string().trim().length(2).toUpperCase().optional(),
  favoriteGenres: z.array(z.number().int()).max(8).optional(),
});
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  handle: string;
  bio: string;
  region: string;
  favoriteGenres: number[];
  isDemo: boolean;
  createdAt: string;
}

/* ============================================================================
 * 4. Library, Film Diary, Reviews, Lists & Release Notifications
 * ============================================================================ */
export const MediaSnapSchema = z.object({
  movieId: z.number().int().positive(),
  title: z.string().trim().min(1).max(240),
  posterPath: z.string().max(240).nullable().default(null),
  backdropPath: z.string().max(240).nullable().default(null),
  releaseDate: z.string().max(24).nullable().default(null),
  voteAverage: z.number().min(0).max(10).default(0),
  genreIds: z.array(z.number().int()).max(12).default([]),
  director: z.string().trim().max(120).default(""),
});

export const WatchlistUpsertSchema = MediaSnapSchema.extend({
  note: z.string().trim().max(240).default(""),
  priority: z.enum(["high", "normal"]).default("normal"),
});
export type WatchlistUpsertInput = z.infer<typeof WatchlistUpsertSchema>;

export const FavoriteUpsertSchema = MediaSnapSchema;
export type FavoriteUpsertInput = z.infer<typeof FavoriteUpsertSchema>;

export const DiaryCreateSchema = z.object({
  movieId: z.number().int().positive(),
  title: z.string().trim().min(1).max(240),
  posterPath: z.string().max(240).nullable().default(null),
  backdropPath: z.string().max(240).nullable().default(null),
  releaseYear: z.number().int().min(1888).max(2100).nullable().default(null),
  runtimeMins: z.number().int().min(1).max(999).nullable().default(null),
  genreIds: z.array(z.number().int()).max(12).default([]),
  director: z.string().trim().max(120).default(""),
  watchedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  ratingHalf: z.number().int().min(1).max(10).nullable().default(null),
  rewatch: z.boolean().default(false),
  liked: z.boolean().default(false),
  notes: z.string().trim().max(2000).default(""),
  containsSpoilers: z.boolean().default(false),
});
export type DiaryCreateInput = z.infer<typeof DiaryCreateSchema>;

export const ReviewUpsertSchema = z.object({
  movieId: z.number().int().positive(),
  movieTitle: z.string().trim().min(1).max(240),
  posterPath: z.string().max(240).nullable().default(null),
  ratingHalf: z.number().int().min(1).max(10),
  headline: z.string().trim().min(3, "Headline must be at least 3 characters").max(120),
  body: z.string().trim().min(12, "Review must be at least 12 characters").max(4000),
  containsSpoilers: z.boolean().default(false),
});
export type ReviewUpsertInput = z.infer<typeof ReviewUpsertSchema>;

export const ListCreateSchema = z.object({
  title: z.string().trim().min(2, "List title is required").max(100),
  description: z.string().trim().max(500).default(""),
  isPublic: z.boolean().default(true),
  isRanked: z.boolean().default(true),
});
export type ListCreateInput = z.infer<typeof ListCreateSchema>;

export const ListAddItemSchema = MediaSnapSchema.extend({
  curatorNote: z.string().trim().max(280).default(""),
});
export type ListAddItemInput = z.infer<typeof ListAddItemSchema>;

export const NotificationPrefsUpdateSchema = z.object({
  notifyWatchlistDrops: z.boolean().optional(),
  notifyDailyDrops: z.boolean().optional(),
  notifyStreamingArrivals: z.boolean().optional(),
  browserPushEnabled: z.boolean().optional(),
  preferredLanguages: z.array(z.string().trim().min(2).max(5)).max(8).optional(),
  trackedRegions: z.array(z.string().trim().length(2).toUpperCase()).max(6).optional(),
});
export type NotificationPrefsUpdate = z.infer<typeof NotificationPrefsUpdateSchema>;

export interface NotificationPrefs {
  notifyWatchlistDrops: boolean;
  notifyDailyDrops: boolean;
  notifyStreamingArrivals: boolean;
  browserPushEnabled: boolean;
  preferredLanguages: string[];
  trackedRegions: string[];
}

export const FilmAlertUpsertSchema = z.object({
  movieId: z.number().int().positive(),
  title: z.string().trim().min(1).max(240),
  posterPath: z.string().max(240).nullable().default(null),
  releaseDate: z.string().max(24).nullable().default(null),
  targetRegion: z.string().trim().length(2).toUpperCase().default("NG"),
  channel: z.enum(["any", "streaming", "theatrical"]).default("any"),
});
export type FilmAlertUpsertInput = z.infer<typeof FilmAlertUpsertSchema>;

export interface FilmAlertItem extends FilmAlertUpsertInput {
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  movieId: number;
  kind: "dropped_today" | "streaming_live" | "watchlist_release" | "alert_triggered";
  title: string;
  body: string;
  posterPath: string | null;
  region: string;
  isRead: boolean;
  createdAt: string;
}

/* ============================================================================
 * 5. Taste Graph & Editorial Collections Types
 * ============================================================================ */
export interface TasteRecommendation {
  movie: MovieSummary;
  matchScore: number;
  reasons: string[];
}

export interface EditorialCollection {
  slug: string;
  title: string;
  subtitle: string;
  curator: string;
  essay: string;
  accentTag: string;
  movies: MovieSummary[];
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    requestId: string;
    issues?: { path: string; message: string }[];
  };
}
