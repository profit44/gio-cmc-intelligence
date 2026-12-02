/**
 * Records real CoinMarketCap request/response pairs as submission evidence.
 *
 *   npm run proof              # uses CMC_API_KEY from the environment or .env.local; keyless if none
 *   npm run proof -- --keyless # force the Keyless Public API
 *
 * Output: submission/api-proof/<mode>-<UTC timestamp>/  (one JSON per endpoint + SUMMARY.md)
 * The API key is replaced with "<redacted>" everywhere before anything is written.
 */
import fs from "node:fs";
import path from "node:path";
import { ENDPOINTS, type EndpointId } from "../lib/cmc/endpoints";
import { KEYLESS_BASE, PRO_BASE } from "../lib/cmc/client";

function loadEnvLocal() {
  for (const f of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
loadEnvLocal();

const forceKeyless = process.argv.includes("--keyless");
const KEY = forceKeyless ? "" : (process.env.CMC_API_KEY || process.env.CMC_PRO_API_KEY || "").trim();
const mode = KEY ? "key" : "keyless";
const PARAMS: Partial<Record<EndpointId, Record<string, string>>> = {
  listings: { start: "1", limit: "10", convert: "USD" },
  quotes: { id: "1,1027,5426", convert: "USD" },
  global: { convert: "USD" },
  fearGreedHist: { limit: "10" },
  cmc100Hist: { count: "10", interval: "daily" },
  trending: { limit: "10", time_period: "24h", convert: "USD" },
  gainersLosers: { limit: "10", time_period: "24h", convert: "USD" },
};
const redact = (s: string) => (KEY ? s.split(KEY).join("<redacted>") : s);
const truncate = (v: any, depth = 0): any => {
  if (Array.isArray(v)) return v.length > 5 && depth < 3 ? [...v.slice(0, 5).map((x) => truncate(x, depth + 1)), `… ${v.length - 5} more items truncated for readability`] : v.map((x) => truncate(x, depth + 1));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, truncate(x, depth + 1)]));
  return v;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
  const dir = path.join("submission", "api-proof", `${mode}-${stamp}`);
  fs.mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  let i = 0;
  for (const [id, ep] of Object.entries(ENDPOINTS) as [EndpointId, (typeof ENDPOINTS)[EndpointId]][]) {
    if (mode === "keyless" && !ep.keyless) { rows.push(`| ${ep.path} | skipped (needs ${ep.tier} key) | | | |`); continue; }
    i++;
    const qs = new URLSearchParams(PARAMS[id] ?? {}).toString();
    const url = `${KEY ? PRO_BASE : KEYLESS_BASE}${ep.path}${qs ? `?${qs}` : ""}`;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (KEY) headers["X-CMC_PRO_API_KEY"] = KEY;
    let res: Response | null = null; let body: any = null; let text = "";
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch(url, { headers });
      text = await res.text();
      try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 500) }; }
      if (res.status !== 429) break;
      console.log(`  429 on ${ep.path}, backing off ${(attempt + 1) * 15}s`);
      await sleep((attempt + 1) * 15_000);
    }
    const keepHeaders = ["date", "content-type", "x-server-traceid", "x-cache"];
    const record = {
      capturedAt: new Date().toISOString(),
      mode,
      request: { method: "GET", url, headers: { ...headers, ...(KEY ? { "X-CMC_PRO_API_KEY": "<redacted>" } : {}) } },
      response: { httpStatus: res!.status, headers: Object.fromEntries(keepHeaders.map((h) => [h, res!.headers.get(h)])), status: body?.status ?? null, body: truncate(body) },
    };
    const file = `${String(i).padStart(2, "0")}_${id}.json`;
    fs.writeFileSync(path.join(dir, file), redact(JSON.stringify(record, null, 2)));
    const st = body?.status ?? {};
    rows.push(`| ${ep.path} | ${res!.status} | ${st.error_code ?? ""} ${String(st.error_message ?? "").slice(0, 60)} | ${st.credit_count ?? ""} | ${file} |`);
    console.log(`${res!.status} ${ep.path} credits=${st.credit_count ?? "?"}`);
    await sleep(mode === "keyless" ? 4000 : 1200);
  }
  const md = `# CMC API proof (${mode})\n\nCaptured ${new Date().toISOString()} by \`scripts/capture-api-proof.ts\`. Base URL: \`${KEY ? PRO_BASE : KEYLESS_BASE}\`. ${KEY ? "The API key is redacted." : "No API key was used (CMC Keyless Public API)."}\nLong arrays are truncated to 5 items; status objects are untouched.\n\n| Endpoint | HTTP | CMC error_code / message | credit_count | File |\n|---|---|---|---|---|\n${rows.join("\n")}\n`;
  fs.writeFileSync(path.join(dir, "SUMMARY.md"), redact(md));
  // Safety net: fail loudly if the key somehow ended up in any written file.
  if (KEY) for (const f of fs.readdirSync(dir)) if (fs.readFileSync(path.join(dir, f), "utf8").includes(KEY)) throw new Error(`Key found in ${f}; aborting`);
  console.log(`\nWrote ${dir}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
