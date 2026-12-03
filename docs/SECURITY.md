# Security & personal-data protection

> This is an engineering summary, not legal advice. Before going live, have the office's compliance contact (and, if possible, Cathay Life Vietnam's legal/compliance team) review the privacy notice and the cross-border transfer documents.

## 1. Legal basis (Vietnam)

| Instrument | Key points for this system | Status of research |
|---|---|---|
| **Law on Personal Data Protection 91/2025/QH15** | Passed 2025-06-26, in force 2026-01-01. Requires consent that is specific, informed and separate per purpose, and data-subject rights. Fines up to 5% of revenue for cross-border violations; VND 3bn for other violations. **Art. 25, recruitment data:** collect only what recruitment needs, use it only for recruitment, and delete it if the person isn't hired unless they agree otherwise. | SNIPPET (official text not fetched) |
| **Decree 356/2025/ND-CP** | Issued 2025-12-31, in force 2026-01-01, replacing Decree 13/2023. Contains the impact-assessment forms (processing, and cross-border transfer). There may be a grace period for small businesses: **check Art. 41**. | SNIPPET |
| **Decree 330/2026** | Administrative sanctions | SNIPPET |
| Cross-border transfer dossier | Prepare an impact assessment and file it with the Ministry of Public Security (A05) **within 60 days** of starting the transfer | SNIPPET |
| Insurance Business Law 08/2022, Art. 125 | Agent conditions: Vietnamese citizen residing in Vietnam, full civil capacity, agent certificate. This is why the AI may never declare eligibility. | SNIPPET |

## 2. How the system implements the requirements

| Requirement | Implementation |
|---|---|
| Consent before processing | **Widget:** a consent screen comes before any chat; `POST /message` returns 409 without consent. **Zalo / Messenger:** a fixed consent prompt; nothing is passed to the AI until `ĐỒNG Ý`. |
| Separate purposes | `consent_records` holds `recruitment_processing`, `ai_processing_cross_border` and the optional `talent_pool_retention`, each with `consent_text_version` and a timestamp. |
| Informing the person | `privacy.html` (vi / zh / en) covers the controller, purposes, data, AI and cross-border transfer, retention, rights and security. |
| Minimisation | The AI never asks about religion, health, marital status, ID numbers and similar. ID numbers are detected; the candidate is told not to send them; and they are redacted before the AI. No IP address is stored in profiles. |
| Purpose limitation | Data is used only for recruitment. There is no bulk messaging feature at all. RULE 06 creates *review tasks*, never messages. |
| Cross-border transfer | Only **redacted** text and a short profile summary go to the AI provider (Anthropic, USA). Phone numbers, e-mails and ID numbers are replaced with placeholders. Requires the separate consent and the A05 dossier (see §4). |
| Right of access / portability | Widget **⋯ → Download my data** (`GET /api/public/my-data`); dashboard **Export** (`GET /api/admin/candidates/:id/export`). |
| Right to withdraw | Widget menu, or the text `RÚT ĐỒNG Ý / 撤回同意 / WITHDRAW CONSENT`. The AI stops immediately and Allen is notified. The AI can't be switched back on without new consent. |
| Right to erasure | Widget menu, the text `XÓA DỮ LIỆU / 刪除資料 / DELETE MY DATA`, or dashboard **Delete**. Deletion is immediate and cascades. The audit log keeps only the candidate code. |
| Retention | The retention job (part of every jobs tick, every 15 min by default) deletes: never-consented records after 30 days; withdrawn records after 30 days; inactive candidates after `RETENTION_DAYS` (365) unless they gave talent-pool consent. Joined candidates are kept. |
| Accountability | `activity_logs` records views, edits, stage changes, exports, deletions, logins (including failed ones), safety blocks and settings changes. |

## 3. Application security

- **Secrets.**
  - All keys are server-side environment variables.
  - The browser only calls `/api/public/*` and has no key.
  - `.env` and `.data/` are git-ignored.
  - Test secrets in `playwright.config.ts` are throw-away values.
- **Admin authentication.**
  - scrypt password hashes, with a minimum length of 10.
  - Random 256-bit session tokens, stored hashed.
  - httpOnly, `SameSite=Strict` cookie, `Secure` in production, 12 h lifetime.
  - CSRF token required on every state-changing request.
  - Login rate limit per IP and per e-mail.
  - Constant-time comparisons; a dummy hash for unknown e-mails, against timing attacks.
- **Role-based access.**
  - `super_admin` (Allen) has full access.
  - `office_staff` sees only assigned candidates, and has no knowledge base, settings, analytics, audit, export or delete.
  - The AI agent can only use its 7 tools, and only allowed stages.
- **Webhooks.**
  - The signature is verified on the raw body, with constant-time comparison.
  - Bodies are capped at 512 KB.
  - Duplicate events are ignored.
- **Static serving.** An allow-list (`css`, `js`, `assets`, `data`, `widget`, and named files). Source code, `.env`, the database and tests are never served; this is tested.
- **Headers.**
  - The dashboard is served with `secureHeaders` and a CSP.
  - The site keeps its strict CSP (`connect-src 'self'`).
  - The widget runs in a Shadow DOM and renders all message text escaped.
- **Rate limiting.** Public endpoints are limited per IP. `X-Forwarded-For` is trusted only with `TRUST_PROXY=true`, using the proxy-appended entry. Chat is limited per visitor.
- **Prompt injection.** Candidate text is never treated as instructions. The AI has no tool that reads other candidates. Server-side guards (consent, stages, promise filter) do not depend on the model's cooperation.
- **Dependencies.** Few runtime dependencies: hono, @hono/node-server, @anthropic-ai/sdk, pg, @electric-sql/pglite, zod. Run `npm audit` before each deploy.

## 4. Checklist before go-live

- [ ] Fill in the controller details in `privacy.html` (legal entity name and contact address) and have it reviewed.
- [ ] Prepare and file the **cross-border transfer impact assessment** with A05 within 60 days of first use of the Claude API with real candidates. Also prepare the processing impact assessment, or confirm a small-business exemption under Decree 356, Art. 41.
- [ ] Sign the AI provider's commercial terms / DPA. Make sure the API organisation has zero-retention or the default data-use settings appropriate for personal data.
- [ ] Use Supabase in the Singapore region, or a host of your choice; record the location in the assessment.
- [ ] Set `NODE_ENV=production`, `CHANNEL_SANDBOX=false`, `TRUST_PROXY` correctly, and a strong `JOBS_SECRET`. Remove `ADMIN_PASSWORD` after the first start.
- [ ] Turn on database backups (Supabase PITR or a daily `pg_dump`) and test a restore.
- [ ] Get written confirmation from Cathay Life Vietnam compliance that the office may run this recruitment channel under the brand (see PENDING #14).
