"use client";
import type { DataSource } from "@/lib/types";

export const LABEL: Record<DataSource, string> = {
  "live-key": "Live · CMC API", "live-keyless": "Live · CMC keyless", cache: "Live · cached", "stale-cache": "Stale cache",
  snapshot: "Recorded snapshot · not live", derived: "Derived by GIO", unavailable: "Unavailable",
};
const CLS: Record<DataSource, string> = { "live-key": "b-live", "live-keyless": "b-live", cache: "b-cache", "stale-cache": "b-stale", snapshot: "b-snapshot", derived: "b-derived", unavailable: "b-unavailable" };

export function SourceBadge({ source, title }: { source: DataSource | "engine"; title?: string }) {
  if (source === "engine") return <span className="badge b-derived" title={title}>GIO engine</span>;
  return <span className={`badge ${CLS[source]}`} title={title} data-testid="source-badge"><span className="dot" />{LABEL[source]}</span>;
}

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "n/a";
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(s)) return iso;
  if (s < 60) return `${Math.max(s, 0)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}
export const timeUtc = (iso: string | null | undefined) => (iso ? new Date(iso).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "n/a");

export function Pct({ v, d = 2 }: { v: number | null | undefined; d?: number }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="dim">n/a</span>;
  return <span className={v > 0 ? "up" : v < 0 ? "down" : "muted"}>{v > 0 ? "+" : ""}{v.toFixed(d)}%</span>;
}

export function Bar({ v, risk }: { v: number; risk?: boolean }) {
  return <div className={`bar${risk ? " risk" : ""}`}><i style={{ width: `${Math.max(2, Math.min(100, v))}%` }} /></div>;
}

export function Meta({ src }: { src: { source: DataSource; endpoint: string; fetchedAt: string; cmcTimestamp: string | null; note?: string } }) {
  return (
    <div className="row" style={{ fontSize: 11.5, color: "var(--dim)", marginTop: 8 }}>
      <SourceBadge source={src.source} title={src.note} />
      <code className="meta-detail">{src.endpoint}</code>
      <span className="meta-detail">fetched {timeUtc(src.fetchedAt)}</span>
    </div>
  );
}
