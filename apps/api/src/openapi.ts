export const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "MovieVerse 2.0 API",
    version: "2.0.0",
    description:
      "Dual-runtime (Cloudflare Workers Edge + Node.js) Cinema Discovery, Film Diary, Curated Lists & Explainable Taste-Vector API.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "mv_session",
      },
      csrfHeader: {
        type: "apiKey",
        in: "header",
        name: "X-CSRF-Token",
      },
    },
  },
  paths: {
    "/health": {
      get: { summary: "Liveness, runtime dialect, and TMDB gateway readiness" },
    },
    "/api/v1/auth/register": {
      post: { summary: "Register cinephile account and issue HttpOnly session + CSRF token" },
    },
    "/api/v1/auth/login": {
      post: { summary: "Authenticate with PBKDF2-SHA256 verification and issue session" },
    },
    "/api/v1/auth/demo": {
      post: { summary: "Launch isolated 1-click pre-seeded Cinephile Demo Sandbox" },
    },
    "/api/v1/auth/logout": {
      post: { summary: "Revoke server-side session row and clear cookie" },
    },
    "/api/v1/auth/me": {
      get: { summary: "Current authenticated session & viewer region" },
    },
    "/api/v1/auth/profile": {
      patch: { summary: "Update own profile (strictly ownership-scoped, zero IDOR)" },
    },
    "/api/v1/catalog/home": {
      get: { summary: "Spotlight, trending, now playing, top rated & editorial collections" },
    },
    "/api/v1/catalog/drops": {
      get: { summary: "Movies dropping today, recently released, and coming soon across any country or language" },
    },
    "/api/v1/catalog/discover": {
      get: { summary: "Search or filter films by query, genre, decade, minimum rating, and sort" },
    },
    "/api/v1/catalog/radar": {
      get: { summary: "6-territory live streaming availability radar across NG, US, GB, CA, FR, and ZA" },
    },
    "/api/v1/catalog/collections": {
      get: { summary: "Curated thematic repertory program archives" },
    },
    "/api/v1/catalog/calendar": {
      get: { summary: "Regional theatrical & streaming release calendar" },
    },
    "/api/v1/catalog/movies/{id}": {
      get: { summary: "Full film dossier, credits, trailer, recommendations & regional watch providers" },
    },
    "/api/v1/library/status": {
      get: { summary: "Fast set of user's watchlist, favorite, and diary movie IDs" },
    },
    "/api/v1/library/watchlist": {
      get: { summary: "List user's watchlist" },
      post: { summary: "Add or update watchlist entry" },
    },
    "/api/v1/library/favorites": {
      get: { summary: "List user's favorite films" },
      post: { summary: "Mark film as favorite" },
    },
    "/api/v1/library/diary": {
      get: { summary: "Chronological film diary entries" },
      post: { summary: "Log watched film with half-star rating, rewatch flag & notes" },
    },
    "/api/v1/library/diary/export.csv": {
      get: { summary: "Export film diary as RFC 4180 formula-safe Letterboxd CSV" },
    },
    "/api/v1/reviews/movie/{movieId}": {
      get: { summary: "Public reviews for a film (with spoiler flags)" },
    },
    "/api/v1/reviews": {
      post: { summary: "Publish or update own review for a film" },
    },
    "/api/v1/lists": {
      get: { summary: "User's personal lists and public community lists" },
      post: { summary: "Create ranked or unranked film list" },
    },
    "/api/v1/lists/{slug}": {
      get: { summary: "Fetch public or own private film list by slug" },
    },
    "/api/v1/taste": {
      get: { summary: "Explainable cosine-similarity taste recommendations & viewing analytics" },
    },
    "/api/v1/notifications": {
      get: { summary: "User's live release & streaming updates, preferences, and per-film alerts" },
    },
    "/api/v1/notifications/prefs": {
      patch: { summary: "Update user's release & streaming notification settings" },
    },
    "/api/v1/notifications/alerts": {
      post: { summary: "Subscribe to a release or streaming alert for a specific film" },
    },
  },
} as const;
