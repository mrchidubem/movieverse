import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { createNodeSqlitePort } from "./db/node-sqlite.js";
import { parseEnv } from "./env.js";

/**
 * Boot Door 1: Node.js / Docker Container Server (SPECIAL_3 §2.6).
 */
const env = parseEnv(process.env as Record<string, string | undefined>);
const db = createNodeSqlitePort(env.SQLITE_PATH);
const apiApp = createApp({ db, env });

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const webDist = resolve(__dirname, "../../web/dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

serve(
  {
    port: env.PORT,
    fetch: async (req) => {
      const url = new URL(req.url);
      const isApi =
        url.pathname.startsWith("/api/") ||
        url.pathname === "/health" ||
        url.pathname === "/openapi.json";

      if (isApi || !existsSync(webDist)) {
        return apiApp.fetch(req);
      }

      const rel = url.pathname.replace(/^\/+/, "");
      let filePath = join(webDist, rel || "index.html");
      if (!filePath.startsWith(webDist)) {
        return new Response("Forbidden", { status: 403 });
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = join(webDist, "index.html");
      }
      const ext = extname(filePath);
      return new Response(readFileSync(filePath), {
        status: 200,
        headers: {
          "Content-Type": MIME[ext] || "application/octet-stream",
        },
      });
    },
  },
  (info) => {
    console.log(
      `MovieVerse 2.0 [node-sqlite] listening on http://localhost:${info.port} (TMDB live=${Boolean(env.TMDB_API_KEY)})`
    );
  }
);
