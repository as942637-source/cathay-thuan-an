# API documentation

The base URL is the server itself (`PUBLIC_BASE_URL`). All bodies are JSON.

Errors use the format `{ "error": "<message>" }`, with these status codes:

| Status | Meaning |
|---|---|
| 400 | Validation error or invalid JSON |
| 401 | Not authenticated / missing token |
| 403 | Forbidden, CSRF or role |
| 404 | Not found |
| 409 | State conflict |
| 413 | Payload too large |
| 429 | Rate limited |

Health check: `GET /healthz` → `{ ok, db: "pg" | "pglite", ai: "claude" | "mock" }`.

---

## 1. Public API: `/api/public/*` (website widget)

**Visitor token.** The visitor is identified by a random token kept in the browser. Send it in the `X-Visitor-Token` header, or as `token` in the body. The server stores only `sha256("visitor:" + token)`.

**Rate limits.** Public POSTs are limited per IP; chat messages are limited per visitor.

| Method & path | Body / query | Response | Notes |
|---|---|---|---|
| `GET /config` | – | `{ aiMode, consentVersion, privacyUrl, office }` | The widget stays hidden if this call fails. |
| `POST /session` | – | `{ token }` | Nothing is stored until consent. |
| `GET /state` | header token | `{ consent, mode, aiMode, language, interview, messages[] }` | `consent`: `none` \| `granted` \| `withdrawn`. |
| `POST /consent` | `{ token, lang, talentPool?, source?, campaign?, landing?, referrer? }` | state | Creates the lead (RULE 01) and records `recruitment_processing` + `ai_processing_cross_border` consents, plus `talent_pool_retention` if checked. |
| `POST /message` | `{ token, text ≤2000 }` | `{ replies[], ...state }` or `{ deleted: true }` | 409 `consent_required` without consent. Commands work here too. |
| `GET /messages?after=ISO` | header token | `{ messages[], mode, consent }` | The widget polls this every 4 s while open, to receive manager replies. |
| `GET /slots` | `from?` | `{ timezone, slots: [{date, time}] }` | Free interview slots from office settings. |
| `POST /interview` | `{ token, date, time, phone? }` | `{ ok, status: "requested", ...state }` | Always a **request**; Allen confirms it in the dashboard. 409 `slot_unavailable`. |
| `POST /withdraw` | `{ token }` | `{ ok, consent: "withdrawn" }` | AI stops; the conversation goes to a human; Allen is notified. |
| `POST /delete` | `{ token }` | `{ ok, deleted }` | Immediate erasure (cascade). |
| `GET /my-data` | header token | `{ data }` | Right of access: a JSON export of everything stored about this visitor. |
| `POST /visit` | `{ source?, campaign?, path? }` | `{ ok }` | Anonymous visit counter for the funnel. No IP is stored. |
| `POST /detect-language` | `{ text }` | `{ lang }` | Utility. |

## 2. Webhooks: `/webhooks/*`

Each webhook verifies the **raw body** signature first, acknowledges with 200, then processes the message. Duplicate deliveries are ignored. When `CHANNEL_SANDBOX=true`, `?sync=1` processes inline and returns the replies; this is for tests.

| Method & path | Verification | Notes |
|---|---|---|
| `GET /webhooks/facebook` | `hub.verify_token` = `FB_VERIFY_TOKEN` | Returns `hub.challenge`. |
| `POST /webhooks/facebook` | `X-Hub-Signature-256` = HMAC-SHA256(`FB_APP_SECRET`, body) | Handles `messages`, `messaging_postbacks` and `referral` (ad / `m.me?ref=` attribution). |
| `POST /webhooks/zalo` | `X-ZEvent-Signature: mac=sha256(appId + body + timestamp + OASecretKey)` | Handles `user_send_text`. |
| `POST /webhooks/tiktok` | sandbox HMAC `X-Sandbox-Signature` only | There is no production TikTok messaging until API access is approved. |

## 3. Jobs

`POST /api/jobs/tick` with header `X-Jobs-Secret: $JOBS_SECRET` runs the retention clean-up and the RULE 06 follow-up check. It returns 403 without the secret.

## 4. Admin API: `/api/admin/*`

**Authentication.**
- `POST /login` sets an httpOnly, SameSite=Strict session cookie (12 h) and returns `{ user, csrf }`.
- Every non-GET request must send `X-CSRF-Token: <csrf>`.

**Roles.**
- **SA** = super admin (Allen).
- **ST** = office staff. Staff only see candidates assigned to them, and cannot use the knowledge base, automation, analytics, settings, audit, export or delete.

| Area | Endpoints | Roles |
|---|---|---|
| Auth | `POST /login`, `POST /logout`, `GET /me`, `PATCH /me` (`ui_language`, `zalo_user_id`) | all |
| Overview | `GET /overview`: KPIs, funnel (SA), 14-day series, latest notifications | all |
| Candidates | `GET /candidates?stage&work_type&source&campaign&q`, `POST /candidates` (manual entry; requires `consent_obtained: true`), `GET /candidates/:id` (profile, consents, interviews, training, tasks, activity; the view is audited), `PATCH /candidates/:id`, `POST /candidates/:id/stage` `{stage, note?}` | all (staff limited to assigned) |
| | `POST /candidates/:id/merge` `{duplicate_id}`, `DELETE /candidates/:id`, `GET /candidates/:id/export` | SA |
| Conversations | `GET /conversations?mode&channel`, `GET /conversations/:id`, `POST /conversations/:id/takeover`, `POST /conversations/:id/return-to-ai` (409 without consent), `POST /conversations/:id/messages` `{text}` (sending implies takeover) | all |
| Interviews | `GET /interviews?status` (+ free slots), `POST /interviews` `{candidate_id, date, time}` (confirmed), `PATCH /interviews/:id` `{status, interview_date, interview_time, notes, location, notify_candidate}` | all |
| Training | `GET /training`, `PATCH /training/:candidateId` `{training_stage, exam_status, exam_date, certificate_status, training_notes}`; keeps the licence status and pipeline stage in sync | all |
| Campaigns | `GET /campaigns`: performance and cost per lead/join | all |
| | `POST /campaigns` (`campaign_code` lowercase `a-z0-9-_`), `PATCH /campaigns/:id` | SA |
| Knowledge | `GET /knowledge` (+ conflicts), `POST /knowledge` (always `pending_review`), `GET /knowledge/search?q&lang`, `GET /knowledge/:id` (+ versions), `PATCH /knowledge/:id`, `POST /knowledge/:id/status` `{draft \| pending_review \| approved \| archived}`, `DELETE /knowledge/:id` | SA |
| Automation | `GET /automation` (rules + recent runs), `PATCH /automation/:key` `{enabled?, config?}`, `POST /automation/run-follow-up` | SA |
| Tasks & notifications | `GET /tasks`, `PATCH /tasks/:id` `{status}`, `GET /notifications`, `POST /notifications/read` | all |
| Analytics | `GET /analytics?period=day\|week\|month&from&to` (funnel, channels, campaigns, series), `GET /insights`, `GET /reports/{day\|week\|month}.csv` | SA |
| Content (Threads) | `GET /content`, `POST /content` `{text ≤500, campaign_id?, publish?}`; publishing only works with Threads credentials and is never faked | SA |
| Settings | `GET /settings` (AI mode, DB driver, **channel status**, interview settings, privacy, users), `PUT /settings/interview`, `POST /users`, `PATCH /users/:id` `{active?, role?}`, `GET /audit` | SA |

### Example: log in and take over a conversation

```bash
curl -c jar -H 'content-type: application/json' -d '{"email":"allen@example.com","password":"…"}' $BASE/api/admin/login
# → {"user":{…},"csrf":"abc…"}
curl -b jar -X POST -H "x-csrf-token: abc…" $BASE/api/admin/conversations/$ID/takeover
curl -b jar -X POST -H "x-csrf-token: abc…" -H 'content-type: application/json' \
     -d '{"text":"Chào bạn, Allen đây."}' $BASE/api/admin/conversations/$ID/messages
```
