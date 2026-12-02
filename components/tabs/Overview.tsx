"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MarketBundle } from "@/lib/data";
import type { Asset } from "@/lib/types";
import { fmtUsd } from "@/lib/engine/stats";
import { Meta, Pct, SourceBadge } from "../ui";
import type { TabId } from "../Dashboard";

type SortKey = "rank" | "price" | "marketCap" | "volume24h" | "pct1h" | "pct24h" | "pct7d" | "volumeChange24h";
const day = (iso: string) => iso.slice(5, 10);

export default function Overview({ d, go }: { d: MarketBundle; go: (t: TabId, s?: string) => void }) {
  const g = d.global.data;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "rank", dir: 1 });
  const [n, setN] = useState(25);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = d.assets.data.filter((a) => !s || a.symbol.toLowerCase().includes(s) || a.name.toLowerCase().includes(s));
    return [...list].sort((a, b) => ((a[sort.k] ?? -Infinity) as number) > ((b[sort.k] ?? -Infinity) as number) ? sort.dir : -sort.dir);
  }, [d.assets.data, q, sort]);
  const th = (k: SortKey, label: string, cls = "r") => (
    <th className={cls} onClick={() => setSort((p) => ({ k, dir: p.k === k ? (p.dir === 1 ? -1 : 1) : k === "rank" ? 1 : -1 }))}>{label}{sort.k === k ? (sort.dir === 1 ? " ▲" : " ▼") : ""}</th>
  );
  const movers = useMemo(() => {
    const el = d.assets.data.filter((a) => (a.volume24h ?? 0) > 5e6 && !a.tags.includes("stablecoin"));
    const s = [...el].sort((a, b) => (b.pct24h ?? 0) - (a.pct24h ?? 0));
    return { up: s.slice(0, 5), down: s.slice(-5).reverse() };
  }, [d.assets.data]);
  const fg = d.fearGreed.data;

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card" style={{ borderColor: d.regime.tone === "risk-off" ? "rgba(234,57,67,.45)" : d.regime.tone === "risk-on" ? "rgba(22,199,132,.45)" : undefined }} data-testid="regime">
        <h3>Market regime: {d.regime.label}<span className="sub">GIO rule-based classification</span></h3>
        <div className="muted" style={{ fontSize: 13 }}>{d.regime.interpretation}</div>
        <div className="chips" style={{ marginTop: 10 }}>{d.regime.facts.map((f) => <span key={f.text} className="pill"><span className="tag t-fact">FACT</span>{f.text}</span>)}</div>
      </div>

      <div className="grid g4" data-testid="kpis">
        <div className="card kpi"><div className="l">Total market cap</div><div className="v">{fmtUsd(g?.totalMarketCap)}</div><div className="d"><Pct v={g?.totalMarketCapChange24h} /> 24h</div><Meta src={d.global} /></div>
        <div className="card kpi"><div className="l">24h volume</div><div className="v">{fmtUsd(g?.totalVolume24h)}</div><div className="d"><Pct v={g?.totalVolumeChange24h} /> vs yesterday</div></div>
        <div className="card kpi"><div className="l">BTC / ETH dominance</div><div className="v">{g?.btcDominance?.toFixed(1) ?? "n/a"}% / {g?.ethDominance?.toFixed(1) ?? "n/a"}%</div><div className="d"><Pct v={g?.btcDominanceChange24h} /> BTC dom. 24h</div></div>
        <div className="card kpi"><div className="l">CMC Fear &amp; Greed</div><div className="v">{fg ? `${fg.value} · ${fg.classification}` : "n/a"}</div>{fg && <div className="gauge"><i style={{ left: `calc(${fg.value}% - 2px)` }} /></div>}<Meta src={d.fearGreed} /></div>
        <div className="card kpi"><div className="l">Altcoin Season Index</div><div className="v">{d.altSeason.data ? `${d.altSeason.data.index}/100` : "n/a"}</div><div className="d muted">{d.altSeason.data ? (d.altSeason.data.index >= 75 ? "Altcoin season" : d.altSeason.data.index <= 25 ? "Bitcoin season" : "No clear season") : ""}</div><Meta src={d.altSeason} /></div>
        <div className="card kpi"><div className="l">CMC20 index</div><div className="v">{d.cmc20.data?.value.toFixed(2) ?? "n/a"}</div><div className="d"><Pct v={d.cmc20.data?.change24h} /> 24h</div><Meta src={d.cmc20} /></div>
        <div className="card kpi"><div className="l">CMC100 index</div><div className="v">{d.cmc100.data?.value.toFixed(2) ?? "n/a"}</div><div className="d"><Pct v={d.cmc100.data?.change24h} /> 24h</div><Meta src={d.cmc100} /></div>
        <div className="card kpi"><div className="l">Stablecoin market cap</div><div className="v">{fmtUsd(g?.stablecoinMarketCap)}</div><div className="d muted">DeFi cap {fmtUsd(g?.defiMarketCap)}</div></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h3>Fear &amp; Greed — last 30 days<span className="sub">/v3/fear-and-greed/historical</span></h3>
          <div style={{ height: 200 }}>
            <ResponsiveContainer><AreaChart data={d.fearGreedHist.data.map((p) => ({ ...p, t: day(p.time) }))}>
              <defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5a524" stopOpacity={0.5} /><stop offset="1" stopColor="#f5a524" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="#1f2a44" vertical={false} /><XAxis dataKey="t" stroke="#5d6a87" fontSize={11} /><YAxis domain={[0, 100]} stroke="#5d6a87" fontSize={11} width={30} />
              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} formatter={(v, _n, p: any) => [`${v} (${p.payload.classification})`, "Index"]} />
              <Area type="monotone" dataKey="value" stroke="#f5a524" fill="url(#fg)" strokeWidth={2} />
            </AreaChart></ResponsiveContainer>
          </div>
          <Meta src={d.fearGreedHist} />
        </div>
        <div className="card">
          <h3>CMC100 index — daily<span className="sub">/v3/index/cmc100-historical (max 10 points per call)</span></h3>
          <div style={{ height: 200 }}>
            <ResponsiveContainer><LineChart data={d.cmc100Hist.data.map((p) => ({ ...p, t: day(p.time) }))}>
              <CartesianGrid stroke="#1f2a44" vertical={false} /><XAxis dataKey="t" stroke="#5d6a87" fontSize={11} /><YAxis domain={["auto", "auto"]} stroke="#5d6a87" fontSize={11} width={40} />
              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} />
              <Line type="monotone" dataKey="value" stroke="#22d3ee" strokeWidth={2} dot={{ r: 2 }} />
            </LineChart></ResponsiveContainer>
          </div>
          <Meta src={d.cmc100Hist} />
        </div>
      </div>

      <div className="grid g21">
        <div className="card">
          <h3>Top assets by CMC rank<span className="row"><input className="input" placeholder="Search symbol or name" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 200 }} data-testid="asset-search" /></span></h3>
          <div className="scroll">
            <table data-testid="asset-table">
              <thead><tr>{th("rank", "#", "")}<th>Asset</th>{th("price", "Price")}{th("pct1h", "1h")}{th("pct24h", "24h")}{th("pct7d", "7d")}{th("marketCap", "Market cap")}{th("volume24h", "Volume 24h")}{th("volumeChange24h", "Vol Δ24h")}</tr></thead>
              <tbody>{rows.slice(0, n).map((a: Asset) => (
                <tr key={a.id} className="click" onClick={() => go("agent", a.symbol)} title="Open in the research agent">
                  <td className="dim">{a.rank ?? "—"}</td><td><span className="sym">{a.symbol}</span><span className="nm hide-m">{a.name}</span></td>
                  <td className="r">{fmtUsd(a.price)}</td><td className="r"><Pct v={a.pct1h} /></td><td className="r"><Pct v={a.pct24h} /></td><td className="r"><Pct v={a.pct7d} /></td>
                  <td className="r">{fmtUsd(a.marketCap)}</td><td className="r">{fmtUsd(a.volume24h)}</td><td className="r"><Pct v={a.volumeChange24h} d={1} /></td>
                </tr>))}</tbody>
            </table>
          </div>
          {n < rows.length && <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setN(n + 50)}>Show more ({rows.length - n} left)</button>}
          <Meta src={d.assets} />
        </div>
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card" data-testid="trending">
            <h3>Trending<SourceBadge source={d.trending.source} title={d.trending.note} /></h3>
            <div className="list">{d.trending.data.map((t, i) => (
              <div key={t.id} className="row between li" style={{ cursor: "pointer" }} onClick={() => go("scanner", t.symbol)}>
                <span><span className="dim">{i + 1}.</span> <b>{t.symbol}</b> <span className="nm">{t.name}</span></span>
                <span className="row" style={{ gap: 8 }}><Pct v={t.pct24h} /><span className="dim" style={{ fontSize: 11 }}>vol <Pct v={t.volumeChange24h} d={0} /></span></span>
              </div>))}</div>
            <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>{d.trending.note}</div>
          </div>
          <div className="card">
            <h3>Top movers 24h<span className="sub">volume &gt; $5M</span></h3>
            {movers.up.map((a) => <div key={a.id} className="row between" style={{ fontSize: 13, padding: "3px 0" }}><b>{a.symbol}</b><Pct v={a.pct24h} /></div>)}
            <div style={{ borderTop: "1px solid var(--line)", margin: "6px 0" }} />
            {movers.down.map((a) => <div key={a.id} className="row between" style={{ fontSize: 13, padding: "3px 0" }}><b>{a.symbol}</b><Pct v={a.pct24h} /></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}
