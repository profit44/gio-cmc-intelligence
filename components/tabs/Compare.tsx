"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MarketBundle } from "@/lib/data";
import type { CompareResult } from "@/lib/engine/compare";

const PALETTE = ["#3b82f6", "#22d3ee", "#a78bfa", "#f5a524"];

export default function Compare({ d }: { d: MarketBundle }) {
  const [sel, setSel] = useState<string[]>(["BTC", "ETH", "SOL"]);
  const [extra, setExtra] = useState("");
  const [res, setRes] = useState<(CompareResult & { sources: Record<string, string> }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const options = d.assets.data.filter((a) => !a.tags.includes("stablecoin")).slice(0, 16).map((a) => a.symbol);
  useEffect(() => {
    if (sel.length < 2) { setRes(null); return; }
    setBusy(true);
    fetch(`/api/compare?symbols=${sel.join(",")}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setRes(j); setErr(null); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  }, [sel]);
  const toggle = (s: string) => setSel((p) => (p.includes(s) ? p.filter((x) => x !== s) : p.length >= 4 ? p : [...p, s]));
  const chart = res ? ["pct24h", "pct7d", "pct30d"].map((k) => { const row = res.rows.find((r) => r.key === k)!; return { metric: row.metric, ...Object.fromEntries(res.symbols.map((s) => [s, row.values[s] ?? 0])) }; }) : [];

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card">
        <h3>Pick 2–4 assets<span className="sub">{sel.length}/4 selected</span></h3>
        <div className="chips" data-testid="compare-chips">{[...new Set([...options, ...sel])].map((s) => <button key={s} className={`chip${sel.includes(s) ? " on" : ""}`} onClick={() => toggle(s)}>{s}</button>)}</div>
        <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); const s = extra.trim().toUpperCase(); if (s && !sel.includes(s) && sel.length < 4) setSel([...sel, s]); setExtra(""); }}>
          <input className="input" placeholder="Add any symbol (e.g. PEPE)" value={extra} onChange={(e) => setExtra(e.target.value)} data-testid="compare-add" /><button className="btn">Add</button>
        </form>
      </div>
      {err && <div className="banner">{err}</div>}
      {busy && !res && <div className="skeleton" />}
      {res && (
        <>
          <div className="card" data-testid="compare-conclusions">
            <h3>Data-backed conclusions</h3>
            <div className="list">{res.conclusions.map((c) => <div key={c} className="li"><span className="tag t-est">ESTIMATE</span>{c}</div>)}</div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{res.caveat}</div>
          </div>
          <div className="grid g2">
            <div className="card">
              <h3>Performance</h3>
              <div style={{ height: 260 }}>
                <ResponsiveContainer><BarChart data={chart}><CartesianGrid stroke="#1f2a44" vertical={false} /><XAxis dataKey="metric" stroke="#8b98b5" fontSize={11} /><YAxis stroke="#5d6a87" fontSize={11} unit="%" width={44} />
                  <Tooltip contentStyle={{ background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 8 }} formatter={(v: any) => `${Number(v).toFixed(2)}%`} /><Legend />
                  {res.symbols.map((s, i) => <Bar key={s} dataKey={s} fill={PALETTE[i]} radius={[4, 4, 0, 0]} />)}</BarChart></ResponsiveContainer>
              </div>
            </div>
            <div className="card">
              <h3>Side by side<span className="sub">★ = leader</span></h3>
              <div className="scroll"><table data-testid="compare-table"><thead><tr><th>Metric</th>{res.symbols.map((s) => <th key={s} className="r">{s}</th>)}</tr></thead>
                <tbody>{res.rows.map((r) => <tr key={r.key}><td className="muted">{r.metric}</td>{res.symbols.map((s) => <td key={s} className="r" style={{ color: r.leader === s ? "var(--cyan)" : undefined }}>{r.display[s]}{r.leader === s ? " ★" : ""}</td>)}</tr>)}</tbody></table></div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Sources: {Object.entries(res.sources).map(([s, src]) => `${s}: ${src}`).join(" · ")}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
