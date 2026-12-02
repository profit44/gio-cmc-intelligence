# Judging self-assessment (simulated, not an official score)

This is our own estimate against the published criteria. It is **not** a prediction of the result and does not claim a win. Updated 2026-12-02 about 21:20 WIB after keyed proof and a keyed production deploy.

| Criterion (weight) | Evidence | Gaps | Simulated |
|---|---|---|---|
| Works (30) | Public deployment in `"mode":"key"` with `live-key` market data; 18/18 E2E on the live URL (desktop + Android) after the key was added; 39/39 unit/route tests; graceful labelled fallback when a plan or network error happens | Startup trending is unavailable on the current plan (real 403/1006); the app shows a labelled derived list instead | 28 |
| Usefulness (25) | Explains *why* assets draw attention, with confidence and risk; research reports with sources; alerts; compare; tool API for other agents | Explanatory, not predictive; no portfolio or wallet features | 20 |
| Interesting API use (20) | 10 endpoints in the product (11 attempted in proof) including F&G, Altcoin Season, CMC20/100 as benchmarks; credit-aware design; keyless/Pro switch; live credit log; authenticated + keyless + error proof | No OHLCV or DEX endpoints (Startup-tier / scope). Trending itself is not yet live because this key's plan is Basic | 17 |
| Code and docs (15) | TypeScript strict, pure tested engine, server-only key, secret scan of repo and of the live client bundle, architecture, constraints, keyed proof with the key redacted | A human review of the DoraHacks form is still outstanding | 14 |
| Presentation (10) | 2:19 1080p video recorded from the app with voiceover and subtitles, served as a direct mp4 on the site; screenshots; ready-to-paste submission | TTS voice, not a human | 7 |
| **Total** | | | **86 / 100** |

Remaining score levers (user actions): register on DoraHacks with the CMC account email so trending can return 200, and optionally record a human voiceover.
