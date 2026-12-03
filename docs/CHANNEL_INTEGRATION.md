# Channel integration

All channels share one adapter interface (`server/src/channels/types.ts`):

- `verifySignature(rawBody, headers)`
- `parse(rawBody) → InboundMessage[]`
- `send(userId, text, {lastInboundAt, fromHuman}) → { status, externalId?, error? }`
- `status() → { mode: live | sandbox | off, configured, missing[], notes[] }`

The dashboard's **Settings → Channels** panel shows the `status()` of every adapter. A channel is shown as **live only when every credential is present**.

**Delivery statuses, stored per message:**

| Status | Meaning |
|---|---|
| `stored` | Website. The widget fetches it. |
| `sent` | The platform accepted the message (its message ID is stored). |
| `mock` | Sandbox mode. Nothing was sent. |
| `not_configured` | No credentials. Nothing was sent. |
| `blocked_policy` | Outside the platform's messaging window. Nothing was sent; Allen must reply by another route. |
| `failed` | The platform returned an error, which is stored. |

## Research status (as of 2026-12)

Many official developer pages could not be fetched from the build environment. **VERIFIED** means it was confirmed from an official page. **SNIPPET** means it comes from official search-result snippets or secondary sources. **UNVERIFIED** means it must be checked in the developer console before going live.

| Topic | Finding | Status |
|---|---|---|
| Facebook Graph API version | v26.0 is current (2026-07-29) | SNIPPET |
| Messenger standard window | Free replies within 24 h of the user's last message | VERIFIED (long-standing policy) |
| Messenger `HUMAN_AGENT` tag | Lets a human reply up to 7 days later. Requires the *Human Agent* permission through App Review. | SNIPPET |
| Messenger permissions | `pages_messaging`, plus App Review / Advanced Access to message people who aren't app testers | VERIFIED |
| Messenger webhook signature | `X-Hub-Signature-256: sha256=HMAC(app_secret, raw body)` | VERIFIED |
| Zalo OA packages | Since 2026-06-01, OA packages are paid tiers, and OpenAPI is available from the "Tăng trưởng" (Growth) tier | SNIPPET |
| Zalo ZBS templates | Template (ZNS/ZBS) messages since 2026-01-01 need template approval and are charged per message | SNIPPET |
| Zalo consultation window | Free "tư vấn" messages within a limited window after the user interacts (48 h assumed; configurable with `ZALO_WINDOW_HOURS`) | UNVERIFIED |
| Zalo token refresh | `POST https://oauth.zaloapp.com/v4/oa/access_token` with `grant_type=refresh_token`. The access token lasts about 25 h; the refresh token is single-use. | SNIPPET |
| Zalo webhook signature | `X-ZEvent-Signature: mac=sha256(appId + body + timestamp + OASecretKey)` | UNVERIFIED |
| Zalo send endpoint | `POST https://openapi.zalo.me/v3.0/oa/message/cs` | UNVERIFIED |
| TikTok Business Messaging | Partner-gated / allow-listed; availability in Vietnam unconfirmed | SNIPPET |
| Threads API | Publishing only: create a container, then publish. 250 posts / 24 h, 500 characters. **No general DM bot API.** | SNIPPET |

## Zalo Official Account

**Needed from Allen:**
1. A verified Zalo OA for the office.
2. An OA package that includes OpenAPI.
3. A Zalo app linked to the OA (App ID, App Secret, OA Secret Key).
4. OA access and refresh tokens from the OAuth flow.

**Setup.**
- Webhook URL: `https://<domain>/webhooks/zalo`, with the `user_send_text` event enabled.
- Set `ZALO_APP_ID`, `ZALO_OA_SECRET_KEY`, `ZALO_OA_ACCESS_TOKEN`, `ZALO_OA_REFRESH_TOKEN` and `ZALO_APP_SECRET`.

**Behaviour.**
- A new follower is asked for consent with a fixed message. They reply `ĐỒNG Ý` to continue.
- Replies go out only inside the consultation window; outside it the status is `blocked_policy`.

**Allen's notifications.**
- Allen follows the OA from a personal Zalo account, finds that Zalo user ID (it appears in the dashboard's conversation list when Allen messages the OA), and saves it under **My account → Zalo ID**.
- Notifications then use the same consultation API, so they only arrive while Allen's window is open. Otherwise the dashboard is the source of truth and the notification shows `zalo_status = failed / blocked`. It is never faked.

**Not done yet.** Automatic token refresh. Today the access token must be renewed manually, about once a day. See PENDING.

## Facebook Messenger

**Needed.** A Facebook Page, a Meta app with the Messenger product, `pages_messaging` with App Review, a Page access token, and the app secret.

**Setup.**
- Callback URL: `https://<domain>/webhooks/facebook`.
- Verify token: set `FB_VERIFY_TOKEN` to any long random string and enter the same value in Meta.
- Subscribe to `messages`, `messaging_postbacks` and `messaging_referrals`.

**Attribution.** For ads (Click-to-Messenger) or `m.me/<page>?ref=campaign=<code>`, the referral is parsed and the candidate is linked to that campaign code.

**Human replies after 24 h.** These are only possible with `FB_HUMAN_AGENT_ENABLED=true` **after** Meta approves Human Agent. Otherwise they are `blocked_policy`.

## TikTok

The adapter is **sandbox-only**: test payloads signed with `X-Sandbox-Signature` (HMAC with `TIKTOK_APP_SECRET`, or `sandbox`). It sends nothing.

TikTok Business Messaging needs partner approval. Until TikTok grants API access, use TikTok for content, with a link to the website (`?source=tiktok&campaign=<code>`) or to Zalo. **Do not** automate DMs from the TikTok app.

## Threads

Publishing only, from **Content** in the dashboard. It posts only when `THREADS_USER_ID` and `THREADS_ACCESS_TOKEN` are set; otherwise the post is saved as `mock`.

There is no DM automation, because Threads has no general messaging API. Posts should link to the website with `?source=threads&campaign=<code>`.

## Website widget

- **Same origin.** It is served by the Node server (`/widget/cathay-chat.js`). When the page is hosted elsewhere, set `data-api="https://api.domain"` on the script tag **and** allow that origin in the page's CSP `connect-src`.
- **Static hosting.** On a static-only host (GitHub Pages without the API), the widget detects that the API is missing and stays hidden. The site is unaffected.
- **Campaign links.** `https://<domain>/?source=facebook&campaign=<code>`. `utm_source` and `utm_campaign` are also accepted. Campaign codes are matched case-insensitively against **Campaigns** in the dashboard.
