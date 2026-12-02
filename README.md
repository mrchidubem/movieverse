# MovieVerse

**Find a film, see where to watch it, and hear the day it arrives.** Search the world's catalogue, see what dropped today in 25 countries and 15 languages, open a film straight on the service that streams it, and turn on an alert for anything not out yet.

**[Open MovieVerse](https://movieverse.josephokafor.workers.dev)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screens/movieverse-home-dark.webp">
  <img alt="MovieVerse's home page: what's new and trending" src="docs/screens/movieverse-home-light.webp" width="100%">
</picture>

## What it does

- **Same-day release drops** for 25 countries, with a window that widens for smaller-language markets such as Yoruba, Igbo and Hausa so they never come up empty.
- **Where to watch, per country:** subscription, free, rent, buy or cinema, each opening the film directly on that service. When it isn't streaming yet, it says so and offers an alert.
- **Release alerts and a notification centre**, without duplicates.
- **A film diary, lists and a taste profile** built from your own ratings.

<p>
  <img alt="A film's page" src="docs/screens/movieverse-dossier-light.webp" width="66%">
  <img alt="MovieVerse on a phone" src="docs/screens/movieverse-phone-light.webp" width="22%">
</p>

## Engineering

| | |
|:--|:--|
| **One codebase, two runtimes** | The same Hono API runs on Cloudflare Workers with D1, and on Node 22 with SQLite, behind one database interface. |
| **The API key stays on the server** | The film catalogue is fetched server-side, cached, and backed by a small built-in catalogue if the provider is down. |
| **Accounts done carefully** | Passwords hashed with PBKDF2-SHA256 (100,000 iterations); sessions stored hashed and sent only in HttpOnly cookies; every change checks a CSRF token and who owns the list. |
| **A typed contract** | Zod schemas shared by the API and the web app, and an OpenAPI 3.1 description at `/openapi.json`. |

## Run it locally

Requires **Node.js 22.5+** (`node:sqlite` is built into Node 22).

```bash
npm install
cp apps/api/.env.example apps/api/.env   # Optional: add TMDB_API_KEY for live TMDB catalog
npm run dev:api                          # http://localhost:8788 (API + SQLite WAL)
npm run dev:web                          # http://localhost:5173 (Vite React SPA)
```

## Checks

```bash
npm run typecheck    # Strict TypeScript across @movieverse/shared, @movieverse/api, and @movieverse/web
npm test             # 12 tests: security, ownership checks, caching, drops, alerts and notifications
npm run build        # Production Vite bundle -> apps/web/dist
npm run deploy       # Deploy unified Worker + SPA + D1 to Cloudflare Edge
```
