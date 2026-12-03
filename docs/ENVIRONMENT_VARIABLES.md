# Environment variables

All configuration is read on the **server** (`server/src/lib/config.ts`). Nothing here is ever sent to the browser.
Set the variables in your host's dashboard, or put them in a `.env` file at the repository root. `.env` is git-ignored, and real environment variables override it. Template: [`.env.example`](../.env.example).

Legend: **Secret** means it must only live in the host's secret store. **Req.** means required in production.

## Server

| Variable | Default | Req. | Secret | Meaning |
|---|---|---|---|---|
| `NODE_ENV` | `development` | ✔ | | Set `production` in production. This turns on secure cookies, and channels are no longer sandboxed by default. |
| `PORT` | `8787` | | | HTTP port. |
| `PUBLIC_BASE_URL` | `http://localhost:8787` | ✔ | | Public URL. Used in links sent to candidates, such as the privacy notice. |
| `TRUST_PROXY` | `false` | | | Set `true` only when the app is behind exactly **one** reverse proxy that sets `X-Forwarded-For`. The right-most entry is then used as the client IP for rate limiting. |
| `OFFICE_CODE` / `OFFICE_NAME` | `thuan-an` / `Cathay Life Thuận An` | | | Office record that is created on first start. |

## Database

| Variable | Default | Req. | Secret | Meaning |
|---|---|---|---|---|
| `DATABASE_URL` | empty | ✔ prod | ✔ | Postgres connection string, for example the Supabase **Session pooler** URI. When empty, the embedded PGlite database is used. |
| `DATA_DIR` | `.data/pglite` | | | PGlite data folder. Only used when `DATABASE_URL` is empty. It must be on a persistent disk. |

## Admin bootstrap

| Variable | Default | Secret | Meaning |
|---|---|---|---|
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | empty / empty / `Allen` | ✔ (password) | Creates the first **super admin**, and only when the office has no admin yet. Remove `ADMIN_PASSWORD` after the first start, or use `npm run admin:create` instead. |
| `ADMIN_NEW_PASSWORD` | empty | ✔ | Read only by `npm run admin:create`, for non-interactive password resets. |

## AI

| Variable | Default | Secret | Meaning |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | empty | ✔ | Claude API key. Without it, the system uses the offline scripted assistant. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | | Model ID. |
| `ANTHROPIC_EFFORT` | `low` | | `low` / `medium` / `high`. Higher means better reasoning but slower and more expensive. |
| `AI_MODE` | `claude` if a key is set, else `mock` | | Force `mock` for demos or tests even when a key is present. |

## Channels

When a channel has no credentials, it stays **sandbox** (if `CHANNEL_SANDBOX=true`) or **off**. In both cases it never reports a message as sent. See [CHANNEL_INTEGRATION.md](CHANNEL_INTEGRATION.md).

| Variable | Default | Secret | Meaning |
|---|---|---|---|
| `CHANNEL_SANDBOX` | `true` unless `NODE_ENV=production` | | Accept test webhooks without signatures and mark outgoing messages as `mock`. **Must be `false` in production.** |
| `ZALO_APP_ID`, `ZALO_OA_SECRET_KEY` | empty | ✔ (secret key) | Webhook signature verification. |
| `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_REFRESH_TOKEN`, `ZALO_APP_SECRET` | empty | ✔ | Sending consultation messages. The access token lasts about 25 hours; refresh is not automated yet (see PENDING). |
| `ZALO_WINDOW_HOURS` | `48` | | Free reply window after the user's last message. Check it against your OA package. |
| `FB_APP_SECRET`, `FB_VERIFY_TOKEN`, `FB_PAGE_ACCESS_TOKEN` | empty | ✔ | Messenger webhook (X-Hub-Signature-256) and the Send API. |
| `FB_GRAPH_VERSION` | `v26.0` | | Graph API version. |
| `FB_WINDOW_HOURS` | `24` | | Standard messaging window. |
| `FB_HUMAN_AGENT_ENABLED` | `false` | | Set `true` **only after** Meta approves the Human Agent permission. Manager replies can then go out up to 7 days after the user's last message. |
| `TIKTOK_APP_SECRET`, `TIKTOK_ACCESS_TOKEN`, `TIKTOK_BUSINESS_ID` | empty | ✔ | Reserved. TikTok Business Messaging is partner-gated, so the adapter stays sandbox-only. |
| `TIKTOK_WINDOW_HOURS` | `48` | | |
| `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN` | empty | ✔ | Threads **publishing** only. There is no DM bot. |

## Privacy, jobs, limits

| Variable | Default | Secret | Meaning |
|---|---|---|---|
| `RETENTION_DAYS` | `365` | | Inactive candidates without talent-pool consent are deleted after this many days. Joined candidates are kept. |
| `CONSENT_TEXT_VERSION` | `2026-12-v1` | | Stored with every consent record. Change it whenever the privacy notice text changes. |
| `JOBS_INTERVAL_MINUTES` | `15` | | In-process job timer (retention, follow-up rule). `0` turns it off; then call `POST /api/jobs/tick` from cron. |
| `JOBS_SECRET` | empty | ✔ | Required header value `X-Jobs-Secret` for `POST /api/jobs/tick`. |
| `CHAT_RATE_LIMIT_PER_MINUTE` | `20` | | Chat messages per visitor per minute. Public POSTs per IP are 3× this. |
| `LOGIN_RATE_LIMIT` | `10` | | Login attempts per 15 minutes, counted per IP and per e-mail. |
