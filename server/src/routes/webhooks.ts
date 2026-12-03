import { Hono } from "hono";
import { config } from "../lib/config.js";
import { safeEqual } from "../lib/crypto.js";
import type { Ctx } from "../services/core.js";
import { adapters } from "../channels/adapters.js";
import { handleInbound } from "../agent/orchestrator.js";

/**
 * Channel webhooks. Every request is verified against the RAW body before parsing.
 * Messages are processed after the 200 response (platforms expect a fast ack and retry otherwise);
 * duplicates are dropped by channel_events. In sandbox mode `?sync=1` processes inline for tests.
 */
export function webhookRoutes(getCtx: () => Ctx) {
  const app = new Hono();

  // Meta webhook verification handshake.
  app.get("/facebook", (c) => {
    const mode = c.req.query("hub.mode"), token = c.req.query("hub.verify_token") ?? "", challenge = c.req.query("hub.challenge") ?? "";
    if (mode === "subscribe" && config.facebook.verifyToken && safeEqual(token, config.facebook.verifyToken)) return c.text(challenge);
    return c.text("forbidden", 403);
  });

  for (const name of ["facebook", "zalo", "tiktok"] as const) {
    app.post(`/${name}`, async (c) => {
      const adapter = adapters[name];
      const raw = await c.req.text();
      if (raw.length > 512_000) return c.text("too large", 413);
      if (!adapter.verifySignature?.(raw, c.req.raw.headers)) return c.text("invalid signature", 401);
      let messages;
      try { messages = adapter.parse!(raw); } catch { return c.text("bad payload", 400); }
      const ctx = getCtx();
      const work = (async () => {
        const out = [];
        for (const m of messages) {
          try { out.push(await handleInbound(ctx, m)); } catch (e) { console.error(`[webhook:${name}]`, e); }
        }
        return out;
      })();
      if (config.channelSandbox && c.req.query("sync") === "1") {
        const results = await work;
        return c.json({ ok: true, processed: results.length, replies: results.flatMap((r) => r.replies.map((x) => ({ content: x.content, delivery_status: x.delivery_status, delivery_error: x.delivery_error }))) });
      }
      return c.json({ ok: true });
    });
  }
  return app;
}
