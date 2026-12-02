/** Percentile rank in [0,100] of x within values (ties get the mid rank). Nulls are ignored. */
export function percentileRank(values: (number | null)[], x: number | null): number | null {
  if (x === null || !Number.isFinite(x)) return null;
  const v = values.filter((n): n is number => n !== null && Number.isFinite(n));
  if (v.length === 0) return null;
  if (v.length === 1) return 50;
  let below = 0, equal = 0;
  for (const n of v) { if (n < x) below++; else if (n === x) equal++; }
  return ((below + Math.max(0, equal - 1) / 2) / (v.length - 1)) * 100;
}

export function median(values: (number | null)[]): number | null {
  const v = values.filter((n): n is number => n !== null && Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export const clamp = (x: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
export const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export function fmtUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (a >= 1) return `$${n.toFixed(2)}`;
  if (a === 0) return "$0";
  return `$${n.toPrecision(4)}`;
}
export function fmtPct(n: number | null | undefined, d = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  return `${n > 0 ? "+" : ""}${n.toFixed(d)}%`;
}
