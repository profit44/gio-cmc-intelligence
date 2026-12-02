import { runTool, TOOLS } from "@/lib/agent";
import { fail, json } from "@/lib/http";
export const dynamic = "force-dynamic";
/** GET: tool manifest (OpenAI function-calling format). POST { tool, arguments }: run a tool. */
export async function GET() {
  return json({ name: "gio-cmc-intelligence", description: "Evidence-first CoinMarketCap market intelligence tools for AI agents", invoke: "POST /api/agent { \"tool\": name, \"arguments\": {...} }", tools: TOOLS });
}
export async function POST(req: Request) {
  try {
    let body: any;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, { status: 400 }); }
    const result = await runTool(String(body?.tool ?? ""), body?.arguments ?? {});
    return json({ tool: body.tool, result });
  } catch (e) { return fail(e); }
}
