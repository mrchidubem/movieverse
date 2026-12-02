import { createApp } from "./app.js";
import { createD1DatabasePort } from "./db/port.js";
import { parseEnv } from "./env.js";

/**
 * Boot Door 2: Cloudflare Workers Edge + D1 + Static SPA Assets (SPECIAL_3 §2.6).
 */
export interface WorkerBindings {
  DB: D1Database;
  ASSETS: Fetcher;
  NODE_ENV?: string;
  APP_ORIGIN?: string;
  SESSION_SECRET?: string;
  TMDB_API_KEY?: string;
}

export default {
  async fetch(request: Request, bindings: WorkerBindings): Promise<Response> {
    const url = new URL(request.url);
    const isApi =
      url.pathname.startsWith("/api/") ||
      url.pathname === "/health" ||
      url.pathname === "/openapi.json";

    if (!isApi && bindings.ASSETS) {
      const assetRes = await bindings.ASSETS.fetch(request);
      const ct = assetRes.headers.get("content-type") || "";
      if (ct.includes("text/html")) {
        const headers = new Headers(assetRes.headers);
        headers.set("Cache-Control", "no-cache, must-revalidate");
        return new Response(assetRes.body, {
          status: assetRes.status,
          headers,
        });
      }
      return assetRes;
    }

    const env = parseEnv({
      NODE_ENV: bindings.NODE_ENV || "production",
      APP_ORIGIN: bindings.APP_ORIGIN || url.origin,
      SESSION_SECRET: bindings.SESSION_SECRET,
      TMDB_API_KEY: bindings.TMDB_API_KEY || "",
    });
    const db = createD1DatabasePort(bindings.DB);
    const app = createApp({ db, env, secureCookies: url.protocol === "https:" });
    return app.fetch(request);
  },
};
