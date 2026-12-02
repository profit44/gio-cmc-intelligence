"use client";
import { useMemo, useState } from "react";
import { Bar as RBar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MarketBundle } from "@/lib/data";
import { NOT_ASSESSED, RISK_WEIGHTS } from "@/lib/engine/risk";
import { Bar, Meta, Pct } from "../ui";
import type { TabId } from "../Dashboard";

const LEVELS = ["Low", "Moderate", "Elevated", "High"] as const;
const COLORS = ["#16c784", "#f3d42f", "#f5a524", "#ea3943"];

export default function Risk({ d, go }: { d: MarketBundle; go: (t: TabId, s?: string) => void }) {
  const [filter, setFilter] = useState<"all" | "critical" | "warning">("all");
  const dist = LEVELS.map((l) => ({ level: l, count: d.risk.filter((r) => r.level === l).length }));
  const flagged = useMemo(() => d.risk.filter((r) => r.flags.some((f) => filter === "all" ? f.severity !== "info" : f.severity === filter)).sort((a, b) => b.score - a.score), [d.risk, filter]);
  const counts = { critical: d.risk.reduce((s, r) => s + r.flags.filter((f) => f.severity === "critical").length, 0), warning: d.risk.reduce((s, r) => s + r.flags.filter((f) => f.severity === "warning").length, 0) };
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid g3">
        <div className="card kpi"><div className="l">Assets assessed</div><div className="v">{d.risk.length}</div><div className="d muted">CMC top 200 by market cap</div></div>
        <div className="card kpi"><div className="l">Critical flags</div><div className="v down">{counts.critical}</div><div className="d muted">extreme moves, stablecoin depegs</div></div>
        <div className="card kpi"><div className="l">Warnings</div><div className="v" style={{ color: "var(--amber)" }}>{counts.warning}</div><div className="d muted">large moves, volume spikes, drawdowns</div></div>
      </div>
      <div className="grid g12">
        <div className="card">
          <h3>Risk distribution</h3>
          <div style={{ height: 220 }}>
            <ResponsiveContainer><BarChart data={dist}><CartesianGrid stroke="#1f2a44" vertical={false} /><XAxis dataKey="level" stroke="#8b98b5" fontSize={12} /><YAxis stroke="#5d6a87" fontSize={11} width={30} allowDecimals={false} />
              <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} /><RBar dataKey="count" radius={[6, 6, 0, 0]}>{dist.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</RBar></BarChart></ResponsiveContainer>
          </div>
          <div className="section-title">How the risk score works</div>
          <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
            {Object.entries(RISK_WEIGHTS).map(([k, v]) => `${k} ${v * 100}%`).join(" · ")}. Volatility uses a daily-equivalent proxy from 1h/24h/7d changes. Levels: &lt;30 Low, &lt;55 Moderate, &lt;75 Elevated, ≥75 High.
          </div>
          <div className="section-title">Not assessed (no data in these endpoints)</div>
          <ul className="muted" style={{ fontSize: 12.5, margin: 0, paddingLeft: 18, lineHeight: 1.7 }} data-testid="not-assessed">{NOT_ASSESSED.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>GIO does not claim to detect rug pulls or scams from price data.</div>
        </div>
        <div className="card">
          <h3>Risk watchlist<span className="chips">{(["all", "critical", "warning"] as const).map((f) => <button key={f} className={`chip${filter === f ? " on" : ""}`} onClick={() => setFilter(f)}>{f}</button>)}</span></h3>
          <div className="list" style={{ maxHeight: 560, overflowY: "auto" }} data-testid="risk-list">
            {flagged.length === 0 && <div className="muted">No assets match this filter right now.</div>}
            {flagged.slice(0, 40).map((r) => {
              const a = d.assets.data.find((x) => x.id === r.id);
              return (
                <div key={r.id} className="li">
                  <div className="row between"><span><b>{r.symbol}</b> <span className="nm">{r.name}</span></span><span className="row" style={{ gap: 8 }}><Pct v={a?.pct24h} /><span className="pill">risk {r.score} · {r.level}</span><button className="btn sm" onClick={() => go("agent", r.symbol)}>Research</button></span></div>
                  <div style={{ margin: "6px 0" }}><Bar v={r.score} risk /></div>
                  {r.flags.map((f) => <div key={f.code} style={{ fontSize: 12.5 }}><span className={`tag ${f.severity === "info" ? "t-est" : "t-risk"}`}>{f.severity.toUpperCase()}</span>{f.text}</div>)}
                </div>);
            })}
          </div>
          <Meta src={d.assets} />
        </div>
      </div>
    </div>
  );
}
