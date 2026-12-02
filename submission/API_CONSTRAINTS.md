# Where the CMC API got in the way (and what GIO does about it)

All items below were observed on real calls on 2026-12-02 (evidence in `api-proof/error-behaviour/` and the tests).

| # | Constraint | Observed | GIO's handling |
|---|---|---|---|
| 1 | **Keyless rate limit is shared per IP and bursty** | HTTP 429, `error_code` 1022 "limit for anonymous access", sometimes on the 3rd–4th call in a row | Concurrency 2, one retry after 1.2 s, per-endpoint TTL cache, in-flight coalescing, 24 h stale cache, then a recorded snapshot. Each fallback is labelled in the UI |
| 2 | **Trending is Startup-only** | Keyless `/v1/cryptocurrency/trending/latest` returns 403, `error_code` 1005 "An API Key is required for this call." | Called only when a key is set; otherwise a *DERIVED BY GIO* list (attention plus volume) with an explicit label |
| 3 | **`cmc100-historical` `count` must be 1–10** | 400 "'count' should be a positive number in range [1, 10]" | Fixed `count=10`, daily interval |
| 4 | **Symbol collisions** | `quotes/latest?symbol=SOL` returns many assets named SOL | Pick the best (lowest) CMC rank, show the CMC ID, accept a numeric ID in research |
| 5 | **`error_code` type is inconsistent** | `"1002"` (string) on 401, `1005` (number) on 403 | `classify()` normalises both and maps them to typed error kinds (unit-tested) |
| 6 | **Mixed timestamp formats** | F&G historical uses unix-seconds **strings**; other endpoints use ISO-8601 | Parser accepts both (unit-tested) |
| 7 | **Mixed quote shapes across versions** | v3 returns `quote` as an array (`[{id:2781,symbol:"USD",…}]`); v1 trending returns a map (`{USD:{…}}`) | `parse.ts` handles both |
| 8 | **Pro without a key** | 401, `error_code` 1002 "API key missing." | Keyless mode by default; `/api/health` reports the mode, never the key |
| 9 | **Historical depth on Basic** | Pricing matrix: 1 month intraday / 1 year daily history; OHLCV is Startup+ | GIO uses latest-endpoint % changes (1h–90d) for scoring instead of OHLCV candles |
| 10 | **Hackathon Startup access is temporary** | It reverts to Basic after submissions close | Every Startup feature degrades to a Basic or keyless fallback |

Not verified: exact keyless quotas (CMC does not publish a number; we only see 1022 responses). **BELUM TERVERIFIKASI**.
