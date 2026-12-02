import { describe, expect, it } from "vitest";
import { median, percentileRank } from "@/lib/engine/stats";
import { scoreAttention, WEIGHTS, freshnessFactor } from "@/lib/engine/opportunity";
import { assessRisk, RISK_WEIGHTS } from "@/lib/engine/risk";
import { eligible } from "@/lib/engine/universe";
import { compareAssets } from "@/lib/engine/compare";
import { evaluateAlerts, validateRule } from "@/lib/engine/alerts";
import { marketRegime } from "@/lib/engine/regime";
import { buildResearchReport } from "@/lib/engine/research";
import * as P from "@/lib/cmc/parse";
import listings from "@/lib/snapshot/listings.json";
import { asset } from "./fixtures";

describe("stats", () => {
  it("percentile rank and median", () => {
    expect(percentileRank([1, 2, 3, 4, 5], 1)).toBe(0);
    expect(percentileRank([1, 2, 3, 4, 5], 5)).toBe(100);
    expect(percentileRank([1, 2, 3, 4, 5], 3)).toBe(50);
    expect(percentileRank([null, 1], null)).toBeNull();
    expect(median([3, 1, 2, null])).toBe(2);
  });
});

describe("attention score", () => {
  const universe = [
    asset({ id: 1, symbol: "UP", pct1h: 2, pct24h: 12, pct7d: 30, pct30d: 40, volumeChange24h: 150, volume24h: 3e8 }),
    asset({ id: 2, symbol: "FLAT", pct1h: 0, pct24h: 0.1, pct7d: 0.5, pct30d: 1, volumeChange24h: 0 }),
    asset({ id: 3, symbol: "DOWN", pct1h: -2, pct24h: -10, pct7d: -25, pct30d: -40, volumeChange24h: -30 }),
    asset({ id: 4, symbol: "USDT", tags: ["stablecoin", "usd-stablecoin"] }),
    asset({ id: 5, symbol: "TINY", volume24h: 5e5 }),
  ];
  it("weights sum to 1", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(Object.values(RISK_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
  it("excludes stablecoins and illiquid assets, ranks momentum + volume first", () => {
    const r = scoreAttention(universe);
    expect(r.map((x) => x.symbol)).toEqual(["UP", "FLAT", "DOWN"]);
    expect(r[0].label).toBe("Momentum with expanding volume");
    expect(r[0].score).toBeGreaterThan(80);
    expect(r[2].score).toBeLessThan(20);
    expect(eligible(universe[3]).ok).toBe(false);
    expect(eligible(universe[4]).reason).toMatch(/volume/);
  });
  it("every result has FACT and ESTIMATE reasons and a bounded confidence", () => {
    for (const x of scoreAttention(universe)) {
      expect(x.reasons.some((r) => r.kind === "fact")).toBe(true);
      expect(x.reasons.some((r) => r.kind === "estimate")).toBe(true);
      expect(x.confidence).toBeGreaterThanOrEqual(0);
      expect(x.confidence).toBeLessThanOrEqual(100);
    }
  });
  it("stale data lowers confidence via freshness", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(freshnessFactor("2026-12-02T11:58:00Z", now)).toBe(1);
    expect(freshnessFactor("2026-12-02T10:00:00Z", now)).toBe(0.5);
    expect(freshnessFactor("2026-11-20T10:00:00Z", now)).toBe(0.2);
    expect(freshnessFactor(null, now)).toBe(0.2);
  });
  it("is deterministic on the real snapshot", () => {
    const a = P.parseAssets(listings);
    const now = Date.parse("2026-12-02T12:30:00Z");
    const r1 = scoreAttention(a, { nowMs: now }); const r2 = scoreAttention(a, { nowMs: now });
    expect(r1).toEqual(r2);
    expect(r1.length).toBeGreaterThan(100);
    expect(r1.every((x, i) => i === 0 || r1[i - 1].score >= x.score)).toBe(true);
  });
});

describe("risk intelligence", () => {
  it("flags extreme moves and volume spikes", () => {
    const r = assessRisk(asset({ id: 1, symbol: "PUMP", pct1h: 6, pct24h: 35, pct7d: 60, volumeChange24h: 400, marketCap: 5e7, volume24h: 9e7 }));
    const codes = r.flags.map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(["EXTREME_24H", "FAST_1H", "VOLUME_SPIKE", "TURNOVER_GT_MCAP"]));
    expect(r.level).toMatch(/Elevated|High/);
  });
  it("only checks USD stablecoins for depeg; 'stablecoin-protocol' tokens are not stablecoins", () => {
    expect(assessRisk(asset({ id: 2, symbol: "XPL", price: 0.05, tags: ["stablecoin-protocol"] })).flags.some((f) => f.code === "DEPEG")).toBe(false);
    expect(assessRisk(asset({ id: 3, symbol: "EURC", price: 1.08, tags: ["stablecoin", "eur-stablecoin"] })).flags.some((f) => f.code === "DEPEG")).toBe(false);
    const dep = assessRisk(asset({ id: 4, symbol: "USDX", price: 0.97, tags: ["stablecoin", "usd-stablecoin"] }));
    expect(dep.flags[0].code).toBe("DEPEG");
    expect(dep.level).toBe("High");
    expect(assessRisk(asset({ id: 5, symbol: "USDT", price: 0.9995, tags: ["stablecoin", "usd-stablecoin"] })).level).toBe("Low");
  });
  it("calm large cap is low risk", () => {
    expect(assessRisk(asset({ id: 6, symbol: "CALM", pct1h: 0.1, pct24h: 0.5, pct7d: 1, marketCap: 5e11, volume24h: 2e10 })).level).toBe("Low");
  });
});

describe("compare, alerts, regime, research", () => {
  const a = asset({ id: 1, symbol: "AAA", pct24h: 5, pct7d: -2, volume24h: 9e9 });
  const b = asset({ id: 2, symbol: "BBB", pct24h: 1, pct7d: 10, volume24h: 1e9 });
  it("comparison picks leaders and writes conclusions", () => {
    const res = compareAssets([a, b], new Map(), new Map([[1, assessRisk(a)], [2, assessRisk(b)]]));
    expect(res.rows.find((r) => r.key === "pct7d")!.leader).toBe("BBB");
    expect(res.rows.find((r) => r.key === "pct24h")!.leader).toBe("AAA");
    expect(res.conclusions.join(" ")).toMatch(/BBB has the strongest 7-day performance/);
  });
  it("alerts validate and evaluate", () => {
    expect(validateRule({ symbol: "BTC", metric: "pct24h", op: ">", value: 1 })).toBeNull();
    expect(validateRule({ symbol: "BTC;DROP", metric: "pct24h", op: ">", value: 1 })).toMatch(/symbol/);
    expect(validateRule({ symbol: "BTC", metric: "nope" as any, op: ">", value: 1 })).toMatch(/metric/);
    const t = evaluateAlerts([{ id: "x", symbol: "*", metric: "pct24h", op: "abs>", value: 3 }, { id: "y", symbol: "BBB", metric: "pct7d", op: "<", value: 0 }], [a, b], { attention: new Map(), risk: new Map() }, "2026-12-02T00:00:00Z");
    expect(t.map((x) => `${x.ruleId}:${x.symbol}`)).toEqual(["x:AAA"]);
  });
  it("regime reads extreme fear as risk-off", () => {
    const r = marketRegime(null, { value: 11, classification: "Extreme fear", updated: "" }, null, { name: "CMC100", value: 100, change24h: -1, lastUpdate: null, constituents: [] });
    expect(r.tone).toBe("risk-off");
    expect(r.facts[0].endpoint).toBe("/v3/fear-and-greed/latest");
  });
  it("research report separates fact / estimate / opinion and never recommends trades", () => {
    const rep = buildResearchReport({
      asset: { data: a, source: "live-keyless", endpoint: "/v3/cryptocurrency/listings/latest", fetchedAt: "2026-12-02T12:00:00Z", cmcTimestamp: null },
      attention: null, risk: assessRisk(a), regime: marketRegime(null, null, null, null), regimeSource: [], rankInUniverse: null, steps: [],
    });
    expect(rep.facts.length).toBeGreaterThan(5);
    expect(rep.facts.every((f) => f.endpoint && f.fetchedAt)).toBe(true);
    expect(rep.estimates.length).toBeGreaterThan(1);
    expect(rep.opinion.label).toMatch(/not advice/);
    const text = rep.opinion.text.join(" ").toLowerCase();
    expect(text).not.toMatch(/\byou should (buy|sell)\b|\bstrong buy\b|\btarget price\b/);
    expect(text).toMatch(/not a prediction or a recommendation/);
    expect(rep.dataQuality).toMatch(/Live CoinMarketCap data/);
  });
});
