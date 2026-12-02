/** Where a dataset came from. Shown on every panel so judges and users never confuse live and recorded data. */
export type DataSource =
  | "live-key" // authenticated Pro API call with CMC_API_KEY
  | "live-keyless" // CMC Keyless Public API (/public-api), real data, no key
  | "cache" // fresh server cache of a live call (within TTL)
  | "stale-cache" // older cached live response used because the API failed
  | "snapshot" // real CMC response recorded on 2026-12-02, bundled in the repo
  | "derived" // computed by GIO from other CMC data (e.g. derived trending)
  | "unavailable";

export interface Asset {
  id: number;
  name: string;
  symbol: string;
  slug: string;
  rank: number | null;
  tags: string[];
  price: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  volumeChange24h: number | null;
  pct1h: number | null;
  pct24h: number | null;
  pct7d: number | null;
  pct30d: number | null;
  pct90d: number | null;
  dominance: number | null;
  circulatingSupply: number | null;
  maxSupply: number | null;
  numMarketPairs: number | null;
  dateAdded: string | null;
  lastUpdated: string | null;
}

export interface GlobalMetrics {
  totalMarketCap: number | null;
  totalVolume24h: number | null;
  totalMarketCapChange24h: number | null;
  totalVolumeChange24h: number | null;
  btcDominance: number | null;
  ethDominance: number | null;
  btcDominanceChange24h: number | null;
  stablecoinMarketCap: number | null;
  defiMarketCap: number | null;
  derivativesVolume24h: number | null;
  activeCryptocurrencies: number | null;
  activeExchanges: number | null;
  lastUpdated: string | null;
}

export interface FearGreed { value: number; classification: string; updated: string }
export interface FearGreedPoint { time: string; value: number; classification: string }
export interface AltSeason { index: number; altcoinMarketCap: number | null; snapshotTime: string; yearlyHigh?: number; yearlyLow?: number }
export interface IndexLatest { name: "CMC20" | "CMC100"; value: number; change24h: number | null; lastUpdate: string | null; constituents: { id: number; symbol: string; name: string; weight: number }[] }
export interface IndexPoint { time: string; value: number }

export interface CallRecord {
  endpoint: string;
  url: string; // never contains the key
  mode: "key" | "keyless";
  httpStatus: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  creditCount: number | null;
  elapsedMs: number;
  at: string;
  cmcTimestamp: string | null;
}

export interface Sourced<T> {
  data: T;
  source: DataSource;
  endpoint: string;
  fetchedAt: string; // when GIO got the data (or snapshot record time)
  cmcTimestamp: string | null; // status.timestamp from CMC
  note?: string;
}
