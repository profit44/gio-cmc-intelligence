import type { Asset } from "../types";
import { clamp, fmtPct, fmtUsd, round } from "./stats";
import { isStablecoin, isUsdStablecoin } from "./universe";
import { turnoverOf } from "./opportunity";

/**
 * RISK SCORE (0–100, higher = riskier), from listings/quotes fields only.
 *   volatility  35%  daily-equivalent move proxy: RMS of (Δ1h·√24, Δ24h, Δ7d/√7); 10%/day ⇒ 100
 *   drawdown    15%  depth of Δ30d / Δ90d losses (−50% ⇒ 100)
 *   liquidity   20%  thin turnover (<0.5%/day) or small cap (<$100M)
 *   volumeAnom  20%  volume_change_24h > +200% or turnover > 100% of market cap
 *   dilution    10%  fully-diluted cap ÷ market cap (≥3× ⇒ 100)
 * Flags are raised independently of the score (extreme move, depeg, volume spike…).
 *
 * NOT ASSESSED (data not available from these endpoints): smart-contract security, rug-pull / honeypot
 * risk, liquidity locks, team or treasury behaviour, exchange solvency, regulatory risk, news.
 */
export const RISK_WEIGHTS = { volatility: 0.35, drawdown: 0.15, liquidity: 0.2, volumeAnomaly: 0.2, dilution: 0.1 } as const;
export type RiskComponent = keyof typeof RISK_WEIGHTS;
export type Severity = "info" | "warning" | "critical";
export interface RiskFlag { code: string; severity: Severity; text: string }
export interface RiskResult {
  id: number; symbol: string; name: string;
  score: number; level: "Low" | "Moderate" | "Elevated" | "High";
  components: Record<RiskComponent, number>;
  volProxy: number | null;
  flags: RiskFlag[];
}

export const NOT_ASSESSED = [
  "Smart-contract security, honeypot or rug-pull risk",
  "Liquidity locks, token unlock schedules and treasury movements",
  "Team, governance or exchange-solvency risk",
  "News, regulation and social sentiment for the specific asset",
];

export function volatilityProxy(a: Asset): number | null {
  const parts: number[] = [];
  if (a.pct1h !== null) parts.push(a.pct1h * Math.sqrt(24));
  if (a.pct24h !== null) parts.push(a.pct24h);
  if (a.pct7d !== null) parts.push(a.pct7d / Math.sqrt(7));
  if (!parts.length) return null;
  return Math.sqrt(parts.reduce((s, x) => s + x * x, 0) / parts.length);
}

export const levelOf = (s: number): RiskResult["level"] => (s < 30 ? "Low" : s < 55 ? "Moderate" : s < 75 ? "Elevated" : "High");

export function assessRisk(a: Asset): RiskResult {
  const flags: RiskFlag[] = [];
  const vp = volatilityProxy(a);
  const t = turnoverOf(a);
  const stable = isStablecoin(a);

  const volatility = vp === null ? 50 : clamp(vp * 10);
  const worst = Math.min(a.pct30d ?? 0, (a.pct90d ?? 0) * 0.8);
  const drawdown = clamp((-worst / 50) * 100);
  let liquidity = 0;
  if (t !== null && t < 0.005) liquidity += 60;
  if ((a.marketCap ?? 0) < 100e6) liquidity += 40;
  if (a.volume24h !== null && a.volume24h < 1e6) liquidity = 100;
  let volumeAnomaly = 0;
  if ((a.volumeChange24h ?? 0) > 200) volumeAnomaly += 60;
  else if ((a.volumeChange24h ?? 0) > 100) volumeAnomaly += 30;
  if (t !== null && t > 1) volumeAnomaly += 50;
  const dil = a.fdv && a.marketCap ? a.fdv / a.marketCap : null;
  const dilution = dil === null ? 0 : clamp(((dil - 1) / 2) * 100);

  const components: Record<RiskComponent, number> = { volatility, drawdown, liquidity: clamp(liquidity), volumeAnomaly: clamp(volumeAnomaly), dilution };
  let score = (Object.keys(RISK_WEIGHTS) as RiskComponent[]).reduce((s, k) => s + RISK_WEIGHTS[k] * components[k], 0);

  if (stable) {
    const dev = a.price !== null ? Math.abs(a.price - 1) : 0; // only meaningful for USD-pegged coins
    if (isUsdStablecoin(a) && a.price !== null && dev > 0.005) {
      flags.push({ code: "DEPEG", severity: "critical", text: `Stablecoin trading at ${fmtUsd(a.price)} (${(dev * 100).toFixed(2)}% from $1).` });
      score = Math.max(score, 80);
    } else score = Math.min(score, 15);
  }
  if (a.pct24h !== null && Math.abs(a.pct24h) >= 15) flags.push({ code: "EXTREME_24H", severity: "critical", text: `Extreme 24h move: ${fmtPct(a.pct24h)}.` });
  else if (a.pct24h !== null && Math.abs(a.pct24h) >= 8) flags.push({ code: "LARGE_24H", severity: "warning", text: `Large 24h move: ${fmtPct(a.pct24h)}.` });
  if (a.pct1h !== null && Math.abs(a.pct1h) >= 4) flags.push({ code: "FAST_1H", severity: "warning", text: `Fast 1h move: ${fmtPct(a.pct1h)} — potential for extreme intraday swings.` });
  if ((a.volumeChange24h ?? 0) > 200) flags.push({ code: "VOLUME_SPIKE", severity: "warning", text: `Volume up ${fmtPct(a.volumeChange24h, 0)} in 24h — activity spike, cause unknown from market data alone.` });
  if (t !== null && t > 1) flags.push({ code: "TURNOVER_GT_MCAP", severity: "warning", text: `24h volume (${fmtUsd(a.volume24h)}) exceeds market cap (${fmtUsd(a.marketCap)}).` });
  if (t !== null && t < 0.005 && !stable) flags.push({ code: "THIN_TRADING", severity: "info", text: `Low turnover (${(t * 100).toFixed(2)}%/day): price can gap on modest orders.` });
  if (dil !== null && dil >= 2 && !stable) flags.push({ code: "DILUTION", severity: "info", text: `Fully-diluted cap is ${dil.toFixed(1)}× market cap: future supply overhang.` });
  if ((a.pct30d ?? 0) <= -30) flags.push({ code: "DRAWDOWN_30D", severity: "warning", text: `Down ${fmtPct(a.pct30d)} over 30 days.` });
  if (a.volumeChange24h !== null && a.volumeChange24h > 100 && a.pct24h !== null && Math.abs(a.pct24h) < 1) flags.push({ code: "VOLUME_PRICE_DIVERGENCE", severity: "info", text: "Volume doubled while price barely moved: watch for a breakout either way." });

  const s = round(clamp(score), 1);
  return { id: a.id, symbol: a.symbol, name: a.name, score: s, level: levelOf(s), components: Object.fromEntries(Object.entries(components).map(([k, v]) => [k, round(v, 1)])) as Record<RiskComponent, number>, volProxy: vp === null ? null : round(vp, 2), flags };
}
