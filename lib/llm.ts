import "server-only";
import type { ResearchReport } from "./engine/research";

/**
 * Optional LLM narrative. Disabled unless LLM_API_KEY is set. The model only receives the report's
 * FACTS and ESTIMATES and is told to add nothing else; the deterministic report is always returned
 * even if this call fails.
 */
export function llmEnabled(env = process.env) { return Boolean((env.LLM_API_KEY || "").trim()); }

export async function llmNarrative(r: ResearchReport, env = process.env, fetchImpl: typeof fetch = fetch): Promise<{ model: string; text: string } | null> {
  if (!llmEnabled(env)) return null;
  const base = (env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.LLM_MODEL || "gpt-4o-mini";
  const payload = { subject: r.subject, facts: r.facts.map((f) => `${f.label}: ${f.value}`), estimates: r.estimates.map((e) => `${e.label}: ${e.value}`), risks: r.risks };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12_000);
  try {
    const res = await fetchImpl(`${base}/chat/completions`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
      body: JSON.stringify({ model, temperature: 0.2, max_tokens: 220, messages: [
        { role: "system", content: "You are a cautious crypto market analyst. Use ONLY the numbers provided. Do not predict prices, do not give buy/sell advice, do not invent facts. 3 short sentences." },
        { role: "user", content: JSON.stringify(payload) },
      ] }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const text = j?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim() ? { model, text: text.trim() } : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
