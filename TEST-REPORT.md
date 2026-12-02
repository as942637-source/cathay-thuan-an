# TEST REPORT — v2 redesign, 2026-12-02

Tool: `tools/e2e.js` — headless Chrome driven over the DevTools Protocol (Node built-in WebSocket; Playwright not installed because it requires a download). Server: `node tools/serve.js 8080`.
Viewports: **1920×1080**, **1440×900** (desktop, mouse) and **390×844** (mobile emulation, touch, DPR 1). Both languages.
Additional per-element probes (headline line counts, map caption position) and visual review of ~150 screenshots.

## Automated results (final run)
| Check | 1920 | 1440 | 390 |
|---|---|---|---|
| No horizontal overflow | ✅ | ✅ | ✅ |
| Document is the scroller (no html/body overflow, no scroll lock) | ✅ | ✅ | ✅ |
| Mouse wheel scrolls | ✅ | ✅ | ✅ |
| Touch swipe scrolls | — | — | ✅ |
| Can reach the bottom of the page | ✅ | ✅ | ✅ |
| Broken images | 0 | 0 | 0 |
| Missing i18n keys (VI / ZH) | 0 / 0 | 0 / 0 | 0 / 0 |
| Internal labels (FACT / PENDING / 已查證) visible | 0 | 0 | 0 |
| Office list removed from page | ✅ | ✅ | ✅ |
| Compare slider — mouse drag → value | 20 ✅ | 20 ✅ | — |
| Compare slider — keyboard → value | 35 ✅ | 35 ✅ | — |
| Compare slider — horizontal touch drag | — | — | 85 ✅, page did not scroll |
| Compare slider — vertical swipe scrolls page, divider unchanged | — | — | ✅ |
| Part-time calculator default (10 people, 300M) | 300 triệu / 300 triệu / 600 triệu ✅ | ✅ | ✅ |
| Part-time calculator after change | 600 triệu / 600 triệu / 1,2 tỷ ✅ | ✅ | ✅ |
| Zalo button without URL | disabled span ✅ | ✅ | ✅ |
| Language switch: no reload, `zh-Hant`, `?lang=zh`, stored, anchor drift | 0 px ✅ | 0 px ✅ | 0 px ✅ |
| JS exceptions | 0 | 0 | 0 |
| Headlines > 2 lines (VI / ZH) | 0 / 0 | 0 / 0 | 0 / 0 |

Scroll stops captured per viewport: hero, legacy, timeline, women, paths, rankings, stats, engines, map (start / 2009 / 2026 final), story scenes 1–5 + final, costs, calculator, gap, growth, stairs, MDRT, age intro + 5 stages + final, ladders, income curve (3 stops), renewal, part-time, flex, Allen (4 stops), team, join, plus ZH hero / story / costs.

## Bugs found in this round and fixed
1. Hero "Thuận An" line stayed hidden in headless runs (reveal waited on IntersectionObserver). Hero elements are now revealed on boot.
2. Headlines wrapped to 3–5 lines (women, rankings, gap, career, income, part-time). Widened measures and resized per chapter; verified 0 headlines over 2 lines at all viewports in both languages.
3. Story caption overlapped the chapter kicker and the sun on desktop → caption moved to the upper right.
4. Allen rail ticks for 2020 / 2023.11 / 2026.07 were off-screen and the heading was missing: the wide horizontal track widened the sticky grid. Fixed with a `minmax(0,1fr)` column.
5. Mobile map: closing line "From one city to a nationwide network" covered the year / Cần Thơ. It now sits under the map in a reserved band.
6. Phone `.ht3` was oversized; given its own size.

## Not tested / remaining checks
- Real devices: iOS Safari (sticky + `overflow-x: clip` need iOS 16+), Android Chrome on a low-end phone, Firefox.
- Real Zalo link (button intentionally disabled until a URL exists).
- 4G load time: photos ≈ 2.6 MB; WebP export recommended.
