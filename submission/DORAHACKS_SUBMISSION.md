# DoraHacks BUIDL submission (ready to paste)

> The exact DoraHacks form fields are **BELUM TERVERIFIKASI** (the page is behind a CAPTCHA). The fields below cover what the CMC rules page requires. Paste each block into the matching field.

**BUIDL name:** GIO CMC Intelligence

**Tagline (one line):** An evidence-first AI market agent: every conclusion cites the CoinMarketCap endpoint, field and time it came from.

**Track:** AI Agents and Automation

**Links**
- GitHub (public): https://github.com/profit44/gio-cmc-intelligence
- Live demo: https://gio-cmc-intelligence.vercel.app
- Demo video: https://github.com/profit44/gio-cmc-intelligence/releases/download/v1.0-demo/GIO_CMC_DEMO.mp4
- X post: <PASTE YOUR X POST URL HERE>

**Description**
GIO CMC Intelligence turns CoinMarketCap data into explanations you can verify. It scans the CMC top 200, scores why assets draw attention (Attention Score with confidence), flags risk (and says what it does not assess), classifies the market regime from CMC Fear & Greed, Altcoin Season and the CMC20/CMC100 indexes, and runs a multi-step research agent whose reports separate FACT, ESTIMATE and AI OPINION. Every fact cites its endpoint, field and fetch time. It also has smart alerts, a comparison engine, and a function-calling tool API so other AI agents can use GIO directly. Works instantly through the CMC Keyless Public API; with a key it switches to the Pro API and Startup endpoints.

**CMC endpoints used**
1. GET /v3/cryptocurrency/listings/latest (Basic, keyless)
2. GET /v3/cryptocurrency/quotes/latest (Basic, keyless)
3. GET /v1/global-metrics/quotes/latest (Basic, keyless)
4. GET /v3/fear-and-greed/latest (Basic, keyless)
5. GET /v3/fear-and-greed/historical (Basic, keyless)
6. GET /v1/altcoin-season-index/latest (Basic, keyless)
7. GET /v3/index/cmc20-latest (Basic, keyless)
8. GET /v3/index/cmc100-latest (Basic, keyless)
9. GET /v3/index/cmc100-historical (Basic, keyless)
10. GET /v1/cryptocurrency/trending/latest (Startup, key required; labelled fallback without it)
Details: https://github.com/profit44/gio-cmc-intelligence/blob/main/submission/ENDPOINTS_USED.md

**Evidence of real API calls**
- Code: https://github.com/profit44/gio-cmc-intelligence/blob/main/lib/cmc/client.ts and https://github.com/profit44/gio-cmc-intelligence/blob/main/lib/data.ts
- Responses: https://github.com/profit44/gio-cmc-intelligence/tree/main/submission/api-proof (raw request + headers + JSON, plus error behaviour)
- In the app: the "API & Method" tab and /api/usage show the live call log (HTTP status, error_code, credit_count, latency).

**What the CMC API enabled**
One 1-credit listings call (200 assets with 1h–90d changes, volume change, tags) powers the table, scanner, risk, comparison and alerts. CMC's own Fear & Greed, Altcoin Season and CMC20/100 give a regime grounded in first-party data. The Keyless Public API lets judges try live data with no key embedded.

**Where it got in the way**
Keyless 429 (error 1022) on shared cloud IPs; trending is Startup-only (403/1005 keyless); cmc100-historical count limited to 1–10; symbol collisions in quotes; error_code is sometimes a string and sometimes a number; F&G history uses unix-second strings. GIO handles each one (cache, stale cache, labelled snapshot, rank-based resolution, normalised errors). Full list: https://github.com/profit44/gio-cmc-intelligence/blob/main/submission/API_CONSTRAINTS.md

**Team:** <YOUR NAME / HANDLE> (solo)
