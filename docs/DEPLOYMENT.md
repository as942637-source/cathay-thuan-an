# Deployment

The system is one Node 22 process plus PostgreSQL. It serves the existing site, the chat widget, the webhooks and the dashboard from one domain.

## Option A (recommended): managed Node host + Supabase

| Piece | Suggested service | Notes |
|---|---|---|
| App | Render (Web Service), Railway, or Fly.io | A region close to Vietnam: Singapore. Requires an always-on instance (webhooks + job timer); a free sleeping tier is **not** suitable. |
| Database | Supabase (Singapore) | Use the **Session pooler** connection string as `DATABASE_URL`. PITR backups on paid plans. |
| Domain / TLS | The host's managed TLS, plus a CNAME from your domain | Webhooks require HTTPS. |

**Steps:**

1. **Create the database.** Create a Supabase project in the Singapore region and copy the Session pooler URI.
2. **Create the web service** from this repository, with:
   - Build: `npm ci && npm run build`
   - Start: `npm start` (runs `node server/dist/index.js`)
   - Health check: `/healthz`
3. **Set the environment variables** from [`ENVIRONMENT_VARIABLES.md`](ENVIRONMENT_VARIABLES.md). At minimum:
   ```
   NODE_ENV=production
   PUBLIC_BASE_URL=https://<your-domain>
   DATABASE_URL=postgresql://...
   TRUST_PROXY=true
   CHANNEL_SANDBOX=false
   ADMIN_EMAIL, ADMIN_PASSWORD   (first start only)
   JOBS_SECRET=<random>
   ```
   Add `ANTHROPIC_API_KEY` when you are ready to switch from the scripted assistant to Claude.
4. **Deploy.** Migrations run automatically on start-up. Log in at `https://<domain>/admin/`, then remove `ADMIN_PASSWORD` from the environment.
5. **In the dashboard:**
   - Review and approve the knowledge-base documents. Policy documents stay `pending_review` until official text is entered.
   - Set the interview days and times.
   - Create campaigns.
6. **Connect the channels** one at a time, following [`CHANNEL_INTEGRATION.md`](CHANNEL_INTEGRATION.md).

## Option B: single VPS (PGlite, no separate database)

This suits a pilot. The database lives in `DATA_DIR` on the VPS disk.

```bash
git clone … && cd cathay-thuan-an
npm ci && npm run build
cp .env.example .env   # edit: NODE_ENV=production, DATA_DIR=/var/lib/cathay/pglite, TRUST_PROXY=true …
node server/dist/index.js        # run under systemd or pm2
```

- Put Caddy or nginx in front for TLS: `reverse_proxy localhost:8787`.
- **Backups.** Stop the service, or take a filesystem snapshot, and copy `DATA_DIR` daily to off-site storage. Test a restore.
- **Limits.** PGlite supports a single process only. Move to Postgres or Supabase before scaling out.

## The static site on its own (GitHub Pages)

The site still works as a static site. Without the API, the chat widget detects that it is missing and stays hidden. To run chat on the same pages, serve the site from the Node server (options A or B) and point the domain at it.

If the static site must stay on GitHub Pages and only the API runs elsewhere:
- set `<script src="widget/cathay-chat.js" data-api="https://api.<domain>" defer>`;
- add that origin to the page CSP `connect-src`;
- add CORS for that origin on `/api/public/*`. This is not enabled by default.

## Scheduled jobs

- **Single instance.** The default `JOBS_INTERVAL_MINUTES=15` runs retention and the follow-up rule in-process.
- **Several instances, or a sleeping host.** Set `JOBS_INTERVAL_MINUTES=0` and call this from a cron (host cron, GitHub Actions or cron-job.org):
  ```
  curl -X POST -H "X-Jobs-Secret: $JOBS_SECRET" https://<domain>/api/jobs/tick
  ```

## Operations

| Task | How |
|---|---|
| Create or reset an admin | `npm run admin:create -- --email allen@… --name Allen` (prompts for the password) |
| Run migrations manually | `npm run migrate` |
| Seed the starter knowledge base | Automatic when the KB is empty; `npm run kb:seed` |
| Monitoring | Health check `/healthz`; the host's log stream. Errors are logged with `[webhook:*]` and `[agent]` prefixes. Add an uptime monitor, for example UptimeRobot on `/healthz`. |
| Backups | Supabase PITR, or a nightly `pg_dump "$DATABASE_URL" > backup.sql` kept encrypted off-site for 30 days. Test a restore every quarter. |
| Updates | `git pull && npm ci && npm run build`, then restart. Migrations are applied on start. |
| Logs and personal data | Application logs contain no message text, only IDs and errors. Keep host log retention short (≤30 days). |
