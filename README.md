# MovieVerse 2.0

**Cinema discovery, explainable taste-vector recommendations, film diary, and curated repertory archives** — engineered as a unified TypeScript monorepo that runs identically on **Cloudflare Workers + D1** at the edge and **Node.js 22 + SQLite WAL** in containers.

Live edge deployment: **https://movieverse.josephokafor.workers.dev**

---

## Architecture & Engineering Highlights

| Layer | Implementation |
|---|---|
| **Frontend (`apps/web`)** | React 19, TypeScript, Vite, Tailwind v4 + W3C Semantic Tokens (`tokens.css` — *Archival Paper* Light & *Screening Room* Dark), `Ctrl+K` Command Palette, 3-layer adaptive window classes (`1440px` desktop, `820px` tablet, `<768px` 5-tab persistent mobile bar), WCAG 2.2 AA verified |
| **API (`apps/api`)** | Hono + Zod boundary schemas (`packages/shared`), OpenAPI 3.1 contract at `/openapi.json`, deterministic JSON error envelopes with `X-Request-Id` |
| **Dual Boot Doors** | `src/worker.ts` (Cloudflare Workers + D1 + SPA `ASSETS`) and `src/node.ts` (`@hono/node-server` + Node 22 native `node:sqlite` WAL) sharing one `DatabasePort` |
| **Security Gauntlet** | `PBKDF2-SHA256` (`100,000` WebCrypto iterations), `SHA-256` hashed server-side `sessions` table in `HttpOnly; SameSite=Lax` cookies, constant-time `X-CSRF-Token` enforcement on mutations, strict ownership guards (`0` IDOR), SQLite/D1 sliding rate limiter, strict CSP, and RFC 4180 CSV formula-injection neutralization |
| **Resilient TMDB Proxy** | Server-side `TMDB_API_KEY` gateway (never exposed to browser bundles) with 2-tier Stale-While-Revalidate caching (bounded isolate LRU + SQLite `catalog_cache`) and a 20-film Archival Seed fallback |
| **Explainable Taste Engine** | Computes normalized genre, decade, and director cosine-similarity vectors from your diary ratings and favorites, returning human-readable match provenance on every recommended film |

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
npm test             # Vitest integration, security (CSRF, IDOR, rate-limit, CSV injection), cache & taste suite
npm run build        # Production Vite bundle -> apps/web/dist
npm run deploy       # Deploy unified Worker + SPA + D1 to Cloudflare Edge
```
