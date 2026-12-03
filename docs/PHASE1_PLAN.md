# Cathay Career AI: execution report and Phase plan (deliverables A–J)

Status date: 2026-12-03. "Built" means it is in this repository and covered by automated tests (see [TEST_REPORT.md](TEST_REPORT.md)).

## A. Inspection of the existing site

- The site is a static vanilla HTML/CSS/JS site, bilingual vi / 繁中, with 16 chapters, a strict CSP and GitHub Pages deployment.
- It had no backend: chat and contact went through Zalo links only.
- **Kept untouched**: all content, styles and scripts.
- **Added**: one `<script>` tag for the widget, plus a new `privacy.html`.
- Without the API the widget hides itself, so the static deployment keeps working exactly as before.

## B. Research

Details are in [CHANNEL_INTEGRATION.md](CHANNEL_INTEGRATION.md), [SECURITY.md](SECURITY.md) and [ARCHITECTURE.md §2 (ADR)](ARCHITECTURE.md). Summary:

- **Open-source projects considered.**
  - Flowise: archived in 2026-08.
  - n8n: Sustainable Use License, internal use only.
  - Chatwoot: MIT except `enterprise/`; a heavy stack.
  - LangGraph: MIT; unnecessary for one loop.
  - Langfuse: MIT except `ee/`; optional later for tracing.
  - Supabase: Apache-2.0; used.
  - pgvector: PostgreSQL License; prepared.
  - PGlite: Apache/PostgreSQL; used.
  - Hono: MIT; used.
- **Platform APIs.**
  - Messenger: 24 h window; HUMAN_AGENT needs approval.
  - Zalo: paid OA packages with OpenAPI from the Growth tier; templates need approval.
  - TikTok Business Messaging: partner-gated.
  - Threads: publishing only, no DM.
- **Law.** Law 91/2025/QH15 and Decree 356/2025/ND-CP, both in force since 2026-01-01.

## C. Architecture diagram

See [ARCHITECTURE.md](ARCHITECTURE.md) (Mermaid diagram and message lifecycle).

## D. Database schema

See [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md): 23 tables, an ER diagram, and the rules enforced by the schema.

## E. Module order

| # | Module | Status |
|---|---|---|
| 1 | DB schema + migrations (Postgres / PGlite), config, auth, RBAC, audit | ✅ Built |
| 2 | Candidate, conversation and consent services; PII extraction and redaction; dedupe | ✅ Built |
| 3 | Knowledge base with approval workflow, versions, conflict detection, BM25 retrieval; starter documents | ✅ Built |
| 4 | Agent: Claude (Messages API + tools) and offline mock; safety layers; handoff modes A/B/C | ✅ Built |
| 5 | Website widget (consent, chat, booking, rights) + privacy notice | ✅ Built |
| 6 | Interviews (slots, requests, confirmation), training and exam tracking | ✅ Built |
| 7 | Automation RULE 01–07, notifications (dashboard + honest Zalo push), follow-up tasks, retention jobs | ✅ Built |
| 8 | Channel adapters: Zalo, Messenger (webhooks + send), TikTok sandbox, Threads publisher | ✅ Built (sandbox until credentials are provided) |
| 9 | Admin dashboard (all pages) | ✅ Built (see TEST_REPORT) |
| 10 | Analytics: funnel, channels, campaigns, cost per lead, insights, CSV | ✅ Built |
| 11 | Zalo token auto-refresh; embeddings (pgvector); calendar sync | ⏳ Phase 2 |

## F. Can be built now (no external accounts needed): all done

Everything in rows 1–10 runs today in **mock mode**. That includes the scripted assistant (clearly labelled), sandboxed channels and the local PGlite database. Allen can try the full flow on a laptop: `npm ci && npm run dev`.

## G. Needs Allen's keys or data

| Item | Used for |
|---|---|
| `ANTHROPIC_API_KEY` (Anthropic Console, organisation billing) | Real AI replies instead of the scripted assistant |
| Supabase project (`DATABASE_URL`) and a host account (Render / Railway / Fly, or a VPS) | Production |
| Domain name | Public HTTPS URL for the site, webhooks and dashboard |
| Zalo OA credentials (App ID, Secret Key, tokens) + Allen's own Zalo user ID | Zalo chat + notifications to Allen |
| Facebook Page + Meta app (App secret, Page token) | Messenger |
| **Official texts** for commission, renewal, part-time rewards, ranks and promotion, and the interview process | These starter documents are `pending_review`, so the AI says "Allen will confirm" until they are approved |
| Office legal/contact details for the privacy notice; office address; interview days and times | Compliance and booking |
| Items in [PENDING.md](../PENDING.md) | Site content |

## H. Needs official platform approval

| Approval | From | Effect until approved |
|---|---|---|
| Messenger `pages_messaging` (App Review / Advanced Access) | Meta | Only app testers can chat |
| Messenger Human Agent permission | Meta | Manager replies after 24 h are `blocked_policy` |
| Zalo OA verification + an OpenAPI-capable package; ZBS templates if used | Zalo | Zalo channel stays in sandbox |
| TikTok Business Messaging API access | TikTok (partner programme) | TikTok used only for content and links |
| Threads publishing access (`threads_content_publish`) | Meta | Content saved as drafts or `mock` |
| Cross-border transfer impact assessment filed with A05 (within 60 days) | Ministry of Public Security | Legal requirement before real candidate data goes to the AI provider |
| Brand / compliance approval for an office recruitment channel | Cathay Life Vietnam | PENDING #14 |

## I. Cost estimate

### Development

Phase 1 is complete in this repository. Phase 2 (Zalo token refresh, embeddings, calendar sync, office-staff onboarding) is roughly 1–2 weeks of developer time.

### Monthly running cost

These are estimates in USD; check current prices.

| Item | Low (pilot) | Typical |
|---|---|---|
| App hosting (Render Starter / Railway / small VPS) | $7 | $7–25 |
| Supabase (Free tier pauses when idle, so Pro is recommended for production) | $0 | $25 |
| Domain | ~$1 | ~$1 |
| Zalo OA package with OpenAPI | **Check with Zalo** (paid tiers since 2026-06) | — |
| Meta / Messenger | $0 (no per-message fee within the window) | $0 |
| **Claude API**, see below | $10–30 | $50–250 |

### Claude API

The calculation assumes a reply turn of about 3 model calls (tool use), about 9k uncached input tokens, 7.5k cached tokens and about 1.2k output tokens per turn at `effort: low`. A conversation is about 12 turns. Measure real usage in the first month and adjust.

| Model | $/MTok in / out | ≈ per turn | ≈ per conversation | 300 conversations / month |
|---|---|---|---|---|
| Claude Opus 5.5 (`claude-opus-5-5`, configured default) | 4 / 20 | $0.06 | $0.75 | ≈ $225 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 2 / 10 | $0.03 | $0.37 | ≈ $110 |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | 0.10 / 0.50 | $0.003 | $0.04 | ≈ $12 |

**Choosing a model** is Allen's decision; change it with `ANTHROPIC_MODEL`.
- Opus gives the most careful answers.
- Sonnet is a good balance.
- Haiku is cheapest. It should be checked with the safety tests and real transcript review before use, because tone and nuance in Vietnamese matter here.

## J. Phase plan

| Phase | Scope | Exit criteria |
|---|---|---|
| **1: Foundation (done)** | Everything in rows 1–10, mock mode, docs, automated tests | 44 end-to-end + 8 unit tests green; nothing pretends to be connected |
| **1b: Go-live on the website** | Deploy (Supabase + host + domain); Allen approves KB documents and adds official policy texts; set the interview schedule; add the Claude key; legal checklist in SECURITY §4 | Allen completes 10 test conversations in vi and zh; the A05 dossier is prepared |
| **2: Channels** | Zalo OA (+ token auto-refresh), Messenger after App Review; campaign links for TikTok / Threads content | Real message round-trip per channel; delivery statuses show `sent` |
| **3: Optimise** | Embedding retrieval if the KB grows; Google Calendar sync for confirmed interviews; office-staff accounts; Langfuse tracing (self-hosted) if needed | Funnel conversion and knowledge-gap rate reviewed monthly |
