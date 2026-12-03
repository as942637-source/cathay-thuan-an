import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { config } from "./lib/config.js";
import { bootstrap } from "./services/bootstrap.js";
import { tick } from "./services/jobs.js";

const ctx = await bootstrap();
const app = createApp(() => ctx);

if (config.jobsIntervalMinutes > 0) {
  const run = () => tick(ctx).then((r) => {
    if (r.followUps || r.retention.noConsent || r.retention.withdrawn || r.retention.expired) console.log("[jobs]", JSON.stringify(r));
  }).catch((e) => console.error("[jobs] failed", e));
  setTimeout(run, 10_000);
  setInterval(run, config.jobsIntervalMinutes * 60_000).unref();
}

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Cathay Career AI listening on http://localhost:${info.port}  (db: ${ctx.db.driver}, ai: ${config.aiMode}, office: ${ctx.office.code})`);
  console.log(`  site  → http://localhost:${info.port}/\n  admin → http://localhost:${info.port}/admin/`);
});

for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, async () => { await ctx.db.close().catch(() => undefined); process.exit(0); });
