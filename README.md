# GIO CMC Intelligence

**An evidence-first AI market research agent built on the CoinMarketCap API.**
Track: **AI Agents and Automation** · Build with CMC: API Hackathon, Round 2 · `#BuildwithCMC`

> Most crypto dashboards show numbers. GIO explains them, and shows its work. Every conclusion is tied to the
> CoinMarketCap endpoint, field and fetch time it came from. Facts, estimates and opinions are labelled separately,
> and every score has a published formula and a confidence value.

- **Live demo:** https://gio-cmc-intelligence.vercel.app
- **Demo video (2:19, 1080p):** https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4
- GitHub release (same file): https://github.com/profit44/gio-cmc-intelligence/releases/tag/v1.0-demo
- **Real API evidence:** [`submission/api-proof/`](submission/api-proof/) (raw request/response pairs) and the in-app *API & Method* tab (live call log with HTTP status and `credit_count`)

## What it does

| Feature | What you get | CMC data behind it |
|---|---|---|
| **Live Market Intelligence** | Price, market cap, 24h volume, 1h/24h/7d change, CMC rank, trending, top movers, market regime | listings/latest, global-metrics, Fear & Greed, Altcoin Season, CMC20/CMC100 |
| **AI Opportunity Scanner** | *Attention Score* (0–100) explaining **why** an asset draws attention: momentum, relative strength vs CMC100, volume expansion, turnover, trend consistency; plus confidence | listings/latest (percent_change_*, volume_change_24h, market_cap) |
| **Risk Intelligence** | Risk score + flags: extreme moves, fast 1h swings, volume spikes, volume > market cap, thin trading, dilution, drawdown, USD-stablecoin depeg. Lists what is **not** assessed (no rug-pull claims) | listings/latest |
| **AI Research Agent** | Multi-step agent (fetch → resolve → score → classify regime → compose). Report separates **FACT / ESTIMATE / AI OPINION**, cites endpoint + field + timestamp, "what would change this view" | listings, quotes/latest (symbol collisions resolved by rank), global, F&G, Alt Season, CMC100 |
| **Smart Alerts** | Rules on price, % change (1h/24h/7d), volume, volume change, attention or risk. Stored in the browser, evaluated every refresh, optional browser notifications; `POST /api/alerts/evaluate` for bots/cron | same bundle |
| **Comparison Engine** | 2–4 assets side by side, leaders per metric, chart, data-backed conclusions | listings / quotes |
| **Agent tool API** | `GET /api/agent` returns an OpenAI function-calling manifest; `POST /api/agent` runs `market_brief`, `research_asset`, `compare_assets`, `evaluate_alerts`, so any LLM agent can use GIO as a tool | all of the above |
| **Professional dashboard** | Dark UI, interactive Recharts charts, Android bottom navigation, 60s auto-refresh, source badge on every panel | — |

## Data modes (and honesty about them)

| Mode | When | Badge |
|---|---|---|
| Authenticated Pro API | `CMC_API_KEY` is set (server-side only) | `LIVE · CMC API` |
| **CMC Keyless Public API** | no key: GIO calls `https://pro-api.coinmarketcap.com/public-api/...` (official, real data, IP rate pool) | `LIVE · CMC KEYLESS` |
| Server cache | repeated request within the endpoint TTL | `LIVE · CACHED` |
| Stale cache | API failed, last good live response < 24h old | `STALE CACHE` |
| Recorded snapshot | API unreachable and nothing cached: real CMC responses recorded 2026-12-02 (bundled in `lib/snapshot/`) | `RECORDED SNAPSHOT · NOT LIVE` + page banner |
| Derived | computed by GIO (e.g. trending without the Startup endpoint) | `DERIVED BY GIO` |

GIO never presents recorded or derived data as live.

## Quick start

```bash
git clone https://github.com/profit44/gio-cmc-intelligence.git
cd gio-cmc-intelligence
npm install
cp .env.example .env.local     # optional: add CMC_API_KEY=... (works keyless without it)
npm run dev                    # http://localhost:3000
```

Production: `npm run build && npm start`. Node 20+.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `CMC_API_KEY` | empty | Your own CMC Pro API key. **Server-side only**, never sent to the browser, never committed. |
| `CMC_KEYLESS` | `on` | Use the Keyless Public API when no key is set. `off` = snapshot only (offline demos). |
| `CMC_STARTUP_ENDPOINTS` | `auto` | Try Startup-tier endpoints (trending) when a key exists; falls back cleanly on 403. |
| `CMC_TIMEOUT_MS` | `8000` | Upstream timeout. |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | empty | Optional OpenAI-compatible narrative. The model only rephrases the verified facts; off by default. |

## API

| Route | Description |
|---|---|
| `GET /api/market` | Full bundle: assets, global, F&G (+30d), Alt Season, CMC20/100 (+history), trending, attention, risk, regime, per-dataset source + timestamps |
| `GET /api/research?q=ETH` | Research report (facts / estimates / opinion / risks / confidence / agent trace) |
| `GET /api/brief` | Market brief |
| `GET /api/compare?symbols=BTC,ETH,SOL` | Comparison |
| `POST /api/alerts/evaluate` | `{ "rules": [{ "symbol":"BTC","metric":"pct24h","op":"abs>","value":3 }] }` |
| `GET/POST /api/agent` | Tool manifest / tool execution |
| `GET /api/usage` | Live call log of this instance (endpoint, HTTP, CMC error_code, credit_count, ms). No secrets. |
| `GET /api/health` | Mode and configuration flags (never the key) |

## Credit-aware by design

- One `listings/latest` call (limit 200 = **1 credit**) powers the market table, scanner, risk, comparison and alerts.
- Per-endpoint TTLs follow CMC's documented update cadence (listings 60s, global 5 min, F&G 10 min, history 1h).
- In-flight request coalescing, CDN caching (`s-maxage=60, stale-while-revalidate=300`) on live responses only.
- Keyless calls run at concurrency 2 with one backoff retry on HTTP 429.

## Methodology (short)

**Attention Score** = 30% momentum (percentile of 0.2·Δ1h + 0.4·Δ24h + 0.4·Δ7d) + 20% relative strength (vs CMC100 24h and median 7d) + 20% volume expansion + 15% turnover (capped) + 15% trend consistency. Universe: CMC top 200 minus stablecoins, wrapped tokens and assets with < $1M volume or < $10M market cap.

**Confidence** = 30% data completeness + 30% signal agreement + 25% liquidity + 15% freshness.

**Risk Score** = 35% volatility proxy + 15% drawdown + 20% liquidity + 20% volume anomaly + 10% dilution, plus independent flags.

Full details: [`submission/ARCHITECTURE.md`](submission/ARCHITECTURE.md) and the in-app *API & Method* tab.

## Tests

```bash
npm test              # unit + API route tests (vitest, CMC mocked)
npm run build && npx next start -p 3210 & npm run test:e2e   # Playwright, desktop + Pixel 7
npm run security:scan # secret scan of the repository
npm run proof         # record real CMC request/response evidence (key redacted)
```

Results: [`submission/TESTING_REPORT.md`](submission/TESTING_REPORT.md).

## Submission documents

[`submission/`](submission/): competition rules (verified), project description, DoraHacks text, endpoints used, what the CMC API enabled, API constraints, architecture, testing report, demo script and subtitles, X post draft, self-assessment, handoff, user actions, API proof and screenshots.

## Disclaimer

GIO describes CoinMarketCap data with transparent rules. It does not predict prices and is not financial advice.

## License

MIT
