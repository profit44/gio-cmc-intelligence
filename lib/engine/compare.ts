import type { Asset } from "../types";
import type { AttentionResult } from "./opportunity";
import type { RiskResult } from "./risk";
import { fmtPct, fmtUsd } from "./stats";
import { turnoverOf } from "./opportunity";

export interface CompareRow { metric: string; key: string; better: "higher" | "lower"; values: Record<string, number | null>; display: Record<string, string>; leader: string | null }
export interface CompareResult { symbols: string[]; rows: CompareRow[]; conclusions: string[]; caveat: string }

export function compareAssets(assets: Asset[], attention: Map<number, AttentionResult>, risk: Map<number, RiskResult>): CompareResult {
  const syms = assets.map((a) => a.symbol);
  const defs: { metric: string; key: string; better: "higher" | "lower"; get: (a: Asset) => number | null; fmt: (n: number | null) => string }[] = [
    { metric: "Price", key: "price", better: "higher", get: (a) => a.price, fmt: fmtUsd },
    { metric: "Market cap", key: "marketCap", better: "higher", get: (a) => a.marketCap, fmt: fmtUsd },
    { metric: "24h volume", key: "volume24h", better: "higher", get: (a) => a.volume24h, fmt: fmtUsd },
    { metric: "Change 24h", key: "pct24h", better: "higher", get: (a) => a.pct24h, fmt: (n) => fmtPct(n) },
    { metric: "Change 7d", key: "pct7d", better: "higher", get: (a) => a.pct7d, fmt: (n) => fmtPct(n) },
    { metric: "Change 30d", key: "pct30d", better: "higher", get: (a) => a.pct30d, fmt: (n) => fmtPct(n) },
    { metric: "Volume change 24h", key: "volumeChange24h", better: "higher", get: (a) => a.volumeChange24h, fmt: (n) => fmtPct(n, 1) },
    { metric: "Turnover (vol/mcap)", key: "turnover", better: "higher", get: (a) => { const t = turnoverOf(a); return t === null ? null : t * 100; }, fmt: (n) => (n === null ? "n/a" : `${n.toFixed(2)}%`) },
    { metric: "Attention score", key: "attention", better: "higher", get: (a) => attention.get(a.id)?.score ?? null, fmt: (n) => (n === null ? "not ranked" : n.toFixed(1)) },
    { metric: "Risk score", key: "risk", better: "lower", get: (a) => risk.get(a.id)?.score ?? null, fmt: (n) => (n === null ? "n/a" : n.toFixed(1)) },
  ];
  const rows: CompareRow[] = defs.map((d) => {
    const values: Record<string, number | null> = {}; const display: Record<string, string> = {};
    for (const a of assets) { const v = d.get(a); values[a.symbol] = v; display[a.symbol] = d.fmt(v); }
    const valid = Object.entries(values).filter(([, v]) => v !== null) as [string, number][];
    let leader: string | null = null;
    if (valid.length >= 2 && d.key !== "price") leader = valid.reduce((b, c) => (d.better === "higher" ? (c[1] > b[1] ? c : b) : (c[1] < b[1] ? c : b)))[0];
    return { metric: d.metric, key: d.key, better: d.better, values, display, leader };
  });
  const lead = (k: string) => rows.find((r) => r.key === k)?.leader;
  const val = (k: string, s: string) => rows.find((r) => r.key === k)?.values[s] ?? null;
  const conclusions: string[] = [];
  const m7 = lead("pct7d"); if (m7) conclusions.push(`${m7} has the strongest 7-day performance (${fmtPct(val("pct7d", m7))}).`);
  const m24 = lead("pct24h"); if (m24 && m24 !== m7) conclusions.push(`${m24} leads over the last 24h (${fmtPct(val("pct24h", m24))}), so short- and medium-term leadership differ.`);
  const liq = lead("volume24h"); if (liq) conclusions.push(`${liq} is the most liquid (${fmtUsd(val("volume24h", liq))} traded in 24h).`);
  const vx = lead("volumeChange24h"); if (vx) conclusions.push(`${vx} has the strongest trading-activity trend (${fmtPct(val("volumeChange24h", vx), 1)} volume vs the prior 24h)${(val("volumeChange24h", vx) ?? 0) < 0 ? ", although volume is falling for all of them" : ""}.`);
  const lr = lead("risk");
  if (lr) {
    const riskVals = Object.entries(rows.find((r) => r.key === "risk")!.values).filter((e): e is [string, number] => e[1] !== null);
    const riskiest = riskVals.sort((a, b) => b[1] - a[1])[0]?.[0];
    conclusions.push(`${lr} has the lowest GIO risk score (${val("risk", lr)?.toFixed(1)})${riskiest && riskiest !== lr ? `; ${riskiest} carries the most risk (${val("risk", riskiest)?.toFixed(1)})` : ""}.`);
  }
  const at = lead("attention"); if (at) conclusions.push(`On risk-unadjusted market attention, ${at} ranks highest (${val("attention", at)?.toFixed(1)}/100).`);
  return { symbols: syms, rows, conclusions, caveat: "Comparison of CMC market data at fetch time. Past performance is not a forecast; this is not investment advice." };
}
