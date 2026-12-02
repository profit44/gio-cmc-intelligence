import { beforeEach, describe, expect, it, vi } from "vitest";
import { _resetCacheForTests, cachedCall, callLog, classify, CmcError, rawCall, type CmcConfig } from "@/lib/cmc/client";
import { errResponse, okResponse } from "./fixtures";

const KEY = "test-secret-key-0000";
const cfg = (over: Partial<CmcConfig> = {}): CmcConfig => ({ keyless: true, timeoutMs: 500, startupEndpoints: "auto", ...over });

beforeEach(() => _resetCacheForTests());

describe("CMC client", () => {
  it("keyless mode calls /public-api without a key header", async () => {
    const f = vi.fn(async (_u: string, _i?: RequestInit) => okResponse({ value: 11, value_classification: "Extreme fear", update_time: "x" }));
    const r = await rawCall(cfg({ fetchImpl: f as any }), "fearGreed");
    expect(r.json.data.value).toBe(11);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://pro-api.coinmarketcap.com/public-api/v3/fear-and-greed/latest");
    expect((init!.headers as Record<string, string>)["X-CMC_PRO_API_KEY"]).toBeUndefined();
  });
  it("key mode uses the Pro base and header, and the key never appears in URLs or the call log", async () => {
    const f = vi.fn(async () => okResponse([]));
    await rawCall(cfg({ apiKey: KEY, fetchImpl: f as any }), "listings", { limit: 5 });
    const [url, init] = f.mock.calls[0] as any;
    expect(url).toBe("https://pro-api.coinmarketcap.com/v3/cryptocurrency/listings/latest?limit=5");
    expect(init.headers["X-CMC_PRO_API_KEY"]).toBe(KEY);
    expect(JSON.stringify(callLog())).not.toContain(KEY);
    expect(callLog()[0].creditCount).toBe(1);
  });
  it("maps 401 to auth, 403 to plan, 402 to payment", async () => {
    await expect(rawCall(cfg({ apiKey: "bad", fetchImpl: (async () => errResponse(401, 1001, "This API Key is invalid.")) as any }), "listings")).rejects.toMatchObject({ kind: "auth", httpStatus: 401, errorCode: "1001" });
    await expect(rawCall(cfg({ apiKey: KEY, fetchImpl: (async () => errResponse(403, 1006, "plan")) as any }), "trending")).rejects.toMatchObject({ kind: "plan" });
    expect(classify(402, "1003")).toBe("payment");
  });
  it("refuses Startup endpoints in keyless mode without calling the network", async () => {
    const f = vi.fn();
    await expect(rawCall(cfg({ fetchImpl: f as any }), "trending")).rejects.toMatchObject({ kind: "plan" });
    expect(f).not.toHaveBeenCalled();
  });
  it("retries a keyless 429 (error 1022) once, then succeeds", async () => {
    const f = vi.fn().mockResolvedValueOnce(errResponse(429, "1022", "You've reached the limit for anonymous access.")).mockResolvedValueOnce(okResponse({ altcoin_index: 50, snapshot_time: "x" }));
    const r = await rawCall(cfg({ fetchImpl: f as any }), "altSeason");
    expect(r.json.data.altcoin_index).toBe(50);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("does not retry 429 in key mode and reports rate-limit", async () => {
    const f = vi.fn(async () => errResponse(429, 1008, "minute limit"));
    await expect(rawCall(cfg({ apiKey: KEY, fetchImpl: f as any }), "global")).rejects.toMatchObject({ kind: "rate-limit" });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("times out slow responses", async () => {
    const slow = (_u: string, init: RequestInit) => new Promise<Response>((_res, rej) => { init.signal!.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); }); });
    await expect(rawCall(cfg({ apiKey: KEY, timeoutMs: 50, fetchImpl: slow as any }), "global")).rejects.toMatchObject({ kind: "timeout" });
  });
  it("network errors and invalid JSON are typed", async () => {
    await expect(rawCall(cfg({ apiKey: KEY, fetchImpl: (async () => { throw new TypeError("fetch failed"); }) as any }), "global")).rejects.toMatchObject({ kind: "network" });
    await expect(rawCall(cfg({ apiKey: KEY, fetchImpl: (async () => new Response("<html>", { status: 200 })) as any }), "global")).rejects.toMatchObject({ kind: "parse" });
  });
  it("offline mode (no key, keyless off) is not-configured", async () => {
    await expect(rawCall(cfg({ keyless: false }), "global")).rejects.toBeInstanceOf(CmcError);
  });
});

describe("server cache", () => {
  it("serves repeat calls from cache within TTL (no extra credits)", async () => {
    const f = vi.fn(async () => okResponse({ value: 1, value_classification: "x", update_time: "y" }));
    const c = cfg({ fetchImpl: f as any });
    let t = 1_000_000;
    const a = await cachedCall(c, "fearGreed", {}, () => t);
    t += 60_000;
    const b = await cachedCall(c, "fearGreed", {}, () => t);
    expect(a.source).toBe("live-keyless");
    expect(b.source).toBe("cache");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("falls back to stale cache when the API fails after TTL", async () => {
    const f = vi.fn().mockResolvedValueOnce(okResponse({ value: 1, value_classification: "x", update_time: "y" })).mockResolvedValue(errResponse(500, 500, "boom"));
    const c = cfg({ apiKey: KEY, fetchImpl: f as any });
    let t = 1_000_000;
    await cachedCall(c, "fearGreed", {}, () => t);
    t += 700_000; // > 600s TTL
    const r = await cachedCall(c, "fearGreed", {}, () => t);
    expect(r.source).toBe("stale-cache");
    expect(r.error?.kind).toBe("server");
  });
  it("coalesces concurrent identical requests", async () => {
    const f = vi.fn(async () => { await new Promise((r) => setTimeout(r, 20)); return okResponse([]); });
    const c = cfg({ apiKey: KEY, fetchImpl: f as any });
    await Promise.all([cachedCall(c, "listings", { limit: 1 }), cachedCall(c, "listings", { limit: 1 }), cachedCall(c, "listings", { limit: 1 })]);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
