/**
 * Registry of every CoinMarketCap endpoint GIO calls. Paths, keyless availability and plan tiers
 * were verified on 2026-12-02 against coinmarketcap.com/api/documentation, the keyless reference
 * and the pricing feature matrix. TTLs are chosen from CMC's documented update frequency so we never
 * spend credits on data that cannot have changed.
 */
export type Tier = "Keyless+Basic" | "Basic" | "Startup";

export interface EndpointDef {
  id: string;
  path: string;
  keyless: boolean;
  tier: Tier;
  ttlSec: number;
  purpose: string;
}

export const ENDPOINTS = {
  listings: { id: "listings", path: "/v3/cryptocurrency/listings/latest", keyless: true, tier: "Keyless+Basic", ttlSec: 60, purpose: "Ranked universe: price, market cap, volume, % changes (1h–90d), volume change, dominance, supply" },
  quotes: { id: "quotes", path: "/v3/cryptocurrency/quotes/latest", keyless: true, tier: "Keyless+Basic", ttlSec: 60, purpose: "Exact quotes by CMC ID for research and comparison of assets outside the scanned universe" },
  global: { id: "global", path: "/v1/global-metrics/quotes/latest", keyless: true, tier: "Keyless+Basic", ttlSec: 300, purpose: "Total market cap/volume, BTC/ETH dominance, stablecoin and DeFi context" },
  fearGreed: { id: "fearGreed", path: "/v3/fear-and-greed/latest", keyless: true, tier: "Keyless+Basic", ttlSec: 600, purpose: "CMC Fear & Greed sentiment regime" },
  fearGreedHist: { id: "fearGreedHist", path: "/v3/fear-and-greed/historical", keyless: true, tier: "Keyless+Basic", ttlSec: 3600, purpose: "30-day sentiment trend chart" },
  altSeason: { id: "altSeason", path: "/v1/altcoin-season-index/latest", keyless: true, tier: "Keyless+Basic", ttlSec: 600, purpose: "Altcoin vs Bitcoin rotation regime" },
  cmc20: { id: "cmc20", path: "/v3/index/cmc20-latest", keyless: true, tier: "Keyless+Basic", ttlSec: 300, purpose: "Large-cap benchmark used for relative strength" },
  cmc100: { id: "cmc100", path: "/v3/index/cmc100-latest", keyless: true, tier: "Keyless+Basic", ttlSec: 300, purpose: "Broad-market benchmark used for relative strength" },
  cmc100Hist: { id: "cmc100Hist", path: "/v3/index/cmc100-historical", keyless: true, tier: "Keyless+Basic", ttlSec: 3600, purpose: "Benchmark trend chart (count is limited to 1–10 per call)" },
  trending: { id: "trending", path: "/v1/cryptocurrency/trending/latest", keyless: false, tier: "Startup", ttlSec: 300, purpose: "CMC most-searched assets (Startup tier, free for hackathon participants)" },
  gainersLosers: { id: "gainersLosers", path: "/v1/cryptocurrency/trending/gainers-losers", keyless: false, tier: "Startup", ttlSec: 120, purpose: "CMC top movers (Startup tier)" },
} as const satisfies Record<string, EndpointDef>;

export type EndpointId = keyof typeof ENDPOINTS;
