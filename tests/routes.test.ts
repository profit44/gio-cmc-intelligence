import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import listings from "@/lib/snapshot/listings.json";
import global from "@/lib/snapshot/global.json";
import fg from "@/lib/snapshot/fearGreed.json";
import fgh from "@/lib/snapshot/fearGreedHist.json";
import alt from "@/lib/snapshot/altSeason.json";
import cmc20 from "@/lib/snapshot/cmc20.json";
import cmc100 from "@/lib/snapshot/cmc100.json";
import cmc100h from "@/lib/snapshot/cmc100Hist.json";

const FIXTURES: [string, any][] = [
  ["/v3/cryptocurrency/listings/latest", listings], ["/v1/global-metrics/quotes/latest", global], ["/v3/fear-and-greed/latest", fg],
  ["/v3/fear-and-greed/historical", fgh], ["/v1/altcoin-season-index/latest", alt], ["/v3/index/cmc20-latest", cmc20],
  ["/v3/index/cmc100-latest", cmc100], ["/v3/index/cmc100-historical", cmc100h],
];
const mockCmc = (mode: "ok" | "down" | "401") => vi.fn(async (url: string) => {
  if (mode === "down") throw new TypeError("fetch failed");
  if (mode === "401") return new Response(JSON.stringify({ status: { error_code: 1001, error_message: "This API Key is invalid.", credit_count: 0 } }), { status: 401 });
  const hit = FIXTURES.find(([p]) => url.includes(p + "?") || url.endsWith(p));
  if (url.includes("/v3/cryptocurrency/quotes/latest")) return new Response(JSON.stringify({ data: [], status: { error_code: "0", credit_count: 1 } }), { status: 200 });
  return hit ? new Response(JSON.stringify(hit[1]), { status: 200 }) : new Response("{}", { status: 404 });
});

async function load() {
  vi.resetModules();
  return {
    market: await import("@/app/api/market/route"), research: await import("@/app/api/research/route"), compare: await import("@/app/api/compare/route"),
    alerts: await import("@/app/api/alerts/evaluate/route"), agent: await import("@/app/api/agent/route"), health: await import("@/app/api/health/route"), usage: await import("@/app/api/usage/route"),
  };
}
const req = (path: string, init?: RequestInit) => new Request(`http://localhost${path}`, init);

beforeEach(() => { delete process.env.CMC_API_KEY; process.env.CMC_KEYLESS = "on"; });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.CMC_API_KEY; });

describe("API routes with mocked CMC", () => {
  it("GET /api/market returns live-keyless data, scores and CDN cache header", async () => {
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { market } = await load();
    const res = await market.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=60");
    const b = await res.json();
    expect(b.mode).toBe("keyless");
    expect(b.overall).toBe("live");
    expect(b.assets.source).toBe("live-keyless");
    expect(b.attention.length).toBeGreaterThan(100);
    expect(b.risk.length).toBe(200);
    expect(b.trending.source).toBe("derived");
  });
  it("falls back to the labelled recorded snapshot when CMC is unreachable", async () => {
    vi.stubGlobal("fetch", mockCmc("down"));
    const { market } = await load();
    const res = await market.GET();
    const b = await res.json();
    expect(res.status).toBe(200);
    expect(b.overall).toBe("snapshot");
    expect(b.assets.source).toBe("snapshot");
    expect(b.assets.note).toMatch(/recorded/);
    expect(b.errors.length).toBeGreaterThan(0);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("an invalid key (401) degrades to snapshot instead of crashing", async () => {
    process.env.CMC_API_KEY = "invalid-key-for-test";
    vi.stubGlobal("fetch", mockCmc("401"));
    const { market, health } = await load();
    const b = await (await market.GET()).json();
    expect(b.mode).toBe("key");
    expect(b.errors[0].kind).toBe("auth");
    const h = await (await health.GET()).text();
    expect(h).toContain("\"cmcKeyConfigured\":true");
    expect(h).not.toContain("invalid-key-for-test");
    expect(JSON.stringify(b)).not.toContain("invalid-key-for-test");
  });
  it("research: report for BTC, 400 on empty, 404 on unknown", async () => {
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { research } = await load();
    const ok = await research.GET(req("/api/research?q=btc"));
    expect(ok.status).toBe(200);
    const r = await ok.json();
    expect(r.subject).toBe("Bitcoin (BTC)");
    expect(r.steps.length).toBeGreaterThanOrEqual(4);
    expect(r.facts[0].endpoint).toBe("/v3/cryptocurrency/listings/latest");
    expect((await research.GET(req("/api/research?q="))).status).toBe(400);
    expect((await research.GET(req("/api/research?q=zzzznotacoin"))).status).toBe(404);
  });
  it("compare: needs 2–4 symbols", async () => {
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { compare } = await load();
    const r = await compare.GET(req("/api/compare?symbols=BTC,ETH,SOL"));
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.symbols).toEqual(["BTC", "ETH", "SOL"]);
    expect(j.conclusions.length).toBeGreaterThan(2);
    expect((await compare.GET(req("/api/compare?symbols=BTC"))).status).toBe(400);
  });
  it("alerts: evaluates rules, rejects bad JSON and invalid rules", async () => {
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { alerts } = await load();
    const ok = await alerts.POST(req("/api/alerts/evaluate", { method: "POST", body: JSON.stringify({ rules: [{ id: "a", symbol: "BTC", metric: "price", op: ">", value: 1 }, { symbol: "x y", metric: "price", op: ">", value: 1 }] }) }));
    const j = await ok.json();
    expect(j.triggers[0].symbol).toBe("BTC");
    expect(j.rejected).toHaveLength(1);
    expect((await alerts.POST(req("/api/alerts/evaluate", { method: "POST", body: "{bad" }))).status).toBe(400);
    expect((await alerts.POST(req("/api/alerts/evaluate", { method: "POST", body: JSON.stringify({ rules: "no" }) }))).status).toBe(400);
  });
  it("agent tool API: manifest + run + unknown tool", async () => {
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { agent } = await load();
    const m = await (await agent.GET()).json();
    expect(m.tools.map((t: any) => t.function.name)).toEqual(["market_brief", "research_asset", "compare_assets", "evaluate_alerts"]);
    const run = await agent.POST(req("/api/agent", { method: "POST", body: JSON.stringify({ tool: "market_brief", arguments: {} }) }));
    const j = await run.json();
    expect(j.result.regime.label).toBeTruthy();
    expect(j.result.topAttention.length).toBe(5);
    expect((await agent.POST(req("/api/agent", { method: "POST", body: JSON.stringify({ tool: "rm -rf" }) }))).status).toBe(400);
  });
  it("usage endpoint exposes the call log without secrets", async () => {
    process.env.CMC_API_KEY = "super-secret-usage-key";
    vi.stubGlobal("fetch", mockCmc("ok"));
    const { market, usage } = await load();
    await market.GET();
    const u = await (await usage.GET()).text();
    expect(u).toContain("/v3/cryptocurrency/listings/latest");
    expect(u).not.toContain("super-secret-usage-key");
  });
});
