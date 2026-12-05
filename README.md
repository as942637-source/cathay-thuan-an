# CATHAY LIFE — THUAN AN CAREER EXPERIENCE
**A CAREER THAT CHANGES LIVES.**
Cùng nhau kiến tạo tương lai, lan tỏa giá trị bảo vệ. · 一起創造未來，傳遞保障的價值。

Cinematic, bilingual (Tiếng Việt default / 繁體中文) scrollytelling recruitment site for the Cathay Life Thuận An office.
Static site: plain HTML + CSS + JavaScript, **no build step, no framework, no npm install, zero third-party JS** (the optional AI recruitment module in §0 is a separate Node service).

> Đây là trang tuyển dụng của Văn phòng Thuận An, **không phải** website chính thức của Cathay Life Việt Nam.
> The disclaimer appears in the hero, the footer and the structured data. Keep it.

Version 2 (visual redesign, 2026-12-02). The v1 files are kept in `../_v1-backup/`.

---

## 0. Cathay Career AI: recruitment assistant + dashboard (new, 2026-12)

An independent module added **next to** the site. The static site itself is unchanged and still needs no build.

| | |
|---|---|
| Chat widget | `widget/`. A floating "Trợ lý tuyển dụng" on the site with consent screen, chat in vi / 繁中 / EN, interview requests, and download / withdraw / delete my data. It hides itself when the API isn't running. |
| AI recruiter | Claude, with an offline scripted mode when no key is set. Answers only from **approved** knowledge, never promises income or promotion, hands off to Allen on request. |
| Channels | Website (live), Zalo OA and Messenger (webhooks ready, sandbox until credentials are added), TikTok (sandbox), Threads (publishing). |
| Dashboard | `/admin/`: candidates pipeline (Kanban), conversations with human takeover, interviews, training/exam, campaigns, knowledge base approval, automation rules, analytics, settings. |
| Data | PostgreSQL (Supabase) or embedded PGlite; consent records, audit log, retention jobs (Law 91/2025/QH15). |

```bash
npm ci
npm run dev            # API + site on http://localhost:8787 (PGlite in .data/, scripted AI)
npm run dev:admin      # dashboard dev server (or `npm run build` and open /admin/)
npm test               # Playwright end-to-end tests (fresh database, mock AI, sandbox channels)
npm run test:unit
```

The first admin is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, or with `npm run admin:create -- --email … --name Allen`.

Documentation (`docs/`):

| File | Contents |
|---|---|
| [PHASE1_PLAN.md](docs/PHASE1_PLAN.md) | Deliverables A–J: what is built, what needs Allen's keys or approvals, costs, next phases |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Diagram, message lifecycle, Architecture Decision Records |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Database schema |
| [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | API reference |
| [AI_AGENT_SPEC.md](docs/AI_AGENT_SPEC.md) | AI agent specification |
| [CHANNEL_INTEGRATION.md](docs/CHANNEL_INTEGRATION.md) | Channel setup |
| [SECURITY.md](docs/SECURITY.md) | Privacy and security, with a go-live checklist |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deployment |
| [ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) | Environment variables (template: [.env.example](.env.example)) |
| [TEST_REPORT.md](docs/TEST_REPORT.md) | Test report |

---

## 1. Run locally

```powershell
node tools/serve.js 8080
```
Open http://localhost:8080 (`?lang=zh` opens the Chinese version directly).
Any static server works. Opening `index.html` by double-click also works (classic scripts, no `fetch()`).

## 2. Deploy

**GitHub Pages:** push this folder to a repository → Settings → Pages → Deploy from branch → `/ (root)`. Nothing to build.
**Netlify / Cloudflare Pages / Vercel:** drag-and-drop the folder (empty build command, publish directory `.`).

After the final domain is known: set `<link rel="canonical">` and `og:image` to absolute URLs, and add `sitemap.xml` + `robots.txt`.

## 3. Folder structure

```
cathay-thuan-an-recruitment/
├─ index.html              16 chapters (markup only; text comes from i18n)
├─ css/main.css            tokens, 4 chapter themes (dark / night / light / ivory), components, motion
├─ css/responsive.css      burger ≤1180 px, phone layout ≤900 px, headline / caption fixes
├─ js/config.js            ← Zalo link, QR, address, part-time programme defaults
├─ js/i18n.js              ← all static UI text, VI + 繁中, language runtime
├─ js/data.js              ← all data (timeline, rankings, 6 branches + 120+ locations, costs, Allen journey…)
├─ js/motion.js            motion engine: one rAF loop, scroll scenes (progress 0..1), reveals, text splits, counters, paper-flake canvas
├─ js/origami.js           two SVG origami films: family insurance story (5 scenes) + career staircase (5 stages)
├─ js/map.js               SVG map of Vietnam, scroll-driven 2007 → 2026
├─ js/map-shape.js         generated outline of Vietnam (do not edit by hand)
├─ js/income.js            income curve (4 phases), renewal stack (years 1–4), part-time team calculator
├─ js/render.js            renders data.js into the page; Allen horizontal camera
├─ js/calculator.js        medical-cost simulator
├─ js/main.js              boot, language switch, menu, compare slider, lightbox, sources dialog
├─ js/soundtrack-scenes.js ← music scenes (which part of the page, mood, volume, fades) + track rights record
├─ js/soundtrack.js        cinematic soundtrack: original scores synthesised with Web Audio, crossfade engine, controls
├─ css/soundtrack.css      music control + first-visit choice card
├─ assets/images/          photos (see §5)
├─ data/*.json             exports of js/data.js (node tools/export-data.js)
├─ tools/serve.js          zero-dependency local server
├─ tools/e2e.js            headless Chrome/Edge test over the DevTools Protocol (nothing to install)
├─ tools/build-map.js      regenerates js/map-shape.js from a GeoJSON
├─ tools/export-data.js    writes data/*.json
├─ tools/soundtrack-test.js music system test (Playwright): 36 checks, see docs/SOUNDTRACK.md
└─ RESEARCH.md · SOURCES.md · PENDING.md · TEST-REPORT.md
```

Chapter order: Hero → 01 Legacy timeline → Women & career (compare slider) → Three paths → Rankings & scale → 02 Vietnam map → 03 Origami family story → Costs & simulator & protection gap → Education / MDRT → Career "age" staircase → Ladders → Income (curve · renewal · part-time calculator) → Full-time / part-time → Allen timeline → Team stories → Join (Zalo).

### Browser test

Chrome or Edge must be installed and the server running on 8080:

```powershell
node tools/e2e.js .\e2e-out http://localhost:8080/
```
Writes `report.json` plus ~50 screenshots per viewport (1920×1080, 1440×900, 390×844).

## 4. Zalo setup

Edit `js/config.js`:

```js
ZALO_CONTACT_URL: "https://zalo.me/0xxxxxxxxx",   // Allen's real Zalo link
ZALO_QR_IMAGE: "assets/images/zalo-qr.png",        // export the QR from the Zalo app
OFFICE_ADDRESS: { vi: "…", zh: "…" },              // optional
```

While `ZALO_CONTACT_URL` is empty the button is shown **disabled** ("đang cập nhật"); the site never links to a guessed number.

## 5. Photos

| File | Used in |
|---|---|
| `archive-1995-women-agents.jpg` | Women chapter, compare slider "1995" (grayscale via CSS) |
| `thuan-an-team.jpg` | Compare slider "today", Allen 2026.07, team story, Join |
| `allen-2016-joined.jpg` | Allen 2016 (joined Cathay) |
| `allen-2019-promotion.jpg`, `allen-2019-luzhou-team.jpg` | Allen 2019 |
| `allen-2020-sharing.jpg` | Allen 2020 (sharing across Taiwan offices) |
| `community-mid-autumn.jpg` | Allen 2023.11 |
| `charity-orphanage.jpg`, `team-bbq.jpg`, `hospital-booth.jpg` | Team stories |
| `career-portrait.jpg` | Career chapter intro (shown uncropped, `object-fit: contain`) |

Replace a file with the same name, or change `src` in `js/data.js`. The three archive placeholder frames were removed at the office's request.

**Rights checklist before publishing:** consent of every recognisable adult (including the second person in the 2016 photo); written permission from the shelter for the children's images (or blur faces); confirm `career-portrait.jpg` is licensed; never use AI-generated images as "historical" photos.

## 6. Two languages

* **Static text:** `js/i18n.js` → `I18N.vi[key]` / `I18N.zh[key]`. HTML holds only keys (`data-i18n`). Always edit both.
* **Data text:** `js/data.js`, each field `{ vi, zh }`.
* The switch keeps the reader's position, does not reload, updates `<html lang>`, `?lang=` and `localStorage` (`cathay-ta-lang`).
* Chinese is Traditional (Taiwan).
* Copy rule of v2: one message per screen, headlines ≤ 2 lines, body 2–3 sentences; details live in `<details>`, the sources dialog or tooltips.

## 7. Updating data safely

Every figure in `js/data.js` keeps internal `status` / `year` / `sourceId` (FACT · ESTIMATE · EXAMPLE · PENDING). These labels are **no longer shown on the public page** (only "Nguồn / 來源" links to the sources dialog); keep them for review. Never turn a PENDING figure into a number without a source; log new sources in SOURCES.md.

## 8. Part-time team programme (Income chapter)

Defaults live in `js/config.js → PARTTIME_PROGRAM`:

```js
PARTTIME_PROGRAM: {
  defaultPartners: 10, defaultTeamPayVND: 300000000, matchRatio: 1,   // office example: 10 people, 300M + 300M
  period: { vi: '', zh: '' }, conditions: { vi: '', zh: '' },        // empty → "Đang xác nhận / 待確認"
  allocation: { vi: '', zh: '' }, cap: { vi: '', zh: '' }
}
```

The calculator is labelled *Ví dụ minh họa / 示意範例* and "not guaranteed income". Fill period / conditions / allocation / cap in both languages once confirmed in writing; change `matchRatio` only if the official rule is not 1 : 1.

## 9. Motion, accessibility, performance

* Native scroll only: no scroll hijacking, no `overflow` on html/body, no CSS `scroll-behavior`. Sticky scenes derive their state from scroll progress, so they are reversible and never lock the page.
* `prefers-reduced-motion`: reveals and canvases off, counters show final values, scenes jump to state.
* Compare slider: mouse / touch / pen (Pointer Events) and ← → Home End; vertical swipes still scroll the page.
* Keyboard: skip link, focus rings, dialogs close with Esc.
* Canvases cap DPR at 2 and pause when off-screen (IntersectionObserver).
* Soundtrack: silent until the visitor chooses "sound on"; can be switched off at any time (bottom-right); the choice lasts for the browsing session only. Details, scene list and how to change the music: [docs/SOUNDTRACK.md](docs/SOUNDTRACK.md).

## 10. Credits & licences

* Vietnam outline: geoBoundaries (wmgeolab), CC BY 4.0 — simplified by `tools/build-map.js`.
* Fonts: Cormorant Garamond, Be Vietnam Pro, Noto Serif TC, Noto Sans TC (Google Fonts, SIL OFL).
* All code: written for this project, no third-party JS.
* Music: original compositions for this site, synthesised in the browser (no recordings, samples or third-party music). Rights record in `js/soundtrack-scenes.js`.
