# Architecture — Cathay Career AI (Thuận An)

## 1. Overview

One Node.js service does four jobs:

- serves the existing static recruitment site, unchanged;
- runs the **website chat widget API**;
- receives **channel webhooks** (Zalo OA, Facebook Messenger, TikTok sandbox);
- serves the **admin dashboard**.

All state lives in PostgreSQL: Supabase in production, embedded PGlite for local and single-server use.

```mermaid
flowchart LR
  subgraph Candidates
    W[Website visitor<br/>chat widget]
    Z[Zalo user]
    F[Messenger user]
    T[TikTok user<br/>sandbox only]
  end
  subgraph Server["Node 22 · Hono (server/)"]
    PUB["/api/public/*<br/>widget API"]
    WH["/webhooks/*<br/>signature check on raw body"]
    ORCH["Orchestrator<br/>dedupe → identity → language →<br/>commands → consent gate →<br/>human-request check → agent →<br/>output guard → deliver"]
    AG["Agent<br/>Claude Messages API + tools<br/>or offline scripted mock"]
    TOOLS["Tools: search_knowledge ·<br/>update_candidate_profile · slots ·<br/>request_interview · handoff ·<br/>knowledge_gap · set_stage"]
    SVC["Services: candidates · conversations ·<br/>knowledge (RAG) · interviews ·<br/>automation RULE 01–07 · notifications ·<br/>analytics · retention jobs"]
    ADM["/api/admin/*<br/>session + CSRF + RBAC"]
    STATIC["Static site + /admin SPA"]
  end
  DB[(PostgreSQL<br/>Supabase / PGlite)]
  CL[Anthropic API]
  ZA[Zalo OpenAPI]
  FB[Meta Graph API]
  A[Allen · dashboard]

  W --> PUB --> ORCH
  Z --> WH
  F --> WH
  T --> WH
  WH --> ORCH
  ORCH --> AG --> TOOLS --> SVC
  AG -- "redacted text only" --> CL
  ORCH --> SVC --> DB
  ORCH -- reply --> ZA
  ORCH -- reply --> FB
  SVC -- "notify (honest status)" --> ZA
  A --> STATIC
  A --> ADM --> SVC
```

### Message lifecycle (one inbound message)

1. **Verify.** For webhooks, the signature is checked against the raw body. For the widget, the visitor token is checked.
2. **Dedupe** on `channel_events(channel, external_event_id)`. Platforms retry webhooks.
3. **Identity.** `channel_identities` gives the candidate. New people become a `new_lead` record carrying source and campaign (RULE 01).
4. **Language** detection (vi / zh / en). The reply language follows the candidate.
5. **Commands.** `ĐỒNG Ý / 同意 / AGREE`, `RÚT ĐỒNG Ý / 撤回同意`, `XÓA DỮ LIỆU / 刪除資料 / DELETE MY DATA` run deterministically, before any AI.
6. **Consent gate.** Without consent, only the fixed consent prompt is sent. Nothing reaches the AI.
7. **Contacts.** Phone, e-mail and ID numbers are extracted server-side, stored in the profile, and **redacted** from the text the AI sees. Duplicates (same phone or e-mail) are merged.
8. **Human request (mode B).** If the candidate asks for a person, the conversation is handed to Allen, the AI goes silent and Allen is notified.
9. **Mode check.** If the conversation is in mode `human_requested` or `human` (manager takeover, mode C), the AI does not reply.
10. **Agent.** Claude, or the mock, answers using tools. Profile updates, interview requests and knowledge gaps are written by tools, under server-side rules.
11. **Output guard.** A reply that promises income, promotion or eligibility is replaced with a safe fallback, and the event is logged.
12. **Deliver** through the channel adapter. The adapter returns `stored`, `sent`, `mock`, `not_configured`, `blocked_policy` or `failed`, and that status is stored as-is.
13. **Automation** events (RULE 01–07) run, and notifications are stored for the dashboard, with an optional Zalo push to Allen.

### Repository layout

```
index.html, css/, js/, assets/   existing static site (unchanged except one <script> tag for the widget)
privacy.html                     personal-data notice (vi / zh / en)
widget/                          chat widget (vanilla JS, Shadow DOM) + privacy page script
admin/                           dashboard SPA (React + Vite + Tailwind), built to admin/dist
server/src/
  app.ts, index.ts               Hono app, static allow-list, error handling, job timer
  lib/                           config, crypto, PII, language, rate limiting
  db/                            client (pg | PGlite), migrations/*.sql, seed knowledge
  auth/                          sessions, CSRF, RBAC
  services/                      domain logic (candidates, conversations, knowledge, interviews, automation,
                                 notifications, analytics, jobs, bootstrap)
  agent/                         orchestrator, Claude agent, mock agent, tools, prompt, safety, fixed texts
  channels/                      adapters (website, Zalo, Facebook, TikTok sandbox, Threads publisher)
  routes/                        public, webhooks, admin
  cli/                           create-admin, seed-knowledge
server/test/                     unit tests (node:test)
tests/                           Playwright end-to-end tests
docs/                            this documentation
```

## 2. Architecture Decision Record

### ADR-001: One Node/TypeScript service with Hono

- **Context.** One office and one manager. Expected traffic is up to hundreds of conversations a day. The existing site is static.
- **Decision.** A single TypeScript service on Hono (MIT). It serves the static site, the APIs and the dashboard.
- **Why.** Few moving parts, cheap hosting, one deploy. Hono is small and runs on Node, Bun, Deno and edge runtimes, which keeps options open.
- **Rejected.**
  - Next.js: heavier, and it would restructure the existing site.
  - Separate microservices: no need at this scale.

### ADR-002: PostgreSQL everywhere (Supabase in production, PGlite locally)

- **Decision.** One SQL schema (`server/src/db/migrations`).
  - With `DATABASE_URL` set, it runs on `pg`. Supabase is recommended (Apache-2.0, managed backups, Singapore region).
  - Without it, it runs on **PGlite**, real Postgres compiled to WASM.
- **Why.**
  - Development, tests and a single-VPS install need no database server.
  - Production gets managed Postgres with point-in-time recovery.
  - The same SQL runs on both; the e2e suite runs on PGlite and the migrations were also verified on Postgres 16.
- **Consequence.** PGlite is single-process. Use Supabase or Postgres before running more than one instance.

### ADR-003: Retrieval with BM25 now, pgvector optional

- **Decision.** Approved knowledge documents are chunked and searched with BM25 in-process. The search folds Vietnamese diacritics and uses Chinese character bigrams.
  - Migration `002` adds a `vector(1024)` column only if pgvector exists. Embeddings are **not** active yet.
- **Why.** The knowledge base is small (tens of documents). BM25 is deterministic, needs no extra API and so sends no data cross-border, and it is easy to audit.
- **Revisit when** there are more than about 300 documents or the gap log shows retrieval misses.

### ADR-004: Claude through the Messages API with a manual tool loop

- **Decision.**
  - `@anthropic-ai/sdk`, model `claude-opus-5-5` (configurable), `effort: low` by default.
  - Prompt caching on a frozen system prompt; per-turn context sent as a system message; at most 6 tool iterations.
  - Server-side fallback beta, so the platform retries on another model when the primary is overloaded.
- **Why.**
  - The server keeps full control of every side effect. Tools are validated with zod and enforce stage rules; the AI can only move a candidate to the stages in `AI_ALLOWED_STAGES`.
  - Data stays in our database.
  - The same tool layer powers the offline mock, which makes the system testable without an API key.
- **Rejected.**
  - *Claude Managed Agents.* Conversation state and the sandbox would be hosted by the provider. That adds cross-border data, and the platform is unnecessary for a chat with 7 deterministic tools.
  - *LangGraph / LangChain.* An extra abstraction for a single loop.

### ADR-005: Build the inbox in-house instead of using Chatwoot, n8n or Flowise

- **Chatwoot** (MIT, except `enterprise/`). It is a strong omnichannel inbox, but it needs Rails, Sidekiq and Redis, and it is a second system holding candidate data. Its Zalo support is community-made.
- **n8n.** Its Sustainable Use License limits use to internal business purposes. It is a workflow tool, not a data system of record. Our automation rules are seven fixed rules with on/off switches.
- **Flowise.** The repository was archived on 2026-08-13, so it gets no further maintenance.
- **Decision.** Implement the needed parts directly: inbox, takeover, rules, notifications. Revisit Chatwoot if the office grows beyond 3–5 staff handling chats.

### ADR-006: Honest integrations

- **Delivery.** Every adapter reports its real delivery status. With no credentials, messages are stored and marked `mock` (sandbox) or `not_configured`, and are never shown as sent.
- **Unsupported channels.** Where the platform has no general API, there is no feature: Threads has no DM bot, and TikTok DM needs partner approval.
- **Scrapers.** No unofficial scrapers or automation of personal accounts.

### ADR-007: Consent before AI; PII minimisation

- **Consent first.** Consent is collected before any AI processing. There is a separate consent for cross-border AI processing and an optional talent-pool consent.
- **Redaction.** Phone numbers, e-mails and ID numbers are redacted before text goes to the AI provider.
- **Deletion.** Deletion is immediate and cascades. Audit logs keep only the candidate code. Retention jobs delete stale data.

## 3. Scaling notes

- **Rate limiting.** It is in-memory, one process. With several instances, move it to Postgres or Redis.
- **Background jobs.** They run in-process every 15 minutes. With several instances, set `JOBS_INTERVAL_MINUTES=0` and call `/api/jobs/tick` from a single cron.
- **Webhooks.** Processing happens after the 200 acknowledgement, in-process. For high volume, add a queue table and a worker.
