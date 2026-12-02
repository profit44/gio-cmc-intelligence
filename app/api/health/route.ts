import { configFromEnv, modeOf } from "@/lib/cmc/client";
import { llmEnabled } from "@/lib/llm";
import { json } from "@/lib/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const cfg = configFromEnv();
  return json({ ok: true, app: "GIO CMC Intelligence", mode: modeOf(cfg), cmcKeyConfigured: Boolean(cfg.apiKey), keylessEnabled: cfg.keyless, llmEnabled: llmEnabled(), time: new Date().toISOString() });
}
