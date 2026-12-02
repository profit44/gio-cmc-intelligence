# CMC API proof (key)

Captured 2026-12-02T14:15:55.523Z by `scripts/capture-api-proof.ts`. Base URL: `https://pro-api.coinmarketcap.com`. The API key is redacted.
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
| /v1/cryptocurrency/trending/latest | 403 | 1006 Your API Key subscription plan doesn't support this endpoint | 0 | 10_trending.json |
| /v1/cryptocurrency/trending/gainers-losers | 403 | 1006 Your API Key subscription plan doesn't support this endpoint | 0 | 11_gainersLosers.json |
