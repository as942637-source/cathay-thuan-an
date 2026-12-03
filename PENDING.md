# PENDING — Items waiting for the office (Allen) to confirm

| # | Item | Where on site | What is needed | File to edit |
|---|---|---|---|---|
| 1 | Allen's Zalo link (optional) | Join | Zalo QR card is live (`assets/images/zalo-qr.png`). Adding the `https://zalo.me/...` link would also show a tap-to-chat button for phone visitors, who cannot scan a QR on their own screen | `js/config.js → ZALO_CONTACT_URL` |
| 3 | Thuận An office address | Join, map marker | Confirmed address and opening year | `config.OFFICE_ADDRESS`, `data.js → homeOffice` |
| 4 | **Part-time team programme terms** | Income → calculator | Payout period, eligibility conditions, allocation rule, cap, and whether the match is 1 : 1 — in writing | `js/config.js → PARTTIME_PROGRAM.period / conditions / allocation / cap / matchRatio` |
| 5 | Renewal commission rules | Income → renewal stack | Official renewal schedule per year (the chart is a concept only, share values are illustrative) | `js/data.js → renewalModel` |
| 6 | Sales ladder SS → TOP SALES | Ladders | Full titles, promotion requirements, related rewards | `js/data.js → ladder` |
| 7 | Management ladder UM → VP | Ladders | Official titles, requirements | `js/data.js → mgmt` |
| 8 | Business locations: 120+ vs 124 | Map | Which figure and year to show publicly (site shows "120+ (2025)") | `js/data.js → vnScale` |
| 9 | Early women / mother agents history | Women chapter | Verifiable sources or archive material | `js/i18n.js → women.*` |
| 10 | 1980s timeline milestone | Legacy | Verified event | `js/data.js → timeline` |
| 11 | Hospital fee schedules | Costs | Official prices (current values are illustrative and labelled) | `js/data.js → costs` |
| 12 | **Photo rights** | all | Consent of recognisable adults, **including the second person in the 2016 photo**; written consent from the shelter for children's images (or blur); licence for `career-portrait.jpg` | — |
| 13 | Final domain | SEO | Absolute canonical / og:image URLs, sitemap.xml, robots.txt | `index.html` |
| 14 | Compliance review | whole site | Ask Cathay Life Vietnam marketing/compliance whether an office recruitment site may use the brand name, figures and the income illustrations | — |
| 15 | **Licence-exam figures** | Licence exam ("Bạn không đi một mình") | (a) Check the page's figures against the Ministry of Finance PDF (May 2025 bulletin). Newer months can replace them if the Ministry has published them. (b) If the office wants to show "Cathay ~240 people pass per month": the month, the source, and permission to publish | `js/data.js → examMarket` (set `cathay.status` to `'FACT'` and add a source) |

Removed in v2: the three archive placeholder frames (deleted at the office's request) and the Allen 2016 photo item (photo supplied).
