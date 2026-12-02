# Demo video script (as recorded)

File: [https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4](https://gio-cmc-intelligence.vercel.app/GIO_CMC_DEMO.mp4) (also in `public/GIO_CMC_DEMO.mp4` and GitHub release `v1.0-demo`). 1920×1080, H.264/AAC, 2:19. English voiceover generated with Piper TTS (en_US voice), subtitles burned in (`demo-video-subtitles.srt`).
Recorded on 2026-12-02 (about 19:58 WIB) with Playwright from the running app (production build, `next start`) using **real CMC Keyless Public API data**. Nothing was edited into the UI. Badges such as `STALE CACHE` visible in the video are real fallbacks that happened during recording.

| Time | Screen | Voiceover |
|---|---|---|
| 0:00 | Title card | (silence) |
| 0:04 | Overview | Crypto dashboards show numbers, but they rarely explain them, and almost never show where a conclusion came from. GIO CMC Intelligence is an evidence-first AI market agent, built on the CoinMarketCap API. |
| 0:17 | Overview | The overview pulls live CoinMarketCap data: the top two hundred listings, global metrics, Fear and Greed, the Altcoin Season Index, and the CMC20 and CMC100 indexes. GIO turns them into a market regime. Every panel carries a source badge and a fetch time. |
| 0:35 | Opportunity Scanner | The opportunity scanner ranks assets by Attention Score. It explains why an asset draws attention: momentum, strength against the CMC100, volume expansion, turnover and trend consistency, each with a confidence value. Stablecoins and wrapped tokens are filtered out with CMC tags. |
| 0:54 | Risk Intelligence | Risk intelligence flags extreme moves, volume spikes, thin trading and dilution. It also lists what it does not assess. GIO never calls a token a rug pull. |
| 1:05 | AI Research Agent (SOL query) | The research agent runs a multi-step plan: fetch, resolve, score, classify the regime, then compose. The report separates facts, estimates and opinion, and cites the endpoint, field and timestamp behind every fact. The same tools are exposed as a function-calling API for other agents. |
| 1:24 | Smart Alerts (adds BTC > 50000) | Smart alerts watch price, percentage change, volume, attention or risk. Rules are saved in the browser and checked on every refresh, or by bots through a POST endpoint. |
| 1:35 | Comparison Engine | The comparison engine puts up to four assets side by side, picks a leader for each metric, and writes conclusions backed by the data. |
| 1:43 | API & Method (call log) | The API and method tab shows every CoinMarketCap call this server made, with HTTP status, credit count and latency. One listings call, costing one credit, powers five features. When the free keyless pool is rate limited, GIO falls back to cache, then to a clearly labelled snapshot. |
| 2:02 | Android (Pixel 7) view | And it works on Android, with a bottom navigation bar. |
| 2:06 | Closing card | GIO CMC Intelligence. Built with the CoinMarketCap API for the AI Agents and Automation track. The live demo and source code are linked in the submission. Not financial advice. |
