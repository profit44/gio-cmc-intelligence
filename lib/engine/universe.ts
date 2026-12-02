import type { Asset } from "../types";

const EXCLUDE_TAGS = ["stablecoin", "usd-stablecoin", "fiat-stablecoin", "asset-backed-stablecoin", "wrapped-tokens", "tokenized-gold"];
export const MIN_VOLUME_USD = 1_000_000;
export const MIN_MCAP_USD = 10_000_000;

/** Exact CMC tags only: "stablecoin-protocol" tokens (e.g. XPL, FF) are NOT stablecoins. */
export const isStablecoin = (a: Asset) => a.tags.includes("stablecoin");
export const isUsdStablecoin = (a: Asset) => a.tags.includes("usd-stablecoin");
export const isExcludedFromScanner = (a: Asset) => a.tags.some((t) => EXCLUDE_TAGS.includes(t));

/** Assets eligible for opportunity ranking: not stablecoins/wrapped, enough volume and market cap to be meaningful. */
export function eligible(a: Asset): { ok: boolean; reason?: string } {
  if (isExcludedFromScanner(a)) return { ok: false, reason: "stablecoin / wrapped / pegged asset" };
  if ((a.volume24h ?? 0) < MIN_VOLUME_USD) return { ok: false, reason: `24h volume below $${MIN_VOLUME_USD / 1e6}M` };
  if ((a.marketCap ?? 0) < MIN_MCAP_USD) return { ok: false, reason: `market cap below $${MIN_MCAP_USD / 1e6}M` };
  return { ok: true };
}
