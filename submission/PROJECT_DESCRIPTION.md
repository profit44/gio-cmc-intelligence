# GIO CMC Intelligence

**Evidence-first AI market research agent built on the CoinMarketCap API.**
Track: AI Agents and Automation.

## Problem
Crypto dashboards show numbers but don't explain them. AI chatbots explain markets but invent numbers and never cite sources. Traders, researchers and other agents need explanations they can check.

## Solution
GIO fetches CoinMarketCap data (listings, global metrics, Fear & Greed, Altcoin Season, CMC20/CMC100), scores it with published formulas, and writes reports where every FACT cites its endpoint, field and fetch time. Estimates and opinions are labelled separately, and every score comes with a confidence value.

## Features
1. **Live Market Intelligence**: market table (top 200), KPIs, regime (for example "Risk-off: extreme fear"), F&G 30-day chart, CMC100 chart, trending, top movers.
2. **AI Opportunity Scanner**: Attention Score (momentum, relative strength vs CMC100, volume expansion, turnover, trend consistency) explaining *why* an asset draws attention, with confidence.
3. **Risk Intelligence**: risk score and flags (extreme moves, 1h swings, volume spikes, volume > market cap, thin trading, dilution, drawdown, USD-stablecoin depeg) and an explicit "not assessed" list.
4. **AI Research Agent**: multi-step plan (fetch → resolve → score → regime → compose) with a visible trace; FACT / ESTIMATE / AI OPINION; "what would change this view".
5. **Smart Alerts**: rules on price, % change, volume, attention, risk; browser notifications; `POST /api/alerts/evaluate` for bots.
6. **Comparison Engine**: 2–4 assets, leaders per metric, data-backed conclusions.
7. **Agent tool API**: OpenAI function-calling manifest at `GET /api/agent`, execution at `POST /api/agent`.
8. **Responsive dashboard**: desktop and Android, source badge on every panel, 60 s refresh.

## Why it is different
- Honest data modes: live key, live keyless, cache, stale cache, recorded snapshot and derived are all labelled; nothing recorded is shown as live.
- Credit-aware: one 1-credit listings call powers five features; per-endpoint TTLs; in-flight coalescing; live call log with `credit_count`.
- No API key needed to try it (CMC Keyless Public API). With a key, Startup endpoints (trending) light up.
- Open-source, MIT, 39 unit/route tests + 18 E2E tests.

## Links
- Live demo: https://gio-cmc-intelligence.vercel.app
- Source: https://github.com/profit44/gio-cmc-intelligence
- Demo video: https://github.com/profit44/gio-cmc-intelligence/releases/download/v1.0-demo/GIO_CMC_DEMO.mp4
