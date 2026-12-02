"use client";
import { useEffect, useState } from "react";
import type { MarketBundle } from "@/lib/data";
import type { ResearchReport } from "@/lib/engine/research";
import { SourceBadge, timeUtc } from "../ui";

const QUICK = ["BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "HYPE", "LINK"];

export default function Agent({ d, focus }: { d: MarketBundle; focus: string | null }) {
  const [q, setQ] = useState(focus ?? "BTC");
  const [rep, setRep] = useState<ResearchReport | null>(null);
  const [brief, setBrief] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async (sym: string) => {
    setBusy(true); setErr(null); setBrief(null);
    try {
      const r = await fetch(`/api/research?q=${encodeURIComponent(sym)}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      setRep(j);
    } catch (e) { setErr((e as Error).message); setRep(null); } finally { setBusy(false); }
  };
  const runBrief = async () => {
    setBusy(true); setErr(null); setRep(null);
    try { const r = await fetch("/api/brief"); const j = await r.json(); if (!r.ok) throw new Error(j.error); setBrief(j); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  useEffect(() => { run(focus ?? "BTC"); setQ(focus ?? "BTC"); }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const download = () => { if (!rep) return; const b = new Blob([JSON.stringify(rep, null, 2)], { type: "application/json" }); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = `gio-research-${rep.subject.replace(/\W+/g, "-")}.json`; a.click(); URL.revokeObjectURL(u); };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card">
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(q); }}>
          <input className="input" style={{ flex: "1 1 220px" }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about any asset: symbol, name, slug or CMC ID" data-testid="agent-input" />
          <button className="btn pri" disabled={busy} data-testid="agent-run">{busy ? "Researching…" : "Research"}</button>
          <button type="button" className="btn" disabled={busy} onClick={runBrief} data-testid="agent-brief">Market brief</button>
        </form>
        <div className="chips" style={{ marginTop: 10 }}>{QUICK.map((s) => <button key={s} className="chip" onClick={() => { setQ(s); run(s); }}>{s}</button>)}</div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>The agent fetches CMC data, scores it with the documented engine and writes a report that separates FACT, ESTIMATE and AI OPINION. No price predictions, no trade signals.</div>
      </div>
      {err && <div className="banner">{err}</div>}
      {brief && (
        <div className="card" data-testid="brief">
          <h3>Market brief<span className="sub">{timeUtc(brief.fetchedAt)}</span></h3>
          <div><span className="tag t-op">AI OPINION</span><b>{brief.regime.label}.</b> {brief.regime.interpretation}</div>
          <div className="section-title">Facts</div>
          <div className="list">{brief.regime.facts.map((f: any) => <div key={f.text} className="li"><span className="tag t-fact">FACT</span>{f.text} <span className="dim" style={{ fontSize: 11 }}>{f.endpoint}</span></div>)}</div>
          <div className="section-title">Top attention</div>
          <div className="list">{brief.topAttention.map((x: any) => <div key={x.symbol} className="li"><b>{x.symbol}</b> · {x.score}/100 (confidence {x.confidence}) · {x.label}<div className="dim" style={{ fontSize: 12 }}>{x.why[0]}</div></div>)}</div>
          <div className="section-title">Risk watch</div>
          <div className="list">{brief.riskWatch.map((x: any) => <div key={x.symbol} className="li"><span className="tag t-risk">RISK</span><b>{x.symbol}</b> {x.score} ({x.level}): {x.flags.join(" ")}</div>)}</div>
          <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{brief.disclaimer}</div>
        </div>
      )}
      {rep && (
        <div className="grid g12">
          <div className="grid" style={{ alignContent: "start" }}>
            <div className="card" data-testid="agent-steps">
              <h3>Agent trace</h3>
              {rep.steps.map((s) => (
                <div key={s.step} className="step"><span className="n">{s.step}</span><div><b>{s.tool}</b> {s.endpoint && <code className="dim" style={{ fontSize: 11 }}>{s.endpoint}</code>}<div className="muted" style={{ fontSize: 12 }}>{s.detail}{s.ms !== undefined ? ` · ${s.ms} ms` : ""}</div><SourceBadge source={s.source} /></div></div>
              ))}
            </div>
            <div className="card">
              <h3>Confidence</h3>
              {rep.confidence ? <><div className="score">{rep.confidence.value}<span className="dim" style={{ fontSize: 14 }}>/100</span></div><div className="muted" style={{ fontSize: 12 }}>{rep.confidence.explanation}</div></> : <div className="muted">Not scored: asset outside the eligible universe.</div>}
              <div className="section-title">Data quality</div>
              <div style={{ fontSize: 12.5 }} data-testid="data-quality">{rep.dataQuality}</div>
              <button className="btn sm" style={{ marginTop: 12 }} onClick={download}>Download report JSON</button>
            </div>
          </div>
          <div className="card" data-testid="agent-report">
            <h3>{rep.subject}<span className="sub">generated {timeUtc(rep.generatedAt)}</span></h3>
            <div className="section-title"><span className="tag t-fact">FACT</span>From CoinMarketCap</div>
            <div className="scroll"><table><tbody>{rep.facts.map((f, i) => (
              <tr key={i}><td className="muted">{f.label}</td><td style={{ whiteSpace: "normal" }}>{f.value}</td><td className="dim hide-m" style={{ fontSize: 11 }}>{f.endpoint}{f.field ? ` · ${f.field}` : ""}</td></tr>))}</tbody></table></div>
            <div className="section-title"><span className="tag t-est">ESTIMATE</span>Computed by GIO</div>
            <div className="list">{rep.estimates.map((e) => <div key={e.label} className="li"><b>{e.label}:</b> {e.value}<div className="dim" style={{ fontSize: 11.5 }}>method: {e.method}</div></div>)}</div>
            <div className="section-title"><span className="tag t-op">AI OPINION</span>{rep.opinion.label}</div>
            <div className="li" data-testid="agent-opinion">{rep.opinion.text.map((t, i) => <p key={i} style={{ margin: "4px 0" }}>{t}</p>)}</div>
            {rep.opinion.llm && <div className="li" style={{ marginTop: 8 }}><span className="tag t-op">LLM</span><span className="dim">{rep.opinion.llm.model}, constrained to the facts above:</span><p style={{ margin: "4px 0" }}>{rep.opinion.llm.text}</p></div>}
            <div className="section-title"><span className="tag t-risk">RISK</span>Risk flags</div>
            <div className="list">{rep.risks.map((r) => <div key={r} className="li">{r}</div>)}</div>
            <div className="section-title">What would change this view</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>{rep.whatWouldChange.map((w) => <li key={w}>{w}</li>)}</ul>
            <div className="section-title">Not assessed</div>
            <div className="dim" style={{ fontSize: 12 }}>{rep.notAssessed.join(" · ")}</div>
          </div>
        </div>
      )}
    </div>
  );
}
