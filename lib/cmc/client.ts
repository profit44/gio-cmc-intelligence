import { ENDPOINTS, type EndpointId } from "./endpoints";
import type { CallRecord, DataSource } from "../types";

export const PRO_BASE = "https://pro-api.coinmarketcap.com";
export const KEYLESS_BASE = "https://pro-api.coinmarketcap.com/public-api";

export type CmcErrorKind = "auth" | "plan" | "payment" | "rate-limit" | "timeout" | "network" | "server" | "bad-request" | "parse" | "not-configured";

export class CmcError extends Error {
  constructor(
    public kind: CmcErrorKind,
    message: string,
    public httpStatus: number | null = null,
    public errorCode: string | null = null,
  ) {
    super(message);
    this.name = "CmcError";
  }
}

export interface CmcConfig {
  apiKey?: string;
  keyless: boolean;
  timeoutMs: number;
  startupEndpoints: "auto" | "on" | "off";
  fetchImpl?: typeof fetch;
}

export function configFromEnv(env: Record<string, string | undefined> = process.env): CmcConfig {
  const key = (env.CMC_API_KEY || env.CMC_PRO_API_KEY || "").trim();
  const su = (env.CMC_STARTUP_ENDPOINTS || "auto").toLowerCase();
  return {
    apiKey: key || undefined,
    keyless: (env.CMC_KEYLESS || "on").toLowerCase() !== "off",
    timeoutMs: Number(env.CMC_TIMEOUT_MS) > 0 ? Number(env.CMC_TIMEOUT_MS) : 8000,
    startupEndpoints: su === "on" || su === "off" ? su : "auto",
  };
}

export function modeOf(cfg: CmcConfig): "key" | "keyless" | "offline" {
  if (cfg.apiKey) return "key";
  return cfg.keyless ? "keyless" : "offline";
}

/** Map a CMC HTTP status / error_code to a typed error kind (codes from the CMC errors guide). */
export function classify(httpStatus: number, errorCode: string | null): CmcErrorKind {
  const c = Number(errorCode);
  if (httpStatus === 401 || c === 1001 || c === 1002) return "auth";
  if (httpStatus === 402 || c === 1003 || c === 1004) return "payment";
  if (httpStatus === 403 || c === 1005 || c === 1006 || c === 1007) return "plan";
  if (httpStatus === 429 || (c >= 1008 && c <= 1011) || c === 1022) return "rate-limit";
  if (httpStatus === 400) return "bad-request";
  return "server";
}

export function buildUrl(cfg: CmcConfig, path: string, params: Record<string, string | number | undefined> = {}): string {
  const base = cfg.apiKey ? PRO_BASE : KEYLESS_BASE;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
  const q = qs.toString();
  return `${base}${path}${q ? `?${q}` : ""}`;
}

// ---- call log (visible evidence of real API calls; never stores the key) ----
const CALL_LOG: CallRecord[] = [];
let creditsUsed = 0;
export function callLog(): CallRecord[] { return [...CALL_LOG].reverse(); }
export function creditsSpent(): number { return creditsUsed; }
function record(r: CallRecord) {
  CALL_LOG.push(r);
  if (CALL_LOG.length > 60) CALL_LOG.shift();
  if (r.creditCount) creditsUsed += r.creditCount;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One raw HTTP call to CMC with timeout, error mapping and (keyless only) a single 429 backoff retry. */
export async function rawCall(cfg: CmcConfig, endpointId: EndpointId, params: Record<string, string | number | undefined> = {}): Promise<{ json: any; cmcTimestamp: string | null }> {
  const mode = modeOf(cfg);
  if (mode === "offline") throw new CmcError("not-configured", "No CMC_API_KEY and keyless mode is off");
  const ep = ENDPOINTS[endpointId];
  if (mode === "keyless" && !ep.keyless) throw new CmcError("plan", `${ep.path} is not available on the Keyless API; it needs a ${ep.tier}-tier key`, 403, "1005");
  const url = buildUrl(cfg, ep.path, params);
  const f = cfg.fetchImpl || fetch;
  const attempts = mode === "keyless" ? 2 : 1;
  let last: CmcError | null = null;
  for (let i = 0; i < attempts; i++) {
    const started = Date.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
    const headers: Record<string, string> = { Accept: "application/json" };
    if (cfg.apiKey) headers["X-CMC_PRO_API_KEY"] = cfg.apiKey;
    const rec: CallRecord = { endpoint: ep.path, url, mode: cfg.apiKey ? "key" : "keyless", httpStatus: null, errorCode: null, errorMessage: null, creditCount: null, elapsedMs: 0, at: new Date().toISOString(), cmcTimestamp: null };
    try {
      const res = await f(url, { headers, signal: ctl.signal, cache: "no-store" } as RequestInit);
      rec.httpStatus = res.status;
      let json: any = null;
      try { json = await res.json(); } catch { /* handled below */ }
      const st = json?.status ?? {};
      rec.errorCode = st.error_code !== undefined && st.error_code !== null ? String(st.error_code) : null;
      rec.errorMessage = st.error_message || null;
      rec.creditCount = typeof st.credit_count === "number" ? st.credit_count : null;
      rec.cmcTimestamp = st.timestamp || null;
      rec.elapsedMs = Date.now() - started;
      record(rec);
      const codeOk = rec.errorCode === null || rec.errorCode === "0";
      if (res.ok && json && codeOk && json.data !== undefined) return { json, cmcTimestamp: rec.cmcTimestamp };
      if (res.ok && !json) throw new CmcError("parse", `Invalid JSON from ${ep.path}`, res.status);
      const kind = res.ok ? "server" : classify(res.status, rec.errorCode);
      last = new CmcError(kind, rec.errorMessage || `HTTP ${res.status} from ${ep.path}`, res.status, rec.errorCode);
      if (kind === "rate-limit" && i < attempts - 1) { await sleep(1200); continue; }
      throw last;
    } catch (e) {
      if (e instanceof CmcError) throw e;
      rec.elapsedMs = Date.now() - started;
      const aborted = (e as Error)?.name === "AbortError";
      rec.errorMessage = aborted ? `timeout after ${cfg.timeoutMs}ms` : (e as Error)?.message || "network error";
      record(rec);
      throw new CmcError(aborted ? "timeout" : "network", rec.errorMessage);
    } finally {
      clearTimeout(timer);
    }
  }
  throw last ?? new CmcError("server", "unknown");
}

// ---- server cache: TTL from the endpoint registry, stale fallback, in-flight coalescing ----
interface CacheEntry { json: any; cmcTimestamp: string | null; fetchedAt: number; mode: "key" | "keyless" }
const CACHE = new Map<string, CacheEntry>();
const INFLIGHT = new Map<string, Promise<CacheEntry>>();
export const STALE_MAX_MS = 24 * 3600 * 1000;

export function _resetCacheForTests() { CACHE.clear(); INFLIGHT.clear(); CALL_LOG.length = 0; creditsUsed = 0; }
export function cacheStats() { return { entries: CACHE.size, keys: [...CACHE.keys()] }; }

export interface CachedResult { json: any; source: DataSource; fetchedAt: string; cmcTimestamp: string | null; error?: CmcError }

export async function cachedCall(cfg: CmcConfig, endpointId: EndpointId, params: Record<string, string | number | undefined> = {}, now: () => number = Date.now): Promise<CachedResult> {
  const key = `${modeOf(cfg)}:${endpointId}:${JSON.stringify(params)}`;
  const ttl = ENDPOINTS[endpointId].ttlSec * 1000;
  const hit = CACHE.get(key);
  if (hit && now() - hit.fetchedAt < ttl) return { json: hit.json, source: "cache", fetchedAt: new Date(hit.fetchedAt).toISOString(), cmcTimestamp: hit.cmcTimestamp };
  try {
    let p = INFLIGHT.get(key);
    if (!p) {
      p = rawCall(cfg, endpointId, params).then((r) => {
        const entry: CacheEntry = { json: r.json, cmcTimestamp: r.cmcTimestamp, fetchedAt: now(), mode: cfg.apiKey ? "key" : "keyless" };
        CACHE.set(key, entry);
        return entry;
      });
      INFLIGHT.set(key, p);
      p.finally(() => INFLIGHT.delete(key)).catch(() => {});
    }
    const e = await p;
    return { json: e.json, source: e.mode === "key" ? "live-key" : "live-keyless", fetchedAt: new Date(e.fetchedAt).toISOString(), cmcTimestamp: e.cmcTimestamp };
  } catch (err) {
    const ce = err instanceof CmcError ? err : new CmcError("network", String(err));
    if (hit && now() - hit.fetchedAt < STALE_MAX_MS) {
      return { json: hit.json, source: "stale-cache", fetchedAt: new Date(hit.fetchedAt).toISOString(), cmcTimestamp: hit.cmcTimestamp, error: ce };
    }
    throw ce;
  }
}
