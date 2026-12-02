# CoinMarketCap endpoints used

Base URLs:
- Pro API (with `CMC_API_KEY`, header `X-CMC_PRO_API_KEY`): `https://pro-api.coinmarketcap.com`
- Keyless Public API (no key, IP rate pool): `https://pro-api.coinmarketcap.com/public-api`

Source of truth in code: [`lib/cmc/endpoints.ts`](../lib/cmc/endpoints.ts). Plan tiers come from the CMC pricing feature matrix (checked 2026-12-02).

| # | Endpoint | Params GIO sends | Min plan | Keyless | Cache TTL | Used for | Proof |
|---|---|---|---|---|---|---|---|
| 1 | `GET /v3/cryptocurrency/listings/latest` | `start=1&limit=200&convert=USD` | Basic (free) | yes | 60 s | Universe for market table, scanner, risk, compare, alerts (1 credit per call) | `api-proof/keyless-*/01_listings.json` |
| 2 | `GET /v3/cryptocurrency/quotes/latest` | `symbol=…&convert=USD` or `id=…` | Basic | yes | 60 s | Research/compare for assets outside the top 200; symbol collisions resolved by best CMC rank | `02_quotes.json` |
| 3 | `GET /v1/global-metrics/quotes/latest` | `convert=USD` | Basic | yes | 300 s | Total market cap, volume, BTC/ETH dominance, stablecoin/DeFi share | `03_global.json` |
| 4 | `GET /v3/fear-and-greed/latest` | none | Basic | yes | 600 s | Sentiment regime | `04_fearGreed.json` |
| 5 | `GET /v3/fear-and-greed/historical` | `limit=30` | Basic | yes | 3600 s | 30-day sentiment chart and trend | `05_fearGreedHist.json` |
| 6 | `GET /v1/altcoin-season-index/latest` | none | Basic | yes | 600 s | Alt vs BTC rotation regime | `06_altSeason.json` |
| 7 | `GET /v3/index/cmc20-latest` | none | Basic | yes | 300 s | Large-cap benchmark | `07_cmc20.json` |
| 8 | `GET /v3/index/cmc100-latest` | none | Basic | yes | 300 s | Broad benchmark for relative strength | `08_cmc100.json` |
| 9 | `GET /v3/index/cmc100-historical` | `count=10&interval=daily` | Basic | yes | 3600 s | Benchmark trend chart (`count` must be 1–10) | `09_cmc100Hist.json` |
| 10 | `GET /v1/cryptocurrency/trending/latest` | `limit=10&time_period=24h&convert=USD` | **Startup** | **no** (403/1005) | 300 s | CMC most-searched assets. Only called when a key is set; on 403 the UI shows a clearly labelled *DERIVED BY GIO* list | Keyless 403/1005: `error-behaviour/02_keyless_startup_endpoint.json`. With this project's Basic key: 403/1006 in `key-2026-12-02T14-15-36Z/10_trending.json` |

Registered in the endpoint table; the live app does not call `/v1/cryptocurrency/trending/gainers-losers` (Startup; top movers are computed from listings). The proof script does call it. With this project's Basic key it returned 403/1006 (`key-2026-12-02T14-15-36Z/11_gainersLosers.json`).

## Evidence
- `api-proof/key-2026-12-02T14-15-36Z/`: output of `npm run proof` against the Pro API with the project's own key (key redacted). Captured 2026-12-02 about 21:15 WIB. Nine Basic endpoints returned HTTP 200, `credit_count` 1 each. Two Startup endpoints returned HTTP 403, `error_code` 1006 "Your API Key subscription plan doesn't support this endpoint.", `credit_count` 0. See its `SUMMARY.md`.
- `api-proof/keyless-20261202/`: raw curl captures (request line, response headers, body) taken 2026-12-02 about 19:21–19:47 WIB.
- `api-proof/keyless-2026-12-02T12-45-29Z/`: output of `npm run proof -- --keyless` (all 9 calls HTTP 200, `credit_count` 1 each). See its `SUMMARY.md`.
- `api-proof/error-behaviour/`: real error responses (401/1002 Pro without key, 403/1005 Startup endpoint keyless, 429/1022 keyless rate limit).
- In the running app: the *API & Method* tab and `GET /api/usage` show this instance's live call log (endpoint, HTTP status, CMC `error_code`, `credit_count`, latency). No secrets.

The authenticated key used for the proof is on a plan that does **not** include Startup endpoints (CMC error 1006). That is consistent with the free Basic tier. Startup access is promised to hackathon participants who register on DoraHacks with the same email as their CMC account (see `USER_ACTIONS.md`).
