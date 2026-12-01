# MovieVerse 3.0

**Enterprise cinema intelligence, 6-territory streaming availability radar, 6-axis SVG taste OS, and SHA-256 sealed film ballots** — engineered as a unified TypeScript monorepo that runs identically on **Cloudflare Workers + D1** at the edge and **Node.js 22 + SQLite WAL** in containers.

Live edge deployment: **https://movieverse.josephokafor.workers.dev**

---

## Architecture & Engineering Highlights

| Layer | Implementation |
|---|---|
| **Enterprise Workspace OS (`apps/web`)** | React 19, TypeScript, Vite, Tailwind v4 + W3C Semantic Tokens (`tokens.css` — *Cool Architectural Porcelain* Light `#F2F4F8` & *Slate-Obsidian Control Room* Dark `#080C14`, *Deep Signal Cobalt* `#1D3F94`), self-hosted `Inter Variable` + `JetBrains Mono Variable`, collapsible `244px ↔ 64px` sidebar (`[` shortcut), non-destructive `460px` Split Film Inspector, dual `Poster Matrix ↔ Telemetry Table` views, and 5-tab persistent mobile bar (`< 768px`), WCAG 2.2 AA verified across 11 routes |
| **API (`apps/api`)** | Hono + Zod boundary schemas (`packages/shared`), OpenAPI 3.1 contract at `/openapi.json`, deterministic JSON error envelopes with `X-Request-Id` |
| **Dual Boot Doors** | `src/worker.ts` (Cloudflare Workers + D1 + SPA `ASSETS`) and `src/node.ts` (`@hono/node-server` + Node 22 native `node:sqlite` WAL) sharing one `DatabasePort` |
| **6-Territory Streaming Radar** | Compares live SVOD subscription, rental/buy, and theatrical release windows across `NG`, `US`, `GB`, `CA`, `FR`, and `ZA` while keeping `TMDB_API_KEY` strictly server-side behind a 2-tier Stale-While-Revalidate cache + 20-film Archival Seed fallback |
| **6-Axis SVG Taste OS** | Computes normalized genre, decade, and director cosine-similarity vectors from your diary ratings and favorites, rendering a custom 6-axis SVG radar polygon, 16-week screening cadence heatmap, half-star score distribution, and explainable match reasons |
| **Security & SHA-256 Ballot Seals** | `PBKDF2-SHA256` (`100,000` WebCrypto iterations), `SHA-256` hashed server-side `sessions` table in `HttpOnly; SameSite=Lax` cookies, constant-time `X-CSRF-Token` enforcement, strict ownership guards (`0` IDOR), SQLite/D1 sliding rate limiter, browser-verifiable `SHA-256` ranked ballot seals, and RFC 4180 CSV formula-injection neutralization |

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
npm test             # 10/10 Vitest integration, security, 6-territory radar & SHA-256 ballot seal suite
npm run build        # Production Vite bundle -> apps/web/dist
npm run deploy       # Deploy unified Worker + SPA + D1 to Cloudflare Edge
```
