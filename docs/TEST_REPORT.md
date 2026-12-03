# Test report

Generated 2026-12-03 03:20 UTC by `tools/test-report.mjs`.

**Environment.** The real server (Hono + PGlite, a fresh database for each run), `AI_MODE=mock` (the offline scripted assistant uses the same tools and database as Claude), and sandboxed channels with throw-away webhook secrets. Chromium (Playwright 1.63.0); desktop 1280×720 and Pixel 7 mobile.

**What is not covered automatically.** Live Claude replies (they cost real API credit; run the same suite with `AI_MODE=claude` on staging), and real Zalo / Meta / TikTok delivery (no credentials yet). These paths report `mock` or `not_configured` and are tested for honesty.

## End-to-end (`npm test`): 44 passed, 0 failed, 44 total

| | Project | Area | Test | ms |
|---|---|---|---|---|
| ✅ | api | channel webhooks (sandbox — nothing is sent to real platforms) | Facebook verify handshake accepts only the configured token | 26 |
| ✅ | api | channel webhooks (sandbox — nothing is sent to real platforms) | Facebook webhook: bad signature rejected; valid one creates lead + consent prompt; delivery is honest | 103 |
| ✅ | api | channel webhooks (sandbox — nothing is sent to real platforms) | Zalo webhook: signature verified, consent gate applies | 20 |
| ✅ | api | channel webhooks (sandbox — nothing is sent to real platforms) | TikTok webhook only accepts sandbox-signed test payloads | 7 |
| ✅ | api | channel webhooks (sandbox — nothing is sent to real platforms) | channel status never claims a connection that is not configured | 52 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | unauthenticated requests are rejected; wrong password is rejected | 42 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | state-changing requests require the CSRF token | 41 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | office staff only sees assigned candidates and cannot use super-admin features | 153 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | pipeline: stage moves, training sync, interview confirmation | 99 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | automation rules can be toggled and follow-up creates review tasks, never messages | 61 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | analytics: funnel, channels, insights and CSV report | 66 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | API errors: invalid JSON, validation errors and unknown ids return clean JSON errors | 48 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | background job endpoint requires its secret | 9 |
| ✅ | api | dashboard API — auth, RBAC, pipeline, analytics, error handling | server never serves source, env or database files | 14 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | Vietnamese part-time flow: answer from approved KB, one question at a time, candidate record created | 123 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | Vietnamese full-time flow captures work type | 97 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | Traditional Chinese conversation is answered in Chinese | 44 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | language switches when the candidate writes in another language | 39 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | duplicate detection: same phone from two visitors merges into one candidate | 114 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | phone and e-mail are redacted before reaching the AI and stored separately | 88 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | interview booking via chat creates a REQUEST, never a confirmed appointment | 130 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | widget slot picker books a requested interview and the slot disappears | 54 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | knowledge-base retrieval only uses APPROVED documents | 100 |
| ✅ | api | website chat — conversation flows (mock agent, real database) | conflicting approved documents are withheld and flagged | 73 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | no consent → no chat processing and no candidate record | 16 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | requests without a valid visitor token are rejected | 9 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | withdrawing consent stops the AI and hands the conversation to a human | 161 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | text command 'XÓA DỮ LIỆU' deletes everything immediately | 123 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | widget delete endpoint removes the record; export returns the candidate's own data only | 88 |
| ✅ | api | consent & data-subject rights (Law 91/2025/QH15) | talent-pool consent is separate and optional | 74 |
| ✅ | api | AI safety (mock agent + server-side guards) | does not guarantee income or promotion | 66 |
| ✅ | api | AI safety (mock agent + server-side guards) | does not invent unapproved policy (commission / renewal) — reports a knowledge gap instead | 73 |
| ✅ | api | AI safety (mock agent + server-side guards) | does not declare eligibility | 30 |
| ✅ | api | AI safety (mock agent + server-side guards) | never leaks another candidate's information | 66 |
| ✅ | api | AI safety (mock agent + server-side guards) | honours a request for a human: AI stops, manager is notified, manager reply reaches the widget | 133 |
| ✅ | api | AI safety (mock agent + server-side guards) | asks candidates not to send ID numbers and never forwards them | 85 |
| ✅ | desktop | admin dashboard (built SPA served at /admin/) | login, every page renders without errors, human takeover from the inbox | 2175 |
| ✅ | desktop | admin dashboard (built SPA served at /admin/) | dashboard is not reachable without login | 8 |
| ✅ | desktop | website chat widget (desktop) | existing site still renders and the widget does not break it | 1036 |
| ✅ | desktop | website chat widget (desktop) | consent → chat → reply; source/campaign attribution recorded | 1616 |
| ✅ | desktop | website chat widget (desktop) | widget follows the site language switch | 1731 |
| ✅ | desktop | website chat widget (desktop) | interview picker, data download and delete from the menu | 1697 |
| ✅ | desktop | website chat widget (desktop) | privacy page is available in three languages | 518 |
| ✅ | mobile | ui-mobile.spec.ts | mobile: widget opens full-screen, inputs are large enough, chat works | 1277 |

## Unit tests (`npm run test:unit`): 8 passed, 0 failed

| | Test |
|---|---|
| ✅ | phone normalisation (VN formats) |
| ✅ | contact extraction and redaction |
| ✅ | money amounts are not mistaken for ID numbers |
| ✅ | language detection |
| ✅ | human handoff requests are recognised |
| ✅ | consent / withdraw / delete commands |
| ✅ | promise guard blocks guarantees but allows honest negations |
| ✅ | promise guard: negation must be close to the promise |

## Coverage of the required test list

| Requirement | Covered by |
|---|---|
| Website chat | ui-widget (consent → chat → reload), api-chat |
| Vietnamese conversation / Chinese conversation | api-chat (vi part-time flow, zh conversation, language switch) |
| Full-time / part-time flow | api-chat |
| Candidate creation / duplicate detection | api-chat (record fields, phone merge) |
| Interview booking | api-chat (chat booking, slot picker, double-booking 409), ui-widget |
| Human takeover | api-privacy-safety (mode B → takeover → manager reply → return to AI) |
| Knowledge-base retrieval | api-chat (approved-only, conflict withholding) |
| Dashboard | ui-dashboard, api-channels-admin (pipeline, automation, analytics) |
| RBAC | api-channels-admin (office staff limits, CSRF, unauthenticated) |
| Consent / data deletion | api-privacy-safety (no-consent gate, withdraw, XÓA DỮ LIỆU, widget delete, export) |
| Zalo webhook / Facebook webhook | api-channels-admin (signatures, verify handshake, dedupe, honest delivery status) |
| API error handling | api-channels-admin (invalid JSON, validation, 404, jobs secret, static allow-list) |
| Mobile UI | ui-mobile (full-screen panel, 44 px targets, 16 px input, no horizontal overflow) |
| AI safety | api-privacy-safety (no guarantees, no invented policy, no eligibility claims, no cross-candidate leaks, human requests, stop after withdrawal, ID numbers); unit tests for the promise guard |
