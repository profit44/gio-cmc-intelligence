import type { AltSeason, FearGreed, GlobalMetrics, IndexLatest } from "../types";
import { fmtPct, fmtUsd } from "./stats";

export interface RegimeFact { text: string; endpoint: string }
export interface Regime { label: string; tone: "risk-off" | "neutral" | "risk-on"; facts: RegimeFact[]; interpretation: string }

/** Market regime from CMC proprietary indicators + global metrics. Rule-based and fully explained. */
export function marketRegime(g: GlobalMetrics | null, fg: FearGreed | null, alt: AltSeason | null, cmc100: IndexLatest | null): Regime {
  const facts: RegimeFact[] = [];
  const add = (text: string, endpoint: string) => facts.push({ text, endpoint });
  let points = 0;
  if (fg) { add(`CMC Fear & Greed = ${fg.value} (${fg.classification}).`, "/v3/fear-and-greed/latest"); points += fg.value <= 25 ? -2 : fg.value <= 45 ? -1 : fg.value >= 75 ? 2 : fg.value >= 55 ? 1 : 0; }
  if (g?.totalMarketCapChange24h !== null && g?.totalMarketCapChange24h !== undefined) { add(`Total market cap ${fmtUsd(g.totalMarketCap)} (${fmtPct(g.totalMarketCapChange24h)} 24h).`, "/v1/global-metrics/quotes/latest"); points += g.totalMarketCapChange24h <= -3 ? -1 : g.totalMarketCapChange24h >= 3 ? 1 : 0; }
  if (g?.btcDominance !== null && g?.btcDominance !== undefined) add(`BTC dominance ${g.btcDominance.toFixed(2)}%${g.btcDominanceChange24h !== null ? ` (${fmtPct(g.btcDominanceChange24h)} 24h)` : ""}.`, "/v1/global-metrics/quotes/latest");
  if (alt) add(`Altcoin Season Index = ${alt.index}/100${alt.index >= 75 ? " (altcoin season)" : alt.index <= 25 ? " (bitcoin season)" : " (no clear season)"}.`, "/v1/altcoin-season-index/latest");
  if (cmc100?.change24h !== null && cmc100?.change24h !== undefined) { add(`CMC100 index ${cmc100.value.toFixed(2)} (${fmtPct(cmc100.change24h)} 24h).`, "/v3/index/cmc100-latest"); points += cmc100.change24h <= -3 ? -1 : cmc100.change24h >= 3 ? 1 : 0; }
  const tone: Regime["tone"] = points <= -2 ? "risk-off" : points >= 2 ? "risk-on" : "neutral";
  const label = tone === "risk-off" ? (fg && fg.value <= 25 ? "Risk-off: extreme fear" : "Risk-off") : tone === "risk-on" ? "Risk-on" : "Neutral / mixed";
  const interpretation = tone === "risk-off"
    ? "Sentiment and breadth are weak. Momentum signals fail more often in this regime; GIO shows them with lower conviction and highlights risk flags first."
    : tone === "risk-on"
      ? "Sentiment and breadth are supportive. Momentum signals tend to persist longer, but extreme greed raises reversal risk."
      : "Signals are mixed. Treat single-asset moves as idiosyncratic rather than market-wide.";
  return { label, tone, facts, interpretation };
}
