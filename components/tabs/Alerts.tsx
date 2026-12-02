"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MarketBundle } from "@/lib/data";
import { evaluateAlerts, METRIC_LABEL, PRESET_RULES, validateRule, type AlertMetric, type AlertOp, type AlertRule, type AlertTrigger } from "@/lib/engine/alerts";
import { timeUtc } from "../ui";

const KEY = "gio.alerts.v1"; const LOG = "gio.alerts.log.v1";

export default function Alerts({ d }: { d: MarketBundle }) {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [log, setLog] = useState<AlertTrigger[]>([]);
  const [form, setForm] = useState<{ symbol: string; metric: AlertMetric; op: AlertOp; value: string }>({ symbol: "BTC", metric: "pct24h", op: "abs>", value: "2" });
  const [err, setErr] = useState<string | null>(null);
  const [notif, setNotif] = useState<string>("default");
  const loaded = useRef(false);
  useEffect(() => {
    try { const r = localStorage.getItem(KEY); setRules(r ? JSON.parse(r) : PRESET_RULES); const l = localStorage.getItem(LOG); if (l) setLog(JSON.parse(l)); } catch { setRules(PRESET_RULES); }
    if (typeof Notification !== "undefined") setNotif(Notification.permission);
    loaded.current = true;
  }, []);
  useEffect(() => { if (loaded.current) localStorage.setItem(KEY, JSON.stringify(rules)); }, [rules]);
  const scores = useMemo(() => ({ attention: new Map(d.attention.map((x) => [x.id, x.score])), risk: new Map(d.risk.map((x) => [x.id, x.score])) }), [d]);
  const triggers = useMemo(() => evaluateAlerts(rules, d.assets.data, scores, d.assets.fetchedAt), [rules, d, scores]);
  useEffect(() => {
    if (!triggers.length) return;
    setLog((prev) => {
      const seen = new Set(prev.map((p) => `${p.ruleId}|${p.symbol}|${p.at}`));
      const fresh = triggers.filter((t) => !seen.has(`${t.ruleId}|${t.symbol}|${t.at}`));
      if (fresh.length && typeof Notification !== "undefined" && Notification.permission === "granted") fresh.slice(0, 3).forEach((t) => new Notification("GIO alert", { body: t.message }));
      const next = [...fresh, ...prev].slice(0, 100);
      localStorage.setItem(LOG, JSON.stringify(next));
      return next;
    });
  }, [triggers]);

  const add = () => {
    const r: AlertRule = { id: `r-${Date.now()}`, symbol: form.symbol.trim().toUpperCase() || "*", metric: form.metric, op: form.op, value: Number(form.value) };
    const e = validateRule(r); if (e) { setErr(e); return; }
    setErr(null); setRules([r, ...rules]);
  };
  const curl = `curl -X POST ${typeof window !== "undefined" ? window.location.origin : ""}/api/alerts/evaluate \\\n  -H 'Content-Type: application/json' \\\n  -d '{"rules":[{"id":"btc","symbol":"BTC","metric":"pct24h","op":"abs>","value":3}]}'`;

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="grid g12">
        <div className="card">
          <h3>New alert rule</h3>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1.4fr", gap: 8 }}>
            <label className="muted" style={{ fontSize: 12 }}>Symbol (* = top 100)<input className="input" style={{ width: "100%" }} value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} data-testid="alert-symbol" /></label>
            <label className="muted" style={{ fontSize: 12 }}>Metric<select className="input" style={{ width: "100%" }} value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value as AlertMetric })} data-testid="alert-metric">{Object.entries(METRIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="muted" style={{ fontSize: 12 }}>Condition<select className="input" style={{ width: "100%" }} value={form.op} onChange={(e) => setForm({ ...form, op: e.target.value as AlertOp })} data-testid="alert-op"><option value=">">above</option><option value="<">below</option><option value="abs>">moves beyond ±</option></select></label>
            <label className="muted" style={{ fontSize: 12 }}>Value<input className="input" style={{ width: "100%" }} inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} data-testid="alert-value" /></label>
          </div>
          {err && <div className="down" style={{ fontSize: 12, marginTop: 6 }}>{err}</div>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn pri" onClick={add} data-testid="alert-add">Add rule</button>
            {notif !== "granted" && typeof Notification !== "undefined" && <button className="btn" onClick={async () => setNotif(await Notification.requestPermission())}>Enable browser notifications</button>}
            <button className="btn" onClick={() => setRules(PRESET_RULES)}>Reset to presets</button>
          </div>
          <div className="section-title">Active rules ({rules.length})</div>
          <div className="list" data-testid="alert-rules">{rules.map((r) => (
            <div key={r.id} className="li row between"><span><b>{r.symbol}</b> · {METRIC_LABEL[r.metric]} {r.op === "abs>" ? "beyond ±" : r.op === ">" ? "above" : "below"} {r.value}</span>
              <button className="btn sm" onClick={() => setRules(rules.filter((x) => x.id !== r.id))}>Remove</button></div>))}</div>
          <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Rules are stored in this browser (localStorage) and re-evaluated on every data refresh (60s).</div>
        </div>
        <div className="card">
          <h3>Triggered now<span className="sub">data {timeUtc(d.assets.fetchedAt)}</span></h3>
          <div className="list" data-testid="alert-triggers">
            {triggers.length === 0 && <div className="muted">No rule is triggered by the current data.</div>}
            {triggers.slice(0, 30).map((t, i) => <div key={i} className="li"><span className="tag t-risk">ALERT</span>{t.message}</div>)}
          </div>
          <div className="section-title">History (this browser)</div>
          <div className="list" style={{ maxHeight: 200, overflowY: "auto" }}>{log.slice(0, 30).map((t, i) => <div key={i} className="li" style={{ fontSize: 12 }}><span className="dim">{timeUtc(t.at)}</span> · {t.message}</div>)}</div>
          <div className="section-title">Automation: server-side evaluation for bots / cron</div>
          <div className="code">{curl}</div>
        </div>
      </div>
    </div>
  );
}
