import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { ZodError } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ROOT, config } from "./lib/config.js";
import { safeEqual } from "./lib/crypto.js";
import type { Ctx } from "./services/core.js";
import { publicRoutes } from "./routes/public.js";
import { adminRoutes } from "./routes/admin.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { tick } from "./services/jobs.js";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};
/** Only these parts of the repository are web-visible (never server code, .env, docs or the database). */
const PUBLIC_DIRS = ["css", "js", "assets", "data", "widget"];
const PUBLIC_FILES = ["index.html", "privacy.html", "robots.txt", "sitemap.xml", "favicon.ico"];

async function sendFile(file: string, cache = "no-cache") {
  try {
    const buf = await readFile(file);
    return new Response(buf, { headers: { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": cache } });
  } catch { return null; }
}

export function createApp(getCtx: () => Ctx) {
  const app = new Hono();

  app.onError((err, c) => {
    if (err instanceof ZodError) return c.json({ error: "invalid_request", issues: err.issues.slice(0, 5).map((i) => ({ path: i.path.join("."), message: i.message })) }, 400);
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
    if (err instanceof SyntaxError) return c.json({ error: "invalid JSON" }, 400);
    console.error("[http] unhandled", err);
    return c.json({ error: "internal_error" }, 500);
  });

  app.get("/healthz", async (c) => {
    await getCtx().db.query("SELECT 1");
    return c.json({ ok: true, db: getCtx().db.driver, ai: config.aiMode });
  });

  app.route("/api/public", publicRoutes(getCtx));
  app.route("/api/admin", adminRoutes(getCtx));
  app.route("/webhooks", webhookRoutes(getCtx));

  /** Cron entry point for serverless hosts (no in-process timer). */
  app.post("/api/jobs/tick", async (c) => {
    if (!config.jobsSecret || !safeEqual(c.req.header("x-jobs-secret") ?? "", config.jobsSecret)) return c.json({ error: "forbidden" }, 403);
    return c.json(await tick(getCtx()));
  });

  // Admin single-page app (built by Vite into admin/dist).
  const adminDist = path.join(ROOT, "admin", "dist");
  app.use("/admin/*", secureHeaders({
    contentSecurityPolicy: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"], fontSrc: ["'self'", "https://fonts.gstatic.com"], imgSrc: ["'self'", "data:"], connectSrc: ["'self'"], frameAncestors: ["'none'"] },
    xFrameOptions: "DENY", referrerPolicy: "same-origin",
  }));
  app.get("/admin", (c) => c.redirect("/admin/"));
  app.get("/admin/*", async (c) => {
    const rel = c.req.path.replace(/^\/admin\/?/, "");
    if (rel.startsWith("assets/")) {
      const f = path.join(adminDist, path.normalize(rel));
      if (f.startsWith(adminDist)) { const r = await sendFile(f, "public, max-age=31536000, immutable"); if (r) return r; }
      return c.notFound();
    }
    const r = await sendFile(path.join(adminDist, "index.html"));
    return r ?? c.text("Admin UI not built yet: run `npm run build:admin`.", 503);
  });

  // The existing recruitment website (unchanged static files).
  app.get("/*", async (c) => {
    let rel = decodeURIComponent(c.req.path).replace(/^\/+/, "");
    if (rel === "") rel = "index.html";
    const top = rel.split("/")[0];
    if (!(PUBLIC_FILES.includes(rel) || (PUBLIC_DIRS.includes(top) && rel.includes("/")))) return c.notFound();
    const f = path.resolve(ROOT, rel);
    if (!f.startsWith(ROOT + path.sep)) return c.notFound();
    const r = await sendFile(f);
    if (r) { r.headers.set("X-Content-Type-Options", "nosniff"); r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin"); }
    return r ?? c.notFound();
  });
  return app;
}
