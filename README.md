# MovieVerse

**Find a film, see where to watch it, and hear the day it arrives.** Search the world's catalogue, see what dropped today in 25 countries and 15 languages, open a film straight on the service that streams it, and turn on an alert for anything not out yet.

**[Open MovieVerse](https://movieverse.josephokafor.workers.dev)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screens/movieverse-home-dark.webp">
  <img alt="MovieVerse's home page: what's new and trending" src="docs/screens/movieverse-home-light.webp" width="100%">
</picture>

## What it does

- **Same-day release drops** for 25 countries, with a window that widens for smaller-language markets such as Yorùbá, Igbo and Hausa so they never come up empty.
- **Where to watch, per country:** subscription, free, rent, buy or cinema, each opening the film directly on that service.
- **Release alerts and a notification centre**, without duplicates.
- **A film diary, lists and a taste profile** built from your own ratings, with recommendations that explain themselves.

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screens/movieverse-dossier-dark.webp">
    <img alt="A film's page" src="docs/screens/movieverse-dossier-light.webp" width="66%">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screens/movieverse-phone-dark.webp">
    <img alt="MovieVerse on a phone" src="docs/screens/movieverse-phone-light.webp" width="22%">
  </picture>
</p>

## Engineering

| Promise | How it is kept |
|:--|:--|
| **One codebase, two runtimes** | The same Hono API runs on Cloudflare Workers with D1, and on Node 22 with SQLite, behind one database interface. |
| **The API key stays on the server** | The film catalogue is fetched server-side with two-tier stale-while-revalidate caching, and the default country comes from Cloudflare's edge, not a third-party tracker. |
| **Accounts done carefully** | PBKDF2-SHA256 password hashes, sessions stored hashed in HttpOnly cookies, a CSRF token on every change, and ownership checks on all user data. |
| **A typed contract** | Zod schemas shared by the API and the web app, and an OpenAPI 3.1 description. |

**Stack:** React, TypeScript, Vite, Tailwind CSS, Hono, Zod, Cloudflare Workers, D1, Node.js, SQLite, Vitest, Playwright.

## Source code

The code lives in a private repository. I'm glad to walk an engineering team through it, live and in detail.

**[mrchidubem8@gmail.com](mailto:mrchidubem8@gmail.com)** · [Portfolio](https://portfolio.josephokafor.workers.dev) · [LinkedIn](https://www.linkedin.com/in/dubicventures)
