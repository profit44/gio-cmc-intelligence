"use client";
import { useCallback, useEffect, useState } from "react";
import type { MarketBundle } from "@/lib/data";
import { SourceBadge, ago, timeUtc } from "./ui";
import Overview from "./tabs/Overview";
import Scanner from "./tabs/Scanner";
import Risk from "./tabs/Risk";
import Agent from "./tabs/Agent";
import Alerts from "./tabs/Alerts";
import Compare from "./tabs/Compare";
import Method from "./tabs/Method";

const TABS = [
  { id: "overview", label: "Market", ic: "◈", title: "Live Market Intelligence" },
  { id: "scanner", label: "Scanner", ic: "⚡", title: "AI Opportunity Scanner" },
  { id: "risk", label: "Risk", ic: "⚠", title: "Risk Intelligence" },
  { id: "agent", label: "Agent", ic: "✦", title: "AI Research Agent" },
  { id: "alerts", label: "Alerts", ic: "🔔", title: "Smart Alerts" },
  { id: "compare", label: "Compare", ic: "⇄", title: "Comparison Engine" },
  { id: "method", label: "API & Method", ic: "▤", title: "API Evidence & Methodology" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

const REFRESH_MS = 60_000;

export default function Dashboard() {
  const [tab, setTab] = useState<TabId>("overview");
  const [data, setData] = useState<MarketBundle | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [focus, setFocus] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/market", { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setData(await r.json());
      setErr(null);
    } catch (e) {
      setErr(`Could not reach the GIO API (${(e as Error).message}). Showing the last data received.`);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const fromHash = () => { const h = window.location.hash.replace("#", "") as TabId; if (TABS.some((t) => t.id === h)) setTab(h); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    load();
    const i = setInterval(load, REFRESH_MS);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(i); clearInterval(c); window.removeEventListener("hashchange", fromHash); };
  }, [load]);

  const go = (t: TabId, sym?: string) => { setTab(t); if (sym) setFocus(sym); window.history.replaceState(null, "", `#${t}`); window.scrollTo({ top: 0 }); };
  const cur = TABS.find((t) => t.id === tab)!;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><img src="/logo.svg" alt="" /><div><b>GIO CMC</b><small>Intelligence</small></div></div>
        {TABS.map((t) => (
          <button key={t.id} className={`nav${tab === t.id ? " on" : ""}`} onClick={() => go(t.id)} data-testid={`nav-${t.id}`}><span className="ic">{t.ic}</span>{t.label}</button>
        ))}
        <div className="foot">Data: CoinMarketCap API.<br />Rule-based analysis, not financial advice.<br />#BuildwithCMC</div>
      </aside>
      <main>
        <div className="top">
          <div>
            <h1 data-testid="page-title">{cur.title}</h1>
            <p>Evidence-first crypto intelligence: every conclusion cites its CoinMarketCap endpoint and fetch time.</p>
          </div>
          <div className="status">
            {data && <SourceBadge source={data.assets.source} title={data.assets.note} />}
            {data && <span title={timeUtc(data.assets.fetchedAt)} data-testid="updated">Data {ago(data.assets.fetchedAt, now)} · auto-refresh 60s</span>}
            <button className="btn sm" onClick={load} disabled={loading} data-testid="refresh">{loading ? "Refreshing…" : "Refresh"}</button>
          </div>
        </div>
        {err && <div className="banner">{err}</div>}
        {data && data.overall !== "live" && (
          <div className="banner" data-testid="not-live-banner">
            {data.overall === "snapshot" ? "NOT LIVE — " : "PARTIALLY LIVE — "}
            {data.overall === "snapshot" ? "the CMC API could not be reached, so panels show real CMC responses recorded on " : "some CMC calls failed; affected panels fall back to cached or recorded data from "}
            {timeUtc(data.snapshotRecordedAt)}. Each panel shows its own source badge.
          </div>
        )}
        {!data && !err && <div className="grid g4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton" />)}</div>}
        {data && tab === "overview" && <Overview d={data} go={go} />}
        {data && tab === "scanner" && <Scanner d={data} go={go} focus={focus} />}
        {data && tab === "risk" && <Risk d={data} go={go} />}
        {data && tab === "agent" && <Agent d={data} focus={focus} />}
        {data && tab === "alerts" && <Alerts d={data} />}
        {data && tab === "compare" && <Compare d={data} />}
        {data && tab === "method" && <Method d={data} />}
      </main>
      <nav className="mobile-nav">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => go(t.id)} data-testid={`mnav-${t.id}`}><span className="ic">{t.ic}</span>{t.label}</button>
        ))}
      </nav>
    </div>
  );
}
