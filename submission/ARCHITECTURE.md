# Architecture

```
Browser (Next.js client, React 19, Recharts)
  Dashboard tabs: Overview · Scanner · Risk · Agent · Alerts · Compare · API & Method
  Alerts rules in localStorage, 60 s auto-refresh, hash routing
        │  fetch /api/*  (never sees the API key)
        ▼
Next.js route handlers (server only, Node runtime)
  /api/market  /api/research  /api/brief  /api/compare
  /api/alerts/evaluate (POST)  /api/agent (GET manifest, POST run)
  /api/usage  /api/health
        │
        ▼
lib/data.ts  getMarketBundle(): 8 datasets in parallel (concurrency 2)
  each dataset: cachedCall → parse → Sourced<T>{data, source, fetchedAt, endpoint}
  fallback chain: live-key | live-keyless → cache (TTL) → stale cache (<24 h) → recorded snapshot
        │
        ▼
lib/cmc/client.ts
  configFromEnv (CMC_API_KEY server-side only, import "server-only")
  buildUrl: Pro base or /public-api keyless base
  rawCall: timeout, error mapping (classify), one 429 retry after 1.2 s (keyless)
  cachedCall: per-endpoint TTL cache + in-flight coalescing
  callLog: endpoint, HTTP, CMC error_code, credit_count, latency (shown in UI)
        │
        ▼
CoinMarketCap API  (endpoints: see ENDPOINTS_USED.md)

lib/engine/*  pure, unit-tested functions
  universe (eligibility) · stats (percentiles, z-scores) · opportunity (Attention Score + confidence)
  risk (risk score + flags + NOT_ASSESSED) · regime (facts carry endpoints) · compare · alerts · research
lib/agent.ts  research / brief / compare / alerts plans + OpenAI function-calling TOOLS manifest
lib/llm.ts    optional narrative (OpenAI-compatible), off by default; rephrases verified facts only
```

## The agent
`runResearch(q)` executes a recorded plan and returns the trace with the report:
1. `fetch_market_universe`: market bundle (listings, global, F&G, Alt Season, CMC20/100)
2. `resolve_asset`: find the asset in the universe, else `quotes/latest` by symbol (best rank) or ID
3. `score_asset`: Attention Score, confidence and risk
4. `classify_regime`: regime facts, each with the endpoint it came from
5. `compose_report`: FACT (value, endpoint, field, timestamp) / ESTIMATE (computed by GIO) / AI OPINION (rule-based, labelled "not a prediction or a recommendation"), plus "what would change this view" and data quality

The same functions are exposed as tools: `GET /api/agent` returns the manifest; `POST /api/agent {"tool":"research_asset","args":{"query":"ETH"}}` runs one. Any LLM agent can call GIO without scraping a UI.

## Scores
- **Attention Score** (0–100): 30% momentum (percentile of 0.2·Δ1h + 0.4·Δ24h + 0.4·Δ7d), 20% relative strength (vs CMC100 24h and universe median 7d), 20% volume expansion (`volume_change_24h`), 15% turnover (volume / market cap, capped at 0.5), 15% trend consistency (share of Δ1h, Δ24h, Δ7d, Δ30d that are positive).
- **Confidence**: 30% data completeness, 30% signal agreement, 25% liquidity, 15% freshness.
- **Risk Score**: 35% volatility proxy, 15% drawdown (30d/90d), 20% liquidity, 20% volume anomaly, 10% dilution (circulating / max supply), plus independent flags (extreme move, fast 1h swing, volume spike, volume > market cap, thin trading, dilution, drawdown, USD-stablecoin depeg).
- **Universe**: CMC top 200 minus stablecoins, wrapped and pegged assets (exact CMC tags), < $1M volume or < $10M market cap.
- **Not assessed** (shown in the UI): smart-contract security, honeypot or rug-pull risk; liquidity locks, token unlocks and treasury movements; team, governance or exchange-solvency risk; news, regulation and social sentiment.

## Security
- Key read only in `lib/cmc/client.ts` (`server-only`), sent only as the `X-CMC_PRO_API_KEY` header to CMC. Never logged, never returned (call log stores URLs without the key).
- `.env*` git-ignored, `.env.example` provided. `npm run security:scan` checks the repo for key patterns before every push. A Playwright test checks that the client bundle contains no env-reading code.
- Security headers (X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy), `poweredByHeader: false`.

## Caching and cost
Listings 60 s, quotes 60 s, global 300 s, F&G 600 s, Alt Season 600 s, CMC20/100 300 s, histories 3600 s, trending 300 s. CDN `s-maxage=60, stale-while-revalidate=300` only on fully live responses. One listings call (1 credit) feeds five features.
