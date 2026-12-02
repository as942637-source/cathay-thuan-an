# RESEARCH — Technical research & architecture decisions

## 1. lewislulu/html-ppt-skill (MIT, active — last push 2026-09-14, ~9.3k★)
What it is: an HTML slide-deck skill — 36 themes, 36 layouts, 27 CSS entry animations, 20 canvas FX modules, presenter mode. No build step.

Borrowed ideas:
- **Token-only theming**: every colour is a CSS custom property in one place (`:root` in `css/main.css`); components never use literal colours. Same pattern as its `base.css` + theme overrides.
- **Declarative animation hooks**: its `data-anim="fade-up"` became our `data-reveal` / `data-reveal="mask"`, triggered by IntersectionObserver instead of slide activation.
- **Effect lifecycle**: its FX runtime starts an effect when a slide becomes active and tears it down after. We apply the same idea per scroll scene (film, map, pool, timeline are only computed while on screen).
- **Image frames with ratio/position variables** → our fixed aspect-ratio + `object-position` crops.

Deliberately *not* used: slide-by-slide switching (`.is-active` sections, `#/N` routing), keyboard paging. The brief asks for natural, continuous scrolling, not a deck. The skill also lacks reduced-motion / ARIA handling, which we added.

## 2. Libraries evaluated
| Library | Licence | Decision |
|---|---|---|
| GSAP + ScrollTrigger | Free "Standard No-Charge" licence (Webflow), not OSI | **Not used.** Our needs (reveal, progress-driven scenes, counters) fit in ~200 lines; avoids a 70 KB+ dependency and licence questions. |
| Lenis | MIT | **Not used.** Smooth-scroll hijacking hurts accessibility and low-end Android performance; native scroll + `scroll-behavior` is enough. |
| Scrollama | MIT | Pattern adopted (IntersectionObserver steps), library not needed. |
| ScrollMagic, Locomotive, AOS | MIT | Not used (AOS stale since 2024). |
| D3 / Chart.js | BSD / MIT | **Not used.** Charts are 4–8 bars; plain HTML/CSS bars are lighter and translate instantly. |
| Leaflet | BSD | **Not used.** Tiles need a network/provider and show disputed-area labels we cannot control; a static SVG from geoBoundaries (CC BY 4.0) is lighter and lets us show Hoàng Sa / Trường Sa per Vietnamese convention. |
| Lucide | ISC | Not needed — 3 inline SVG icons. |

Result: **zero third-party JavaScript**, only Google Fonts. Total JS ≈ 148 KB unminified (incl. 27 KB map outline, the full bilingual dictionary and all bilingual data); ≈ 54 KB gzipped.

## 3. Architecture
- Classic scripts (not ES modules, no `fetch`) so the site also opens from `file://` and on any static host.
- `i18n.js` (static strings) + `data.js` (bilingual data with status/year/source) → `render.js` re-renders data blocks on language change; `main.js` keeps the reader's scroll anchor.
- One `requestAnimationFrame` scroll loop (`animations.js`) drives: header state, active nav, timeline progress, map year, family film scenes, pooling diagram, parallax (desktop only).
- `prefers-reduced-motion`: all transitions disabled, counters show final values, scenes still update without animation.

## 4. Story flow (as built)
Hero → 01 Legacy (timeline 1962→2026 · women documentary + 1995/2026 compare slider · three paths converge · world rankings · scale · three engines + Asia footprint · closing) → 02 Vietnam map → 03 Why insurance (family film · pooling · cost layers + sourced cost table · simulator · protection gap) → 04 Education stairs · origin quote · MDRT → 05 Sales & management ladders · rewards → 06 Full-time / part-time · team programme → 07 Allen journey · team stories → 08 Join (Zalo CTA).

Narrative choices: the Allen journey is placed after the career system so the reader first sees "the system", then "a real person who went through it". The women story sits right after the timeline to move from institution to people early.

## 5. Inspiration references (patterns, not copied)
Apple product pages (sticky scenes, restraint), Rolex (heritage timeline tone), Aesop (typographic hierarchy, ivory surfaces), Stripe (data as hero typography), The Pudding / NYT scrollytelling (Scrollama step pattern).

---

# V2 — Visual redesign research (2026-12-02)

## 6. Reference repositories (patterns studied, no code copied)
| Repo | What we took |
|---|---|
| xiaoma-studio | Chapter rhythm (alternating dark / light worlds), oversized editorial type. Its own feedback log noted a pinned horizontal track read as "cut off" on phones → our Allen timeline is a horizontal camera on desktop but a **vertical** cinematic list on ≤900 px. |
| lewislulu/html-ppt-skill | Token-only theming, declarative `data-reveal` hooks, effect lifecycle (start on enter, stop on leave). |
| frontend-slides | Masked line / word / character reveals, "one idea per screen" copy discipline, easing pair `cubic-bezier(.16,1,.3,1)` (out) and `(.76,0,.24,1)` (in-out). |
| opus-video-prompts | Shot language turned into scroll language: camera push-in on the hero, pull-back at the end of the story, light sweep, film grain, dusk grading for the "risk" scene. |

## 7. Libraries re-evaluated for v2
| Library | Decision | Why |
|---|---|---|
| GSAP + ScrollTrigger | Not used | Every scene is a pure function of scroll progress (0..1); a ~150-line engine (`motion.js`) covers it with no licence question. |
| Three.js | Not used | The origami look is flat-shaded facets; SVG polygons give crisp type-quality edges, are translatable and cost nothing on low-end Android. |
| p5.js | Not used | Only one generative layer (gold paper flakes) — a 2D canvas with DPR cap + IntersectionObserver pause. |
| reveal.js / impress.js | Not used | Slide paging conflicts with the brief's requirement for native, unlocked scrolling. |

## 8. v2 architecture
- `motion.js`: single rAF loop; `Motion.addScene(el, fn)` gives each sticky scroller a progress value; header state, progress bar, active nav, hero camera and section-edge morphs all run in the same frame. Deterministic hash randomness (no `Math.random` in scenes) so states are reproducible and reversible.
- `origami.js`: family story (5 scenes: home → sudden risk → burden → many families pool → umbrella / repair) and career staircase (student → new advisor → professional → team leader → office manager). Portrait viewBox on phones.
- `income.js`: stacked-area concept curve (4 phases), renewal stack years 1–4, part-time calculator with two linked gold columns.
- Native scroll guaranteed: nothing sets `overflow` on html/body; `.page { overflow-x: clip }` keeps sticky working.
