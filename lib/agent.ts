import "server-only";
import { configFromEnv, CmcError } from "./cmc/client";
import { getMarketBundle, lookupAsset, type MarketBundle } from "./data";
import { buildResearchReport, type AgentStep, type ResearchReport } from "./engine/research";
import { assessRisk } from "./engine/risk";
import { compareAssets, type CompareResult } from "./engine/compare";
import { evaluateAlerts, validateRule, type AlertRule, type AlertTrigger } from "./engine/alerts";
import { llmNarrative } from "./llm";
import type { Asset, Sourced } from "./types";

export class AgentError extends Error { constructor(public status: number, message: string) { super(message); } }

export function findInUniverse(b: MarketBundle, q: string): Asset | null {
  const s = q.trim().toLowerCase();
  if (!s) return null;
  return b.assets.data.find((a) => String(a.id) === s || a.symbol.toLowerCase() === s || a.slug === s || a.name.toLowerCase() === s) ?? null;
}

const clean = (q: string) => q.replace(/[^A-Za-z0-9 \-]/g, "").slice(0, 40).trim();

export async function runResearch(query: string, opts: { llm?: boolean } = {}): Promise<ResearchReport> {
  const q = clean(query);
  if (!q) throw new AgentError(400, "Provide an asset symbol, slug, name or CMC ID (e.g. BTC)");
  const steps: AgentStep[] = [];
  let t = Date.now();
  const b = await getMarketBundle();
  steps.push({ step: 1, tool: "fetch_market_universe", endpoint: b.assets.endpoint, detail: `${b.assets.data.length} assets, global metrics, Fear & Greed, Altcoin Season, CMC20/100`, source: b.assets.source, ms: Date.now() - t });
  t = Date.now();
  let asset: Sourced<Asset> | null = null;
  const local = findInUniverse(b, q);
  if (local) {
    asset = { data: local, source: b.assets.source, endpoint: b.assets.endpoint, fetchedAt: b.assets.fetchedAt, cmcTimestamp: b.assets.cmcTimestamp, note: b.assets.note };
    steps.push({ step: 2, tool: "resolve_asset", endpoint: null, detail: `Found ${local.symbol} (CMC ID ${local.id}) in the top-200 universe`, source: "engine", ms: Date.now() - t });
  } else {
    try {
      const r = await lookupAsset(q);
      if (r.data) asset = { ...r, data: r.data };
      steps.push({ step: 2, tool: "quote_lookup", endpoint: r.endpoint, detail: r.data ? `Resolved ${r.data.symbol} (CMC ID ${r.data.id}). ${r.note ?? ""}` : "No match", source: r.source, ms: Date.now() - t });
    } catch (e) {
      const ce = e as CmcError;
      throw new AgentError(ce.kind === "rate-limit" ? 503 : 404, `"${q}" is not in the top-200 universe and the quote lookup failed (${ce.kind}). Try again shortly or use a top-200 symbol.`);
    }
  }
  if (!asset) throw new AgentError(404, `No CoinMarketCap asset found for "${q}"`);
  t = Date.now();
  const att = b.attention.find((x) => x.id === asset!.data.id) ?? null;
  const risk = b.risk.find((x) => x.id === asset!.data.id) ?? assessRisk(asset.data);
  steps.push({ step: 3, tool: "score_asset", endpoint: null, detail: `Attention ${att ? att.score : "not ranked"}, risk ${risk.score} (${risk.level}), ${risk.flags.length} flags`, source: "engine", ms: Date.now() - t });
  steps.push({ step: 4, tool: "classify_regime", endpoint: b.fearGreed.endpoint, detail: b.regime.label, source: b.fearGreed.source });
  const report = buildResearchReport({
    asset, attention: att, risk, regime: b.regime,
    regimeSource: [b.global, b.fearGreed, b.altSeason, b.cmc100].map((d) => ({ endpoint: d.endpoint, source: d.source, fetchedAt: d.fetchedAt })),
    rankInUniverse: att ? { rank: b.attention.indexOf(att) + 1, of: b.attention.length } : null,
    steps,
  });
  if (opts.llm !== false) {
    const n = await llmNarrative(report);
    if (n) report.opinion.llm = n;
  }
  return report;
}

export async function runMarketBrief() {
  const b = await getMarketBundle();
  const top = b.attention.slice(0, 5).map((x) => ({ symbol: x.symbol, score: x.score, confidence: x.confidence, label: x.label, why: x.reasons.map((r) => r.text) }));
  const risky = b.risk.filter((r) => r.flags.some((f) => f.severity !== "info")).sort((x, y) => y.score - x.score).slice(0, 5).map((r) => ({ symbol: r.symbol, score: r.score, level: r.level, flags: r.flags.map((f) => f.text) }));
  return { regime: b.regime, topAttention: top, riskWatch: risky, sources: { listings: b.assets.source, global: b.global.source, fearGreed: b.fearGreed.source }, fetchedAt: b.assets.fetchedAt, disclaimer: "Rule-based summary of CoinMarketCap data. Not financial advice." };
}

export async function runCompare(symbols: string[]): Promise<CompareResult & { sources: Record<string, string> }> {
  const list = [...new Set(symbols.map(clean).filter(Boolean).map((s) => s.toUpperCase()))].slice(0, 4);
  if (list.length < 2) throw new AgentError(400, "Provide 2–4 symbols, e.g. ?symbols=BTC,ETH,SOL");
  const b = await getMarketBundle();
  const assets: Asset[] = []; const sources: Record<string, string> = {};
  for (const s of list) {
    const local = findInUniverse(b, s);
    if (local) { assets.push(local); sources[local.symbol] = b.assets.source; continue; }
    try { const r = await lookupAsset(s); if (r.data) { assets.push(r.data); sources[r.data.symbol] = r.source; } } catch { /* reported below */ }
  }
  if (assets.length < 2) throw new AgentError(404, `Could not resolve at least two of: ${list.join(", ")}`);
  const att = new Map(b.attention.map((x) => [x.id, x]));
  const risk = new Map(assets.map((a) => [a.id, b.risk.find((r) => r.id === a.id) ?? assessRisk(a)]));
  return { ...compareAssets(assets, att, risk), sources };
}

export async function runAlerts(rules: unknown): Promise<{ triggers: AlertTrigger[]; evaluated: number; rejected: { index: number; error: string }[]; source: string; fetchedAt: string }> {
  if (!Array.isArray(rules)) throw new AgentError(400, "Body must be { rules: AlertRule[] }");
  if (rules.length > 50) throw new AgentError(400, "At most 50 rules per request");
  const rejected: { index: number; error: string }[] = []; const ok: AlertRule[] = [];
  rules.forEach((r, i) => { const err = validateRule(r as AlertRule); if (err) rejected.push({ index: i, error: err }); else ok.push({ ...(r as AlertRule), id: String((r as AlertRule).id ?? `rule-${i}`) }); });
  const b = await getMarketBundle();
  const triggers = evaluateAlerts(ok, b.assets.data, { attention: new Map(b.attention.map((x) => [x.id, x.score])), risk: new Map(b.risk.map((x) => [x.id, x.score])) });
  return { triggers, evaluated: ok.length, rejected, source: b.assets.source, fetchedAt: b.assets.fetchedAt };
}

/** Tool manifest in OpenAI function-calling format, so any LLM agent can use GIO as a tool. */
export const TOOLS = [
  { type: "function", function: { name: "market_brief", description: "Current crypto market regime (CMC Fear & Greed, Altcoin Season, CMC100, global metrics), top attention assets with reasons, and risk watchlist.", parameters: { type: "object", properties: {}, required: [] } } },
  { type: "function", function: { name: "research_asset", description: "Evidence-first research report on one asset: facts with CMC endpoint + timestamp, estimates with formulas, rule-based opinion, risk flags, confidence.", parameters: { type: "object", properties: { query: { type: "string", description: "Symbol, slug, name or CMC ID, e.g. BTC" } }, required: ["query"] } } },
  { type: "function", function: { name: "compare_assets", description: "Compare 2–4 assets on performance, liquidity, attention and risk with data-backed conclusions.", parameters: { type: "object", properties: { symbols: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 } }, required: ["symbols"] } } },
  { type: "function", function: { name: "evaluate_alerts", description: "Evaluate alert rules (price, % change, volume change, attention, risk) against live CMC data.", parameters: { type: "object", properties: { rules: { type: "array", items: { type: "object", properties: { id: { type: "string" }, symbol: { type: "string" }, metric: { type: "string", enum: ["price", "pct1h", "pct24h", "pct7d", "volumeChange24h", "volume24h", "attention", "risk"] }, op: { type: "string", enum: [">", "<", "abs>"] }, value: { type: "number" } }, required: ["symbol", "metric", "op", "value"] } } }, required: ["rules"] } } },
] as const;

export async function runTool(name: string, args: any) {
  switch (name) {
    case "market_brief": return runMarketBrief();
    case "research_asset": return runResearch(String(args?.query ?? ""), { llm: false });
    case "compare_assets": return runCompare(Array.isArray(args?.symbols) ? args.symbols.map(String) : String(args?.symbols ?? "").split(","));
    case "evaluate_alerts": return runAlerts(args?.rules);
    default: throw new AgentError(400, `Unknown tool "${name}". GET /api/agent lists the tools.`);
  }
}
export { configFromEnv };
