import { describe, expect, it } from "vitest";
import * as P from "@/lib/cmc/parse";
import listings from "@/lib/snapshot/listings.json";
import global from "@/lib/snapshot/global.json";
import fgHist from "@/lib/snapshot/fearGreedHist.json";
import cmc20 from "@/lib/snapshot/cmc20.json";
import cmc100Hist from "@/lib/snapshot/cmc100Hist.json";
import alt from "@/lib/snapshot/altSeason.json";

describe("parsing real CMC responses (recorded 2026-12-02)", () => {
  it("parses v3 listings where quote is an array", () => {
    const a = P.parseAssets(listings);
    expect(a.length).toBe(200);
    const btc = a.find((x) => x.symbol === "BTC")!;
    expect(btc.id).toBe(1);
    expect(btc.rank).toBe(1);
    expect(btc.price).toBeGreaterThan(1000);
    expect(btc.marketCap).toBeGreaterThan(1e11);
    expect(btc.volumeChange24h).not.toBeNull();
    expect(btc.pct90d).not.toBeNull();
  });
  it("parses v1-style map quotes (trending / gainers-losers)", () => {
    const a = P.parseAsset({ id: 5, symbol: "X", name: "X", cmc_rank: 9, quote: { USD: { price: 2, percent_change_24h: 5, volume_24h: 10, market_cap: 100, last_updated: "2026-12-02T00:00:00Z" } } })!;
    expect(a.price).toBe(2);
    expect(a.pct24h).toBe(5);
    expect(a.rank).toBe(9);
  });
  it("drops malformed rows and tolerates nulls / strings", () => {
    expect(P.parseAsset(null)).toBeNull();
    expect(P.parseAsset({ symbol: "NOID" })).toBeNull();
    const a = P.parseAsset({ id: "7", symbol: "S", quote: [{ symbol: "USD", price: "1.5", market_cap: null }] })!;
    expect(a.id).toBe(7);
    expect(a.price).toBe(1.5);
    expect(a.marketCap).toBeNull();
    expect(P.parseAssets({ data: "garbage" })).toEqual([]);
  });
  it("parses global metrics", () => {
    const g = P.parseGlobal(global);
    expect(g.totalMarketCap).toBeGreaterThan(1e12);
    expect(g.btcDominance).toBeGreaterThan(30);
    expect(g.lastUpdated).toBeTruthy();
  });
  it("converts unix-second F&G timestamps to ISO and sorts ascending", () => {
    const h = P.parseFearGreedHistory(fgHist);
    expect(h.length).toBe(30);
    expect(h[0].time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(h[0].time < h[h.length - 1].time).toBe(true);
    expect(P.toIso("1796083200")).toBe("2026-12-01T00:00:00.000Z");
  });
  it("parses CMC20 latest, CMC100 history and Altcoin Season", () => {
    const i = P.parseIndexLatest(cmc20, "CMC20")!;
    expect(i.value).toBeGreaterThan(0);
    expect(i.constituents.length).toBeGreaterThan(5);
    expect(P.parseIndexHistory(cmc100Hist).length).toBe(10);
    expect(P.parseAltSeason(alt)!.index).toBeGreaterThanOrEqual(0);
  });
});
