"use client";
import { useEffect, useState } from "react";
import type { MarketBundle } from "@/lib/data";
import type { CallRecord } from "@/lib/types";
import { WEIGHTS } from "@/lib/engine/opportunity";
import { RISK_WEIGHTS } from "@/lib/engine/risk";
import { SourceBadge, timeUtc } from "../ui";

export default function Method({ d }: { d: MarketBundle }) {
  const [usage, setUsage] = useState<{ mode: string; creditsSpentThisInstance: number; calls: CallRecord[]; endpoints: any[] } | null>(null);
  const [health, setHealth] = useState<any>(null);
  useEffect(() => { fetch("/api/usage").then((r) => r.json()).then(setUsage).catch(() => {}); fetch("/api/health").then((r) => r.json()).then(setHealth).catch(() => {}); }, []);
  const sets = [d.assets, d.global, d.fearGreed, d.fearGreedHist, d.altSeason, d.cmc20, d.cmc100, d.cmc100Hist, d.trending];

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card" data-testid="mode-card">
        <h3>Data mode</h3>
        <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
          {d.mode === "key" && <>Authenticated CMC Pro API (<code>X-CMC_PRO_API_KEY</code> from the server environment; never sent to the browser).</>}
          {d.mode === "keyless" && <>No API key configured: GIO calls the official <b>CMC Keyless Public API</b> (<code>https://pro-api.coinmarketcap.com/public-api</code>), which returns real data with an IP-based rate pool. Add <code>CMC_API_KEY</code> for higher limits and Startup-tier endpoints.</>}
          {d.mode === "offline" && <>Keyless mode disabled and no key: only the recorded snapshot is shown.</>}
          {health && <div className="dim" style={{ fontSize: 12 }}>key configured: {String(health.cmcKeyConfigured)} · keyless: {String(health.keylessEnabled)} · optional LLM: {String(health.llmEnabled)}</div>}
        </div>
      </div>
      <div className="card">
        <h3>Datasets on this page</h3>
        <div className="scroll"><table data-testid="dataset-table"><thead><tr><th>Endpoint</th><th>Source</th><th>Fetched (GIO)</th><th>CMC status.timestamp</th><th>Note</th></tr></thead>
          <tbody>{sets.map((s, i) => <tr key={i}><td><code>{s.endpoint}</code></td><td><SourceBadge source={s.source} /></td><td>{timeUtc(s.fetchedAt)}</td><td>{timeUtc(s.cmcTimestamp)}</td><td className="dim" style={{ whiteSpace: "normal", fontSize: 12 }}>{s.note ?? ""}</td></tr>)}</tbody></table></div>
        {d.errors.length > 0 && <div className="banner" style={{ marginTop: 10 }}>Errors this refresh: {d.errors.map((e) => `${e.endpoint} → ${e.kind}`).join("; ")}</div>}
      </div>
      <div className="card" data-testid="call-log">
        <h3>Live API call log (this server instance)<span className="sub">credits used: {usage?.creditsSpentThisInstance ?? "…"}</span></h3>
        <div className="scroll"><table><thead><tr><th>Time (UTC)</th><th>Endpoint</th><th>Mode</th><th className="r">HTTP</th><th>CMC code</th><th className="r">Credits</th><th className="r">ms</th></tr></thead>
          <tbody>{(usage?.calls ?? []).slice(0, 25).map((c, i) => <tr key={i}><td>{timeUtc(c.at)}</td><td><code>{c.endpoint}</code></td><td>{c.mode}</td><td className="r">{c.httpStatus ?? "—"}</td><td>{c.errorCode ?? "—"}{c.errorMessage ? ` ${c.errorMessage.slice(0, 60)}` : ""}</td><td className="r">{c.creditCount ?? "—"}</td><td className="r">{c.elapsedMs}</td></tr>)}</tbody></table></div>
        {usage && usage.calls.length === 0 && <div className="muted" style={{ fontSize: 12.5 }}>No upstream call on this instance yet: data came from the CDN or server cache.</div>}
        <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>Raw request/response proof files: <code>submission/api-proof/</code> in the repository.</div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h3>Attention score methodology</h3>
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>
            {Object.entries(WEIGHTS).map(([k, v]) => <div key={k}>• <b>{k}</b> {v * 100}%</div>)}
            <p className="muted">Each component is a percentile rank (0–100) inside the eligible universe, so scores adapt to the market instead of using fixed thresholds. Confidence = 30% completeness + 30% signal agreement + 25% liquidity + 15% freshness.</p>
          </div>
        </div>
        <div className="card">
          <h3>Risk score methodology</h3>
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>
            {Object.entries(RISK_WEIGHTS).map(([k, v]) => <div key={k}>• <b>{k}</b> {v * 100}%</div>)}
            <p className="muted">Independent flags: extreme 24h move (≥15%), fast 1h move (≥4%), volume spike (&gt;+200%), volume &gt; market cap, thin trading, dilution (FDV ≥ 2× cap), 30d drawdown ≤ −30%, USD-stablecoin depeg (stablecoin depeg (&gt;0.5%)gt;0.5% from $1).</p>
          </div>
        </div>
      </div>
      <div className="card">
        <h3>Endpoints used and plan tiers</h3>
        <div className="scroll"><table><thead><tr><th>Endpoint</th><th>Tier</th><th>Keyless</th><th className="r">Cache TTL</th><th>Used for</th></tr></thead>
          <tbody>{(usage?.endpoints ?? []).map((e: any) => <tr key={e.id}><td><code>{e.path}</code></td><td>{e.tier}</td><td>{e.keyless ? "yes" : "no"}</td><td className="r">{e.ttlSec}s</td><td style={{ whiteSpace: "normal", fontSize: 12 }}>{e.purpose}</td></tr>)}</tbody></table></div>
      </div>
      <div className="card">
        <h3>Agent tool API</h3>
        <div className="muted" style={{ fontSize: 13 }}>Any LLM agent can use GIO as a tool: <code>GET /api/agent</code> returns an OpenAI function-calling manifest; <code>POST /api/agent</code> runs <code>market_brief</code>, <code>research_asset</code>, <code>compare_assets</code> or <code>evaluate_alerts</code>.</div>
        <div className="code" style={{ marginTop: 8 }}>{`curl -X POST /api/agent -H 'Content-Type: application/json' \\\n  -d '{"tool":"research_asset","arguments":{"query":"ETH"}}'`}</div>
      </div>
    </div>
  );
}
