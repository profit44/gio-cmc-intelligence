# CMC API proof (keyless)

Captured 2026-12-02T12:47:23.396Z by `scripts/capture-api-proof.ts`. Base URL: `https://pro-api.coinmarketcap.com/public-api`. No API key was used (CMC Keyless Public API).
Long arrays are truncated to 5 items; status objects are untouched.

| Endpoint | HTTP | CMC error_code / message | credit_count | File |
|---|---|---|---|---|
| /v3/cryptocurrency/listings/latest | 200 | 0  | 1 | 01_listings.json |
| /v3/cryptocurrency/quotes/latest | 200 | 0  | 1 | 02_quotes.json |
| /v1/global-metrics/quotes/latest | 200 | 0  | 1 | 03_global.json |
| /v3/fear-and-greed/latest | 200 | 0  | 1 | 04_fearGreed.json |
| /v3/fear-and-greed/historical | 200 | 0  | 1 | 05_fearGreedHist.json |
| /v1/altcoin-season-index/latest | 200 | 0  | 1 | 06_altSeason.json |
| /v3/index/cmc20-latest | 200 | 0  | 1 | 07_cmc20.json |
| /v3/index/cmc100-latest | 200 | 0  | 1 | 08_cmc100.json |
| /v3/index/cmc100-historical | 200 | 0  | 1 | 09_cmc100Hist.json |
| /v1/cryptocurrency/trending/latest | skipped (needs Startup key) | | | |
| /v1/cryptocurrency/trending/gainers-losers | skipped (needs Startup key) | | | |
