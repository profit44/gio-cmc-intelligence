import type { Asset } from "@/lib/types";
export function asset(p: Partial<Asset> & { id: number; symbol: string }): Asset {
  return { name: p.symbol, slug: p.symbol.toLowerCase(), rank: p.id, tags: [], price: 1, marketCap: 1e9, fdv: 1e9, volume24h: 1e8, volumeChange24h: 0, pct1h: 0, pct24h: 0, pct7d: 0, pct30d: 0, pct90d: 0, dominance: 0, circulatingSupply: 1e9, maxSupply: null, numMarketPairs: 100, dateAdded: null, lastUpdated: new Date().toISOString(), ...p };
}
export function okResponse(data: unknown, status = { timestamp: "2026-12-02T12:00:00.000Z", error_code: "0", error_message: "", elapsed: 3, credit_count: 1 }) {
  return new Response(JSON.stringify({ data, status }), { status: 200, headers: { "content-type": "application/json" } });
}
export function errResponse(http: number, code: string | number, msg: string) {
  return new Response(JSON.stringify({ status: { timestamp: "2026-12-02T12:00:00.000Z", error_code: code, error_message: msg, elapsed: 0, credit_count: 0 } }), { status: http, headers: { "content-type": "application/json" } });
}
