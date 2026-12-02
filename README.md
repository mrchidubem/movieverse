# MovieVerse

**Global cinema search, same-day release drops in 25 countries and 15 languages, direct "how to watch" links, personal release alerts, a half-star film diary, curated lists, and explainable taste recommendations** — engineered as a unified TypeScript monorepo that runs identically on **Cloudflare Workers + D1** at the edge and **Node.js 22 + SQLite WAL** in containers.

Live edge deployment: **https://movieverse.josephokafor.workers.dev**

---

## Architecture & Engineering Highlights

| Layer | Implementation |
|---|---|
| **Calm Cinema UI (`apps/web`)** | React 19, TypeScript, Vite, Tailwind v4 + W3C Semantic Tokens (`tokens.css` — *Gallery Stone* Light `#F7F7F5` & *Velvet Screening Room* Dark `#0B0D11`), self-hosted `Inter Variable` + `JetBrains Mono Variable`, frosted Horizon Navigation, borderless `2:3` poster shelves, native mobile snap rails, Quick-Preview drawer, and 5-tab mobile dock (`< 960px`), WCAG 2.2 AA verified across 11 routes |
| **API (`apps/api`)** | Hono + Zod boundary schemas (`packages/shared`), OpenAPI 3.1 contract at `/openapi.json`, deterministic JSON error envelopes with `X-Request-Id` |
| **Dual Boot Doors** | `src/worker.ts` (Cloudflare Workers + D1 + SPA `ASSETS`) and `src/node.ts` (`@hono/node-server` + Node 22 native `node:sqlite` WAL) sharing one `DatabasePort` |
| **Global Search & Daily Drops** | `⌘K` / `/` search across TMDB's worldwide catalogue with poster previews and release status; `GET /api/v1/catalog/drops?region=&language=` returns *Just Dropped* (last 14 days) and *Coming Soon* (next 45 days) for 25 markets with no vote-count floor, adaptively widening the window for low-volume languages (Yoruba, Swahili, Igbo…) |
| **Direct How-to-Watch (25 Countries)** | Subscription, free/ad-supported, rent/buy and cinema showtimes per country with official provider logos, each opening the film directly on that platform; date-aware fallbacks ("Coming Dec 18", "In cinemas", "Not streaming") — never a misleading label |
| **Release Alerts & Notification Center** | D1 tables `notification_prefs`, `film_alerts`, `notifications`; per-film *Notify Me*, daily-drop and watchlist-release reconciliation with `(user_id, dedupe_key)` uniqueness, unread state, and CSRF-guarded settings (`/api/v1/notifications/*`) |
| **6-Country Where to Watch Grid** | Side-by-side streaming comparison across `NG`, `US`, `GB`, `CA`, `FR`, and `ZA` while keeping `TMDB_API_KEY` strictly server-side behind a 2-tier Stale-While-Revalidate cache + 20-film Archival Seed fallback |
| **Taste Profile & SVG Signature** | Computes normalized genre, decade, and director cosine-similarity vectors from your diary ratings and favorites, rendering a custom 6-axis SVG genre signature, 16-week viewing rhythm, rating curve, and explainable match reasons |
| **Security & List Integrity** | `PBKDF2-SHA256` (`100,000` WebCrypto iterations), `SHA-256` hashed server-side `sessions` table in `HttpOnly; SameSite=Lax` cookies, constant-time `X-CSRF-Token` enforcement, strict ownership guards (`0` IDOR), SQLite/D1 sliding rate limiter, browser-verifiable `SHA-256` list seals, and RFC 4180 CSV formula-injection neutralization |

---

## Quick Start (Local Development — Zero External Daemons Required)

Requires **Node.js 22.5+** (`node:sqlite` is built into Node 22).

```bash
npm install
cp apps/api/.env.example apps/api/.env   # Optional: add TMDB_API_KEY for live TMDB catalog
npm run dev:api                          # http://localhost:8788 (API + SQLite WAL)
npm run dev:web                          # http://localhost:5173 (Vite React SPA)
```

## Verification & Build Commands

```bash
npm run typecheck    # Strict TypeScript across @movieverse/shared, @movieverse/api, and @movieverse/web
npm test             # 12/12 Vitest suite: security, CSRF/IDOR, caching, drops, alerts & notifications, SHA-256 list seals
npm run build        # Production Vite bundle -> apps/web/dist
npm run deploy       # Deploy unified Worker + SPA + D1 to Cloudflare Edge
```
