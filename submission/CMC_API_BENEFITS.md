# What the CMC API made possible

1. **One call powers five features.** `listings/latest` with `limit=200` costs 1 credit and returns price, market cap, volume, `volume_change_24h`, percent changes from 1h to 90d, dominance, supply and tags. From that single response GIO builds the market table, the Attention Score, the risk flags, the comparison engine and alert evaluation. Credit-efficient enough to refresh every 60 s on the free Basic plan (15k credits/month).
2. **Market regime from first-party indicators.** CMC's own Fear & Greed, Altcoin Season Index, CMC20 and CMC100 give a regime ("Risk-off: extreme fear") that comes from CMC data, not from a model guess. The agent cites these as FACT.
3. **Benchmarks for relative strength.** The CMC100 24h change is the baseline for "is this asset outperforming the market", which turns raw % changes into an explanation.
4. **Tags make filtering honest.** The `stablecoin`, `usd-stablecoin` and `wrapped-tokens` tags let GIO drop assets that would distort momentum scores, and run depeg checks only on USD stablecoins.
5. **Keyless Public API = zero-friction demo.** Judges can open the live site and see real, current CMC data without anyone embedding a key in the deployment. With a key, the same code moves to the authenticated Pro API and Startup endpoints (trending).
6. **`status.credit_count` in every response** lets GIO show a per-call credit log in the UI, so cost is visible, not hidden.
7. **Consistent v3 shapes** (quote arrays with `id: 2781` for USD) are easy to parse defensively and to test with fixtures.
