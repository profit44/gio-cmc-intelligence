# Testing report

All results below come from runs on 2026-12-02 (WIB, UTC+7). Commands are reproducible from the repo.

## Summary
| Suite | Command | Result |
|---|---|---|
| Unit + API route tests (vitest, CMC mocked with real recorded responses) | `npm test` | **39 / 39 passed** (4 files), 20:04 WIB |
| TypeScript strict typecheck | `npm run typecheck` | **0 errors** |
| Production build | `npm run build` | passed locally, and on Vercel (deployment `dpl_478hf8sppbdmuDqRxvwdWMMp47XL`, READY) |
| E2E, local production server (Playwright, desktop 1440×900 + Android Pixel 7) | `npx next start -p 3210 & npm run test:e2e` | **18 / 18 passed** (9 tests × 2 projects) |
| E2E against the **public deployment** | `BASE_URL=https://gio-cmc-intelligence.vercel.app npx playwright test` | **18 / 18 passed** (52.3 s), about 19:57 WIB |
| Secret scan | `npm run security:scan` | **passed**, 123 files checked, `.env` ignored |
| Real CMC calls (Keyless Public API) | `npm run proof -- --keyless` | 9 / 9 endpoints HTTP 200, `credit_count` 1 each (`api-proof/keyless-2026-12-02T12-45-29Z/SUMMARY.md`) |
| Real CMC calls with an API key | `npm run proof` | **not run**: needs the user's own key (BELUM TERVERIFIKASI) |

## Unit and route tests (39)
**parse.test.ts (6)**: v3 listings with array quotes; v1 map quotes (trending / gainers-losers); malformed rows, nulls and strings; global metrics; unix-second F&G timestamps to ISO, sorted; CMC20, CMC100 history and Altcoin Season.

**engine.test.ts (13)**: percentile and median; Attention weights sum to 1; excludes stablecoins and illiquid assets; every result has FACT + ESTIMATE reasons and bounded confidence; stale data lowers confidence; deterministic on the real snapshot; risk flags extreme moves and volume spikes; depeg checked only for USD stablecoins ("stablecoin-protocol" tokens are not stablecoins); calm large cap is low risk; comparison leaders and conclusions; alert validation and evaluation; extreme fear reads as risk-off; research separates fact / estimate / opinion and never recommends trades.

**client.test.ts (12)**: keyless uses `/public-api` with no key header; key mode uses the Pro base + header and the key never appears in URLs or the call log; 401→auth, 403→plan, 402→payment; Startup endpoints refused in keyless mode without a network call; keyless 429 (1022) retried once; no retry in key mode; timeouts; network errors and invalid JSON typed; offline mode; cache within TTL (no extra credits); stale cache after TTL; coalescing of concurrent requests.

**routes.test.ts (8)**: `/api/market` returns live-keyless data, scores and CDN header; fallback to labelled snapshot when CMC is unreachable; invalid key (401) degrades to snapshot; research 200/400/404; compare needs 2–4 symbols; alerts rejects bad JSON and invalid rules; agent manifest + run + unknown tool; usage log has no secrets.

## E2E tests (9 per device)
1. Overview: title, regime, KPIs, source badges, chart, table, search, trending, **no page errors**
2. Scanner: ranked list, score breakdown, FACT/ESTIMATE, confidence method, selection, scatter chart (desktop)
3. Risk: flags list and the "not assessed" box (mentions rug pulls are not assessed)
4. Agent: BTC report, agent trace, ETH query, endpoint citations, opinion disclaimer, data quality, market brief
5. Alerts: add rule, it triggers, persists after reload, invalid value rejected
6. Compare: conclusions, table, 3 assets
7. API & Method: mode card, dataset table, call log
8. Navigation (sidebar / Android bottom nav) with no horizontal page overflow
9. Security: client JS has no env-reading code or key header assignment; `/api/health` has no key field; X-Frame-Options DENY; no X-Powered-By

## Live behaviour observed on the deployment
- First request after deploy (12:56 UTC / 19:56 WIB): every keyless call returned 429/1022 from Vercel's shared IP, so the app served the **labelled recorded snapshot** (banner shown). About 1 minute later the same deployment returned `overall: live` with `live-keyless` sources, then `cache`. Keyless availability on shared cloud IPs is intermittent; adding `CMC_API_KEY` in Vercel removes this (see USER_ACTIONS.md).

## Known limitations
- No test runs with a real API key yet (needs the user's key).
- Startup-tier trending is tested only with mocks; keyless returns the real 403/1005 (captured).
- The Android bottom nav scrolls sideways to reach the last item ("API") on a 412 px screen.
