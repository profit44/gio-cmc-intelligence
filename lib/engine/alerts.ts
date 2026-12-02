import type { Asset } from "../types";

export type AlertMetric = "price" | "pct1h" | "pct24h" | "pct7d" | "volumeChange24h" | "volume24h" | "attention" | "risk";
export type AlertOp = ">" | "<" | "abs>";
export interface AlertRule { id: string; symbol: string; metric: AlertMetric; op: AlertOp; value: number; label?: string; enabled?: boolean }
export interface AlertTrigger { ruleId: string; symbol: string; metric: AlertMetric; op: AlertOp; threshold: number; actual: number; message: string; at: string }

export const METRIC_LABEL: Record<AlertMetric, string> = {
  price: "Price (USD)", pct1h: "Change 1h (%)", pct24h: "Change 24h (%)", pct7d: "Change 7d (%)",
  volumeChange24h: "Volume change 24h (%)", volume24h: "Volume 24h (USD)", attention: "Attention score", risk: "Risk score",
};

export const PRESET_RULES: AlertRule[] = [
  { id: "preset-btc-move", symbol: "BTC", metric: "pct24h", op: "abs>", value: 3, label: "BTC moves more than 3% in 24h" },
  { id: "preset-any-volume", symbol: "*", metric: "volumeChange24h", op: ">", value: 150, label: "Any top asset: volume +150%" },
  { id: "preset-any-momentum", symbol: "*", metric: "pct1h", op: "abs>", value: 3, label: "Any top asset: 1h momentum beyond ±3%" },
];

const ok = (op: AlertOp, actual: number, v: number) => (op === ">" ? actual > v : op === "<" ? actual < v : Math.abs(actual) > v);

export function validateRule(r: Partial<AlertRule>): string | null {
  if (!r.symbol || !/^[A-Za-z0-9*]{1,15}$/.test(r.symbol)) return "symbol must be 1–15 letters/digits or *";
  if (!r.metric || !(r.metric in METRIC_LABEL)) return "unknown metric";
  if (r.op !== ">" && r.op !== "<" && r.op !== "abs>") return "op must be >, < or abs>";
  if (typeof r.value !== "number" || !Number.isFinite(r.value)) return "value must be a number";
  return null;
}

/** Evaluate rules against the latest data. Pure function: used in the browser (local alerts) and in POST /api/alerts/evaluate (bots, cron). */
export function evaluateAlerts(rules: AlertRule[], assets: Asset[], scores: { attention: Map<number, number>; risk: Map<number, number> }, nowIso = new Date().toISOString()): AlertTrigger[] {
  const out: AlertTrigger[] = [];
  for (const r of rules) {
    if (r.enabled === false || validateRule(r)) continue;
    const targets = r.symbol === "*" ? assets.slice(0, 100) : assets.filter((a) => a.symbol.toUpperCase() === r.symbol.toUpperCase()).slice(0, 1);
    for (const a of targets) {
      const actual = r.metric === "attention" ? scores.attention.get(a.id) ?? null : r.metric === "risk" ? scores.risk.get(a.id) ?? null : (a[r.metric] as number | null);
      if (actual === null || actual === undefined) continue;
      if (ok(r.op, actual, r.value)) {
        out.push({ ruleId: r.id, symbol: a.symbol, metric: r.metric, op: r.op, threshold: r.value, actual, at: nowIso,
          message: `${a.symbol}: ${METRIC_LABEL[r.metric]} = ${Number(actual.toFixed(4))} (${r.op === "abs>" ? "|x| >" : r.op} ${r.value})` });
      }
    }
  }
  return out;
}
