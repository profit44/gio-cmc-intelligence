"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar as RBar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { MarketBundle } from "@/lib/data";
import { WEIGHTS } from "@/lib/engine/opportunity";
import { fmtUsd } from "@/lib/engine/stats";
import { Bar, Meta, Pct } from "../ui";
import type { TabId } from "../Dashboard";

const COMP_LABEL: Record<string, string> = { momentum: "Momentum", relativeStrength: "Relative strength", volumeExpansion: "Volume expansion", turnover: "Turnover", trendConsistency: "Trend consistency" };

export default function Scanner({ d, go, focus }: { d: MarketBundle; go: (t: TabId, s?: string) => void; focus: string | null }) {
  const [minConf, setMinConf] = useState(0);
  const list = useMemo(() => d.attention.filter((x) => x.confidence >= minConf), [d.attention, minConf]);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => {
    const f = focus ? d.attention.find((x) => x.symbol === focus) : null;
    setSel(f ? f.id : d.attention[0]?.id ?? null);
  }, [focus, d.attention]);
  const cur = d.attention.find((x) => x.id === sel) ?? null;
  const asset = cur ? d.assets.data.find((a) => a.id === cur.id) : null;
  const risk = cur ? d.risk.find((r) => r.id === cur.id) : null;
  const scatter = useMemo(() => d.attention.map((x) => { const a = d.assets.data.find((y) => y.id === x.id)!; return { s: x.symbol, x: a.pct24h ?? 0, y: Math.max(-100, Math.min(400, a.volumeChange24h ?? 0)), z: a.marketCap ?? 0, score: x.score, id: x.id }; }), [d]);

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="banner ok" style={{ margin: 0 }}>
        Attention Score ranks <b>{d.attention.length}</b> eligible assets from the CMC top 200 ({d.excludedCount} excluded: stablecoins, wrapped tokens, or volume &lt; $1M / market cap &lt; $10M).
        It explains <i>why</i> an asset is drawing attention. It is <b>not</b> a buy or sell signal.
      </div>
      <div className="grid g12">
        <div className="card">
          <h3>Top attention scores<span className="row" style={{ fontSize: 12 }}>min confidence
            <select className="input" value={minConf} onChange={(e) => setMinConf(Number(e.target.value))} style={{ padding: "4px 8px" }} data-testid="min-conf">
              {[0, 50, 60, 70, 80].map((v) => <option key={v} value={v}>{v}</option>)}</select></span></h3>
          <div style={{ height: 330 }}>
            <ResponsiveContainer><BarChart data={list.slice(0, 15)} layout="vertical" margin={{ left: 4, right: 12 }}>
              <CartesianGrid stroke="#1f2a44" horizontal={false} /><XAxis type="number" domain={[0, 100]} stroke="#5d6a87" fontSize={11} /><YAxis type="category" dataKey="symbol" stroke="#8b98b5" fontSize={11} width={58} />
              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} formatter={(v, _n, p: any) => [`${v} (confidence ${p.payload.confidence})`, p.payload.label]} />
              <RBar dataKey="score" radius={[0, 6, 6, 0]} onClick={(p: any) => setSel(p.id)} cursor="pointer">
                {list.slice(0, 15).map((x) => <Cell key={x.id} fill={x.id === sel ? "#22d3ee" : "#3b82f6"} />)}
              </RBar>
            </BarChart></ResponsiveContainer>
          </div>
          <div className="list" style={{ maxHeight: 260, overflowY: "auto", marginTop: 8 }} data-testid="scanner-list">
            {list.slice(0, 40).map((x, i) => (
              <div key={x.id} className={`li row between${x.id === sel ? " sel" : ""}`} onClick={() => setSel(x.id)} style={{ cursor: "pointer" }}>
                <span><span className="dim">{i + 1}.</span> <b>{x.symbol}</b> <span className="nm">{x.label}</span></span>
                <span className="row" style={{ gap: 8 }}><b>{x.score}</b><span className="pill">conf {x.confidence}</span></span>
              </div>))}
          </div>
        </div>
        {cur && asset && (
          <div className="card" data-testid="scanner-detail">
            <h3><span>{cur.name} <span className="dim">({cur.symbol})</span></span><span className="row"><button className="btn sm" onClick={() => go("agent", cur.symbol)}>Full research →</button></span></h3>
            <div className="row" style={{ gap: 24 }}>
              <div><div className="muted" style={{ fontSize: 12 }}>Attention score</div><div className="score">{cur.score}</div></div>
              <div><div className="muted" style={{ fontSize: 12 }}>Confidence</div><div style={{ fontSize: 24, fontWeight: 700 }}>{cur.confidence}<span className="dim" style={{ fontSize: 13 }}>/100</span></div></div>
              <div><div className="muted" style={{ fontSize: 12 }}>Signal</div><div style={{ fontWeight: 600 }}>{cur.label}</div></div>
              {risk && <div><div className="muted" style={{ fontSize: 12 }}>Risk</div><div style={{ fontWeight: 600 }} className={risk.level === "High" ? "down" : undefined}>{risk.score} · {risk.level}</div></div>}
            </div>
            <div className="section-title">Score breakdown (weight × percentile)</div>
            {Object.entries(cur.components).map(([k, v]) => (
              <div key={k} style={{ marginBottom: 8 }}>
                <div className="row between" style={{ fontSize: 12.5 }}><span>{COMP_LABEL[k]} <span className="dim">· weight {(WEIGHTS as any)[k] * 100}%</span></span><b>{v}</b></div><Bar v={v} />
              </div>))}
            <div className="section-title">Why it is getting attention</div>
            <div className="list">{cur.reasons.map((r, i) => <div key={i} className="li"><span className={`tag ${r.kind === "fact" ? "t-fact" : "t-est"}`}>{r.kind === "fact" ? "FACT" : "ESTIMATE"}</span>{r.text}{r.field && <span className="dim" style={{ fontSize: 11 }}> · field {r.field}</span>}</div>)}</div>
            <div className="section-title">Confidence methodology</div>
            <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
              30% data completeness ({cur.confidenceParts.completeness}) + 30% signal agreement ({cur.confidenceParts.agreement}) + 25% liquidity ({cur.confidenceParts.liquidity}, vol {fmtUsd(asset.volume24h)}) + 15% freshness ({cur.confidenceParts.freshness}).
            </div>
            <Meta src={d.assets} />
          </div>
        )}
      </div>
      <div className="card">
        <h3>Momentum map: 24h price change vs 24h volume change<span className="sub">bubble size = market cap · click a bubble</span></h3>
        <div style={{ height: 320 }}>
          <ResponsiveContainer><ScatterChart margin={{ left: 0, right: 12, top: 8 }}>
            <CartesianGrid stroke="#1f2a44" /><XAxis type="number" dataKey="x" name="Δ24h %" stroke="#5d6a87" fontSize={11} unit="%" /><YAxis type="number" dataKey="y" name="Vol Δ24h %" stroke="#5d6a87" fontSize={11} unit="%" width={48} /><ZAxis dataKey="z" range={[20, 420]} />
            <Tooltip cursor={{ strokeDasharray: "3 3" }} contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} formatter={(v: any, n: any) => [typeof v === "number" ? v.toFixed(2) : v, n]} labelFormatter={() => ""} content={({ payload }) => payload && payload[0] ? <div className="tooltip-box"><b>{(payload[0].payload as any).s}</b><br />Δ24h <Pct v={(payload[0].payload as any).x} /> · vol <Pct v={(payload[0].payload as any).y} d={0} /><br />attention {(payload[0].payload as any).score}</div> : null} />
            <Scatter data={scatter} onClick={(p: any) => setSel(p.id)} cursor="pointer">
              {scatter.map((p) => <Cell key={p.id} fill={p.id === sel ? "#22d3ee" : p.score >= 65 ? "#16c784" : p.score <= 35 ? "#ea3943" : "#3b82f6"} fillOpacity={0.75} />)}
            </Scatter>
          </ScatterChart></ResponsiveContainer>
        </div>
        <div className="dim" style={{ fontSize: 11.5 }}>Green = attention ≥ 65, red = ≤ 35. Volume change is clipped to [−100%, +400%] for readability.</div>
      </div>
    </div>
  );
}
