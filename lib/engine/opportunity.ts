import type { Asset } from "../types";
import { clamp, fmtPct, fmtUsd, median, percentileRank, round } from "./stats";
import { eligible } from "./universe";

/**
 * ATTENTION SCORE (0–100): why an asset is drawing market attention right now, computed only from
 * fields returned by /v3/cryptocurrency/listings/latest. It is a ranking of observable activity,
 * NOT a buy/sell signal or a price prediction.
 *
 *   momentum          30%  percentile of 0.2·Δ1h + 0.4·Δ24h + 0.4·Δ7d
 *   relativeStrength  20%  percentile of (Δ24h − benchmark24h) + (Δ7d − median Δ7d)
 *   volumeExpansion   20%  percentile of volume_change_24h
 *   turnover          15%  percentile of min(volume_24h / market_cap, 0.5)
 *   trendConsistency  15%  share of Δ1h, Δ24h, Δ7d, Δ30d that are positive
 *
 * CONFIDENCE (0–100) = 30·completeness + 30·agreement + 25·liquidity + 15·freshness
 *   completeness: share of the 7 required fields present
 *   agreement:    share of the 5 components on the same side of 50 as the total score
 *   liquidity:    1.0 if vol ≥ $50M, 0.8 if ≥ $10M, 0.5 if ≥ $1M, else 0.2
 *   freshness:    1.0 if data < 5 min old, 0.8 < 1 h, 0.5 < 24 h, else 0.2
 */
export const WEIGHTS = { momentum: 0.3, relativeStrength: 0.2, volumeExpansion: 0.2, turnover: 0.15, trendConsistency: 0.15 } as const;
export type Component = keyof typeof WEIGHTS;

export interface Reason { kind: "fact" | "estimate"; text: string; field?: string }

export interface AttentionResult {
  id: number;
  symbol: string;
  name: string;
  score: number;
  confidence: number;
  components: Record<Component, number>;
  confidenceParts: { completeness: number; agreement: number; liquidity: number; freshness: number };
  label: string;
  reasons: Reason[];
  turnover: number | null;
}

const momentumRaw = (a: Asset) => (a.pct1h === null || a.pct24h === null || a.pct7d === null ? null : 0.2 * a.pct1h + 0.4 * a.pct24h + 0.4 * a.pct7d);
export const turnoverOf = (a: Asset) => (a.volume24h && a.marketCap ? a.volume24h / a.marketCap : null);

export function liquidityFactor(vol: number | null): number {
  const v = vol ?? 0;
  return v >= 50e6 ? 1 : v >= 10e6 ? 0.8 : v >= 1e6 ? 0.5 : 0.2;
}
export function freshnessFactor(lastUpdated: string | null, nowMs: number): number {
  if (!lastUpdated) return 0.2;
  const age = nowMs - new Date(lastUpdated).getTime();
  if (!Number.isFinite(age)) return 0.2;
  return age < 5 * 60e3 ? 1 : age < 3600e3 ? 0.8 : age < 86400e3 ? 0.5 : 0.2;
}

function labelFor(c: Record<Component, number>, a: Asset): string {
  if (c.momentum >= 70 && c.volumeExpansion >= 70) return "Momentum with expanding volume";
  if (c.relativeStrength >= 75) return "Outperforming the market";
  if (c.volumeExpansion >= 80 && Math.abs(a.pct24h ?? 0) < 2) return "Volume surge, price flat";
  if (c.momentum >= 70) return "Price momentum";
  if (c.turnover >= 80) return "Unusually active trading";
  if (c.momentum <= 25 && c.volumeExpansion >= 60) return "Selling pressure with volume";
  return "No strong activity signal";
}

export function scoreAttention(universe: Asset[], opts: { benchmark24h?: number | null; nowMs?: number } = {}): AttentionResult[] {
  const nowMs = opts.nowMs ?? Date.now();
  const pool = universe.filter((a) => eligible(a).ok);
  const mom = pool.map(momentumRaw);
  const med24 = median(pool.map((a) => a.pct24h));
  const bench24 = opts.benchmark24h ?? med24 ?? 0;
  const med7 = median(pool.map((a) => a.pct7d)) ?? 0;
  const rsRaw = (a: Asset) => (a.pct24h === null || a.pct7d === null ? null : a.pct24h - bench24 + (a.pct7d - med7));
  const rs = pool.map(rsRaw);
  const vc = pool.map((a) => a.volumeChange24h);
  const to = pool.map((a) => { const t = turnoverOf(a); return t === null ? null : Math.min(t, 0.5); });

  return pool.map((a) => {
    const t = turnoverOf(a);
    const signs = [a.pct1h, a.pct24h, a.pct7d, a.pct30d].filter((x): x is number => x !== null);
    const c: Record<Component, number> = {
      momentum: percentileRank(mom, momentumRaw(a)) ?? 50,
      relativeStrength: percentileRank(rs, rsRaw(a)) ?? 50,
      volumeExpansion: percentileRank(vc, a.volumeChange24h) ?? 50,
      turnover: percentileRank(to, t === null ? null : Math.min(t, 0.5)) ?? 50,
      trendConsistency: signs.length ? (signs.filter((x) => x > 0).length / signs.length) * 100 : 50,
    };
    const score = clamp((Object.keys(WEIGHTS) as Component[]).reduce((s, k) => s + WEIGHTS[k] * c[k], 0));
    const req = [a.price, a.marketCap, a.volume24h, a.volumeChange24h, a.pct1h, a.pct24h, a.pct7d];
    const completeness = req.filter((x) => x !== null).length / req.length;
    const side = score >= 50;
    const agreement = (Object.values(c).filter((v) => (v >= 50) === side).length) / 5;
    const liquidity = liquidityFactor(a.volume24h);
    const freshness = freshnessFactor(a.lastUpdated, nowMs);
    const confidence = clamp(100 * (0.3 * completeness + 0.3 * agreement + 0.25 * liquidity + 0.15 * freshness));

    const reasons: Reason[] = [];
    reasons.push({ kind: "fact", field: "percent_change_1h/24h/7d", text: `Price change: ${fmtPct(a.pct1h)} (1h), ${fmtPct(a.pct24h)} (24h), ${fmtPct(a.pct7d)} (7d).` });
    if (a.volumeChange24h !== null) reasons.push({ kind: "fact", field: "volume_change_24h", text: `24h volume ${fmtUsd(a.volume24h)}, ${fmtPct(a.volumeChange24h)} vs the previous 24h.` });
    if (t !== null) reasons.push({ kind: "estimate", text: `Turnover (volume ÷ market cap) = ${(t * 100).toFixed(2)}%, ${c.turnover >= 50 ? "above" : "below"} the universe median.` });
    reasons.push({ kind: "estimate", text: `Relative strength: 24h move is ${fmtPct((a.pct24h ?? 0) - bench24)} vs benchmark (${fmtPct(bench24)}).` });
    reasons.push({ kind: "estimate", text: `Momentum percentile ${round(c.momentum, 0)}, volume-expansion percentile ${round(c.volumeExpansion, 0)} out of ${pool.length} eligible assets.` });

    return {
      id: a.id, symbol: a.symbol, name: a.name,
      score: round(score, 1), confidence: round(confidence, 0),
      components: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, round(v, 1)])) as Record<Component, number>,
      confidenceParts: { completeness: round(completeness, 2), agreement: round(agreement, 2), liquidity, freshness },
      label: labelFor(c, a), reasons, turnover: t,
    };
  }).sort((x, y) => y.score - x.score);
}
