import type { Asset, DataSource, Sourced } from "../types";
import type { AttentionResult } from "./opportunity";
import { NOT_ASSESSED, type RiskResult } from "./risk";
import type { Regime } from "./regime";
import { fmtPct, fmtUsd } from "./stats";

export interface AgentStep { step: number; tool: string; endpoint: string | null; detail: string; source: DataSource | "engine"; ms?: number }
export interface Evidence { label: string; value: string; field: string; endpoint: string; source: DataSource; fetchedAt: string }
export interface Estimate { label: string; value: string; method: string }
export interface ResearchReport {
  subject: string;
  generatedAt: string;
  steps: AgentStep[];
  facts: Evidence[];
  estimates: Estimate[];
  opinion: { label: "AI OPINION (rule-based, not advice)"; text: string[]; llm?: { model: string; text: string } };
  risks: string[];
  notAssessed: string[];
  whatWouldChange: string[];
  confidence: { value: number; explanation: string } | null;
  dataQuality: string;
}

export interface ResearchInput {
  asset: Sourced<Asset>;
  attention: AttentionResult | null;
  risk: RiskResult;
  regime: Regime;
  regimeSource: { endpoint: string; source: DataSource; fetchedAt: string }[];
  rankInUniverse: { rank: number; of: number } | null;
  steps: AgentStep[];
}

/** Deterministic research write-up: every sentence is built from a number in FACTS or ESTIMATES. */
export function buildResearchReport(inp: ResearchInput, nowIso = new Date().toISOString()): ResearchReport {
  const a = inp.asset.data;
  const src = { endpoint: inp.asset.endpoint, source: inp.asset.source, fetchedAt: inp.asset.fetchedAt };
  const f = (label: string, value: string, field: string): Evidence => ({ label, value, field, ...src });
  const facts: Evidence[] = [
    f("Price", fmtUsd(a.price), "quote.USD.price"),
    f("CMC rank", a.rank === null ? "n/a" : `#${a.rank}`, "cmc_rank"),
    f("Market cap", fmtUsd(a.marketCap), "quote.USD.market_cap"),
    f("24h volume", fmtUsd(a.volume24h), "quote.USD.volume_24h"),
    f("Volume change 24h", fmtPct(a.volumeChange24h, 1), "quote.USD.volume_change_24h"),
    f("Change 1h / 24h / 7d", `${fmtPct(a.pct1h)} / ${fmtPct(a.pct24h)} / ${fmtPct(a.pct7d)}`, "quote.USD.percent_change_*"),
    f("Change 30d / 90d", `${fmtPct(a.pct30d)} / ${fmtPct(a.pct90d)}`, "quote.USD.percent_change_30d/90d"),
    f("Fully diluted cap", fmtUsd(a.fdv), "quote.USD.fully_diluted_market_cap"),
    f("Last updated by CMC", a.lastUpdated ?? "n/a", "quote.USD.last_updated"),
  ];
  for (const rf of inp.regime.facts) {
    const rs = inp.regimeSource.find((x) => x.endpoint === rf.endpoint);
    facts.push({ label: "Market context", value: rf.text, field: "", endpoint: rf.endpoint, source: rs?.source ?? "unavailable", fetchedAt: rs?.fetchedAt ?? "" });
  }

  const estimates: Estimate[] = [];
  const t = a.volume24h && a.marketCap ? a.volume24h / a.marketCap : null;
  if (t !== null) estimates.push({ label: "Turnover", value: `${(t * 100).toFixed(2)}% of market cap per day`, method: "volume_24h ÷ market_cap" });
  if (inp.risk.volProxy !== null) estimates.push({ label: "Volatility proxy", value: `${inp.risk.volProxy.toFixed(2)}% daily-equivalent`, method: "RMS of (Δ1h·√24, Δ24h, Δ7d/√7)" });
  estimates.push({ label: "Risk score", value: `${inp.risk.score}/100 (${inp.risk.level})`, method: "weighted volatility, drawdown, liquidity, volume anomaly, dilution — see Methodology" });
  if (inp.attention) {
    estimates.push({ label: "Attention score", value: `${inp.attention.score}/100 — ${inp.attention.label}`, method: "weighted percentiles of momentum, relative strength, volume expansion, turnover, trend consistency" });
    if (inp.rankInUniverse) estimates.push({ label: "Attention rank", value: `#${inp.rankInUniverse.rank} of ${inp.rankInUniverse.of} eligible assets`, method: "sorted attention scores, CMC top-200 universe" });
  } else estimates.push({ label: "Attention score", value: "not ranked", method: "asset is outside the eligible universe (stablecoin, wrapped, thin liquidity or outside top 200)" });

  const op: string[] = [];
  const dir = (x: number | null) => (x === null ? "unknown" : x > 0 ? "up" : x < 0 ? "down" : "flat");
  op.push(`${a.name} (${a.symbol}) is ${dir(a.pct24h)} ${fmtPct(a.pct24h)} over 24h and ${dir(a.pct7d)} ${fmtPct(a.pct7d)} over 7 days, in a market GIO classifies as "${inp.regime.label}".`);
  if (inp.attention) {
    const c = inp.attention.components;
    const strong = Object.entries(c).filter(([, v]) => v >= 70).map(([k]) => k);
    const weak = Object.entries(c).filter(([, v]) => v <= 30).map(([k]) => k);
    op.push(`It draws attention mainly through ${strong.length ? strong.join(", ") : "no single dominant factor"}${weak.length ? `, while ${weak.join(", ")} lag the universe` : ""}.`);
  }
  if (a.volumeChange24h !== null && a.pct24h !== null) {
    if (a.volumeChange24h > 50 && Math.abs(a.pct24h) > 3) op.push(`The ${a.pct24h > 0 ? "advance" : "decline"} is backed by rising volume (${fmtPct(a.volumeChange24h, 0)}), which makes it more meaningful than a low-volume drift.`);
    else if (a.volumeChange24h < -20 && Math.abs(a.pct24h) > 3) op.push(`The move happened on falling volume (${fmtPct(a.volumeChange24h, 0)}), so conviction behind it looks limited.`);
    else op.push(`Volume and price are not giving a strong joint signal right now.`);
  }
  if (inp.risk.level === "High" || inp.risk.level === "Elevated") op.push(`Risk is ${inp.risk.level.toLowerCase()} (${inp.risk.score}/100); position sizing and stop discipline matter more than the direction of the signal.`);
  op.push("This is a description of current CMC data, not a prediction or a recommendation to buy or sell.");

  const risks = inp.risk.flags.length ? inp.risk.flags.map((x) => `[${x.severity.toUpperCase()}] ${x.text}`) : ["No rule-based risk flags triggered on current data."];
  const wwc: string[] = [];
  if (a.pct7d !== null) wwc.push(`7d trend flips ${a.pct7d >= 0 ? "negative" : "positive"} (currently ${fmtPct(a.pct7d)}).`);
  if (a.volumeChange24h !== null) wwc.push(`Volume change moves ${a.volumeChange24h >= 0 ? "below 0%" : "above +50%"} (currently ${fmtPct(a.volumeChange24h, 0)}).`);
  wwc.push(`Market regime changes from "${inp.regime.label}" (Fear & Greed, CMC100, total market cap).`);

  const live = ["live-key", "live-keyless", "cache"].includes(inp.asset.source);
  return {
    subject: `${a.name} (${a.symbol})`,
    generatedAt: nowIso,
    steps: [...inp.steps, { step: inp.steps.length + 1, tool: "compose_report", endpoint: null, detail: "Separated facts, estimates and opinion; attached sources and timestamps", source: "engine" }],
    facts, estimates,
    opinion: { label: "AI OPINION (rule-based, not advice)", text: op },
    risks, notAssessed: NOT_ASSESSED, whatWouldChange: wwc,
    confidence: inp.attention ? { value: inp.attention.confidence, explanation: `completeness ${inp.attention.confidenceParts.completeness}, signal agreement ${inp.attention.confidenceParts.agreement}, liquidity ${inp.attention.confidenceParts.liquidity}, freshness ${inp.attention.confidenceParts.freshness}` } : null,
    dataQuality: live ? `Live CoinMarketCap data (${inp.asset.source}), fetched ${inp.asset.fetchedAt}.` : `NOT LIVE: ${inp.asset.source} data from ${inp.asset.fetchedAt}. ${inp.asset.note ?? ""}`,
  };
}
