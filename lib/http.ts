import { NextResponse } from "next/server";
import { AgentError } from "./agent";
import { CmcError } from "./cmc/client";

export const CDN_CACHE = "public, s-maxage=60, stale-while-revalidate=300";

export function json(data: unknown, init: { status?: number; cache?: string } = {}) {
  return NextResponse.json(data, { status: init.status ?? 200, headers: { "Cache-Control": init.cache ?? "no-store" } });
}

export function fail(e: unknown) {
  if (e instanceof AgentError) return json({ error: e.message }, { status: e.status });
  if (e instanceof CmcError) return json({ error: e.message, kind: e.kind }, { status: e.kind === "rate-limit" ? 503 : 502 });
  console.error("[gio] unexpected error", e);
  return json({ error: "Internal error" }, { status: 500 });
}
