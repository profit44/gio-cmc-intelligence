import type { AltSeason, Asset, FearGreed, FearGreedPoint, GlobalMetrics, IndexLatest, IndexPoint } from "../types";

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => (typeof v === "string" && v.length ? v : null);

/**
 * v3 endpoints return `quote` as an ARRAY of {symbol, ...}; v1 endpoints (trending, gainers-losers)
 * return a MAP keyed by currency. Normalise both to the USD quote object.
 */
export function pickUsdQuote(quote: unknown): Record<string, unknown> | null {
  if (!quote) return null;
  if (Array.isArray(quote)) {
    const q = quote.find((x) => x && (x.symbol === "USD" || x.id === 2781)) ?? quote[0];
    return q ?? null;
  }
  if (typeof quote === "object") {
    const m = quote as Record<string, any>;
    return m.USD ?? m["2781"] ?? Object.values(m)[0] ?? null;
  }
  return null;
}

export function parseAsset(raw: any): Asset | null {
  if (!raw || typeof raw !== "object" || num(raw.id) === null || !raw.symbol) return null;
  const q = pickUsdQuote(raw.quote) ?? {};
  const tags = Array.isArray(raw.tags) ? raw.tags.map((t: any) => (typeof t === "string" ? t : t?.slug)).filter(Boolean) : [];
  return {
    id: num(raw.id)!,
    name: String(raw.name ?? raw.symbol),
    symbol: String(raw.symbol),
    slug: String(raw.slug ?? ""),
    rank: num(raw.cmc_rank),
    tags,
    price: num(q.price),
    marketCap: num(q.market_cap),
    fdv: num(q.fully_diluted_market_cap),
    volume24h: num(q.volume_24h),
    volumeChange24h: num(q.volume_change_24h),
    pct1h: num(q.percent_change_1h),
    pct24h: num(q.percent_change_24h),
    pct7d: num(q.percent_change_7d),
    pct30d: num(q.percent_change_30d),
    pct90d: num(q.percent_change_90d),
    dominance: num(q.market_cap_dominance),
    circulatingSupply: num(raw.circulating_supply),
    maxSupply: num(raw.max_supply),
    numMarketPairs: num(raw.num_market_pairs),
    dateAdded: str(raw.date_added),
    lastUpdated: str(q.last_updated) ?? str(raw.last_updated),
  };
}

export function parseAssets(json: any): Asset[] {
  const data = json?.data;
  const arr: any[] = Array.isArray(data) ? data : data && typeof data === "object" ? Object.values(data).flat() : [];
  return arr.map(parseAsset).filter((a): a is Asset => a !== null);
}

export function parseGlobal(json: any): GlobalMetrics {
  const d = json?.data ?? {};
  const q = d.quote?.USD ?? (d.quote ? Object.values(d.quote)[0] : {}) ?? {};
  return {
    totalMarketCap: num((q as any).total_market_cap),
    totalVolume24h: num((q as any).total_volume_24h),
    totalMarketCapChange24h: num((q as any).total_market_cap_yesterday_percentage_change),
    totalVolumeChange24h: num((q as any).total_volume_24h_yesterday_percentage_change),
    btcDominance: num(d.btc_dominance),
    ethDominance: num(d.eth_dominance),
    btcDominanceChange24h: num(d.btc_dominance_24h_percentage_change),
    stablecoinMarketCap: num((q as any).stablecoin_market_cap ?? d.stablecoin_market_cap),
    defiMarketCap: num((q as any).defi_market_cap ?? d.defi_market_cap),
    derivativesVolume24h: num((q as any).derivatives_volume_24h ?? d.derivatives_volume_24h),
    activeCryptocurrencies: num(d.active_cryptocurrencies),
    activeExchanges: num(d.active_exchanges),
    lastUpdated: str(d.last_updated) ?? str((q as any).last_updated),
  };
}

export function parseFearGreed(json: any): FearGreed | null {
  const d = json?.data;
  const v = num(d?.value);
  if (v === null) return null;
  return { value: v, classification: String(d.value_classification ?? ""), updated: String(d.update_time ?? "") };
}

/** Historical F&G timestamps arrive as unix-seconds strings (e.g. "1796083200"), not ISO. */
export function toIso(ts: unknown): string {
  const n = num(ts);
  if (n !== null && n > 1e9 && n < 1e11) return new Date(n * 1000).toISOString();
  if (n !== null && n >= 1e11) return new Date(n).toISOString();
  const d = new Date(String(ts));
  return Number.isNaN(d.getTime()) ? String(ts) : d.toISOString();
}

export function parseFearGreedHistory(json: any): FearGreedPoint[] {
  const arr: any[] = Array.isArray(json?.data) ? json.data : [];
  return arr
    .map((p) => ({ time: toIso(p.timestamp), value: num(p.value), classification: String(p.value_classification ?? "") }))
    .filter((p): p is FearGreedPoint => p.value !== null)
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function parseAltSeason(json: any): AltSeason | null {
  const d = json?.data;
  const idx = num(d?.altcoin_index);
  if (idx === null) return null;
  return { index: idx, altcoinMarketCap: num(d.altcoin_marketcap), snapshotTime: String(d.snapshot_time ?? ""), yearlyHigh: num(d.yearly_high) ?? undefined, yearlyLow: num(d.yearly_low) ?? undefined };
}

export function parseIndexLatest(json: any, name: "CMC20" | "CMC100"): IndexLatest | null {
  const d = json?.data;
  const v = num(d?.value);
  if (v === null) return null;
  const cons = Array.isArray(d.constituents) ? d.constituents : [];
  return {
    name,
    value: v,
    change24h: num(d.value_24h_percentage_change),
    lastUpdate: str(d.last_update),
    constituents: cons.map((c: any) => ({ id: num(c.id) ?? 0, symbol: String(c.symbol ?? ""), name: String(c.name ?? ""), weight: num(c.weight) ?? 0 })),
  };
}

export function parseIndexHistory(json: any): IndexPoint[] {
  const arr: any[] = Array.isArray(json?.data) ? json.data : [];
  return arr
    .map((p) => ({ time: toIso(p.update_time ?? p.timestamp), value: num(p.value) }))
    .filter((p): p is IndexPoint => p.value !== null)
    .sort((a, b) => a.time.localeCompare(b.time));
}
