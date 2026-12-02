# Judging self-assessment (simulated, not an official score)

This is our own estimate against the published criteria. It is **not** a prediction of the result and does not claim a win.

| Criterion (weight) | Evidence | Gaps | Simulated |
|---|---|---|---|
| Works (30) | Public deployment; 18/18 E2E on the live URL (desktop + Android); 39/39 unit/route tests; graceful fallbacks with labels | Keyless pool on Vercel's shared IP is intermittently rate-limited until a key is added (snapshot banner shows meanwhile) | 25 |
| Usefulness (25) | Explains *why* assets draw attention, with confidence and risk; research reports with sources; alerts; compare; tool API for other agents | Explanatory, not predictive; no portfolio or wallet features | 20 |
| Interesting API use (20) | 10 endpoints including F&G, Altcoin Season, CMC20/100 as benchmarks; credit-aware design; keyless/Pro switch; live credit log | No OHLCV or DEX endpoints (Startup-tier / scope) | 16 |
| Code and docs (15) | TypeScript strict, pure tested engine, server-only key, secret scan, architecture, constraints and testing docs | Keyed proof not yet captured | 13 |
| Presentation (10) | 2:19 1080p video recorded from the app with voiceover and subtitles; screenshots; ready-to-paste submission | TTS voice, not a human | 7 |
| **Total** | | | **81 / 100** |

Biggest score levers left (all user actions): add `CMC_API_KEY` in Vercel so the demo is always live, capture keyed proof with `npm run proof`, and optionally record a human voiceover.
