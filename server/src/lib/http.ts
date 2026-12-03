import type { Context } from "hono";
import { getConnInfo } from "@hono/node-server/conninfo";
import { config } from "./config.js";
import { HTTPException } from "hono/http-exception";
export const badRequest = (msg: string) => new HTTPException(400, { message: msg });
export const forbidden = (msg = "forbidden") => new HTTPException(403, { message: msg });
export const notFound = (msg = "not found") => new HTTPException(404, { message: msg });

/** Tiny in-memory fixed-window rate limiter (per process). Use a shared store if you run several instances. */
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) { buckets.set(key, { n: 1, reset: now + windowMs }); return true; }
  b.n++;
  if (buckets.size > 50_000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  return b.n <= limit;
}


/**
 * Client IP for rate limiting. X-Forwarded-For is only trusted when TRUST_PROXY=true (app behind one
 * reverse proxy, e.g. Render/Fly/nginx) and then the RIGHT-most entry — the one the proxy appended —
 * is used, because the left-most entries are supplied by the client and can be spoofed.
 */
export function clientIp(c: Context): string {
  if (config.trustProxy) {
    const parts = (c.req.header("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  try { return getConnInfo(c).remote.address ?? "unknown"; } catch { return "unknown"; }
}
