import "server-only";
import { cachedCall, CmcError, configFromEnv, modeOf, type CmcConfig } from "./cmc/client";
import { ENDPOINTS, type EndpointId } from "./cmc/endpoints";
import * as P from "./cmc/parse";
import type { AltSeason, Asset, DataSource, FearGreed, FearGreedPoint, GlobalMetrics, IndexLatest, IndexPoint, Sourced } from "./types";
import { scoreAttention, type AttentionResult } from "./engine/opportunity";
import { assessRisk, type RiskResult } from "./engine/risk";
import { marketRegime, type Regime } from "./engine/regime";
import { eligible } from "./engine/universe";
import snapMeta from "./snapshot/meta.json";
import snapListings from "./snapshot/listings.json";
import snapGlobal from "./snapshot/global.json";
import snapFg from "./snapshot/fearGreed.json";
import snapFgHist from "./snapshot/fearGreedHist.json";
import snapAlt from "./snapshot/altSeason.json";
import snapCmc20 from "./snapshot/cmc20.json";
import snapCmc100 from "./snapshot/cmc100.json";
import snapCmc100Hist from "./snapshot/cmc100Hist.json";

export interface TrendingItem { id: number; symbol: string; name: string; rank: number | null; pct24h: number | null; volumeChange24h: number | null; price: number | null }
export interface DataError { endpoint: string; kind: string; message: string }
export interface MarketBundle {
  app: "GIO CMC Intelligence";
  mode: "key" | "keyless" | "offline";
  generatedAt: string;
  overall: "live" | "partial" | "snapshot";
  snapshotRecordedAt: string;
  assets: Sourced<Asset[]>;
  global: Sourced<GlobalMetrics | null>;
  fearGreed: Sourced<FearGreed | null>;
  fearGreedHist: Sourced<FearGreedPoint[]>;
  altSeason: Sourced<AltSeason | null>;
  cmc20: Sourced<IndexLatest | null>;
  cmc100: Sourced<IndexLatest | null>;
  cmc100Hist: Sourced<IndexPoint[]>;
  trending: Sourced<TrendingItem[]>;
  attention: AttentionResult[];
  risk: RiskResult[];
  regime: Regime;
  excludedCount: number;
  errors: DataError[];
}

const LIVE: DataSource[] = ["live-key", "live-keyless", "cache"];

async function dataset<T>(cfg: CmcConfig, id: EndpointId, params: Record<string, string | number | undefined>, parse: (j: any) => T, snapshot: any, errors: DataError[]): Promise<Sourced<T>> {
  const endpoint = ENDPOINTS[id].path;
  try {
    const r = await cachedCall(cfg, id, params);
    if (r.error) errors.push({ endpoint, kind: r.error.kind, message: r.error.message });
    return { data: parse(r.json), source: r.source, endpoint, fetchedAt: r.fetchedAt, cmcTimestamp: r.cmcTimestamp, note: r.error ? `Live call failed (${r.error.kind}); showing cached live data` : undefined };
  } catch (e) {
    const ce = e instanceof CmcError ? e : new CmcError("network", String(e));
    errors.push({ endpoint, kind: ce.kind, message: ce.message });
    return { data: parse(snapshot), source: "snapshot", endpoint, fetchedAt: snapMeta.recordedAt, cmcTimestamp: snapshot?.status?.timestamp ?? null, note: `Live call failed (${ce.kind}: ${ce.message}). Showing a real CMC response recorded ${snapMeta.recordedAt}.` };
  }
}

function derivedTrending(assets: Asset[]): TrendingItem[] {
  return assets.filter((a) => eligible(a).ok && a.volumeChange24h !== null)
    .sort((a, b) => (b.volumeChange24h ?? 0) - (a.volumeChange24h ?? 0)).slice(0, 10)
    .map((a) => ({ id: a.id, symbol: a.symbol, name: a.name, rank: a.rank, pct24h: a.pct24h, volumeChange24h: a.volumeChange24h, price: a.price }));
}

/** Run tasks with a small concurrency limit: the keyless pool is IP rate-limited, so we do not burst. */
async function limited<T>(tasks: (() => Promise<T>)[], n: number): Promise<T[]> {
  const out: T[] = new Array(tasks.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) { const k = i++; out[k] = await tasks[k](); } }));
  return out;
}

let memo: { at: number; key: string; bundle: MarketBundle } | null = null;

export async function getMarketBundle(cfg: CmcConfig = configFromEnv(), opts: { fresh?: boolean } = {}): Promise<MarketBundle> {
  const mode = modeOf(cfg);
  if (!opts.fresh && memo && memo.key === mode && Date.now() - memo.at < 20_000) return memo.bundle;
  const errors: DataError[] = [];
  const [assets, global, fearGreed, fearGreedHist, altSeason, cmc20, cmc100, cmc100Hist] = await limited<any>([
    () => dataset(cfg, "listings", { start: 1, limit: 200, convert: "USD" }, P.parseAssets, snapListings, errors),
    () => dataset(cfg, "global", { convert: "USD" }, P.parseGlobal, snapGlobal, errors),
    () => dataset(cfg, "fearGreed", {}, P.parseFearGreed, snapFg, errors),
    () => dataset(cfg, "fearGreedHist", { limit: 30 }, P.parseFearGreedHistory, snapFgHist, errors),
    () => dataset(cfg, "altSeason", {}, P.parseAltSeason, snapAlt, errors),
    () => dataset(cfg, "cmc20", {}, (j) => P.parseIndexLatest(j, "CMC20"), snapCmc20, errors),
    () => dataset(cfg, "cmc100", {}, (j) => P.parseIndexLatest(j, "CMC100"), snapCmc100, errors),
    () => dataset(cfg, "cmc100Hist", { count: 10, interval: "daily" }, P.parseIndexHistory, snapCmc100Hist, errors),
  ], mode === "key" ? 4 : 2);

  let trending: Sourced<TrendingItem[]> = { data: derivedTrending(assets.data), source: "derived", endpoint: ENDPOINTS.listings.path, fetchedAt: assets.fetchedAt, cmcTimestamp: assets.cmcTimestamp, note: "Derived by GIO: largest 24h volume expansion among eligible top-200 assets. /v1/cryptocurrency/trending/latest needs a Startup-tier key." };
  if (mode === "key" && cfg.startupEndpoints !== "off") {
    try {
      const r = await cachedCall(cfg, "trending", { limit: 10, time_period: "24h", convert: "USD" });
      const list = P.parseAssets(r.json).slice(0, 10).map((a) => ({ id: a.id, symbol: a.symbol, name: a.name, rank: a.rank, pct24h: a.pct24h, volumeChange24h: a.volumeChange24h, price: a.price }));
      if (list.length) trending = { data: list, source: r.source, endpoint: ENDPOINTS.trending.path, fetchedAt: r.fetchedAt, cmcTimestamp: r.cmcTimestamp, note: "CMC most-searched assets (24h)." };
    } catch (e) {
      const ce = e as CmcError;
      errors.push({ endpoint: ENDPOINTS.trending.path, kind: ce.kind, message: ce.message });
      trending.note += ` Trending endpoint returned ${ce.kind}; using derived list.`;
    }
  }

  const bench = cmc100.data?.change24h ?? null;
  const attention = scoreAttention(assets.data, { benchmark24h: bench });
  const risk = assets.data.map(assessRisk);
  const sources = [assets, global, fearGreed, altSeason, cmc20, cmc100].map((d: Sourced<unknown>) => d.source);
  const liveCount = sources.filter((s) => LIVE.includes(s) || s === "stale-cache").length;
  const bundle: MarketBundle = {
    app: "GIO CMC Intelligence", mode, generatedAt: new Date().toISOString(),
    overall: liveCount === sources.length ? "live" : liveCount === 0 ? "snapshot" : "partial",
    snapshotRecordedAt: snapMeta.recordedAt,
    assets, global, fearGreed, fearGreedHist, altSeason, cmc20, cmc100, cmc100Hist, trending,
    attention, risk, regime: marketRegime(global.data, fearGreed.data, altSeason.data, cmc100.data),
    excludedCount: assets.data.length - attention.length,
    errors,
  };
  memo = { at: Date.now(), key: mode, bundle };
  return bundle;
}

/** Quote lookup for assets outside the top-200 universe. Symbols collide on CMC (e.g. many "SOL" tokens), so we pick the best-ranked active match. */
export async function lookupAsset(query: string, cfg: CmcConfig = configFromEnv()): Promise<Sourced<Asset | null>> {
  const q = query.trim();
  const param = /^\d+$/.test(q) ? { id: q } : { symbol: q.toUpperCase(), convert: "USD" };
  const r = await cachedCall(cfg, "quotes", param);
  const list = P.parseAssets(r.json).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
  return { data: list[0] ?? null, source: r.source, endpoint: ENDPOINTS.quotes.path, fetchedAt: r.fetchedAt, cmcTimestamp: r.cmcTimestamp, note: list.length > 1 ? `${list.length} CMC assets share this symbol; using the best-ranked (${list[0]?.name}, CMC ID ${list[0]?.id}).` : undefined };
}
